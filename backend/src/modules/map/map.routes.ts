import { Router, Request, Response, NextFunction } from 'express';
import { Prisma, RoleType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { ForbiddenError, NotFoundError } from '../../utils/errors';
import { logAuditEvent } from '../../utils/audit';

export const mapRouter = Router();

// Public reference viewport center for Juba City, South Sudan
const JUBA_CITY_CENTER = { lat: 4.8594, lng: 31.5713 };

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

const updateLocationSchema = z.object({
  body: z.object({
    addressLine: z.string().trim().min(3).max(200).optional(),
    landmark: z.string().trim().max(150).optional(),
    neighbourhoodId: z.string().uuid().optional(),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    isCoordinatesVerified: z.boolean().optional(),
  }),
});

/**
 * GET /api/v1/map/markers
 * Returns map-ready service/business markers + unpinned listings for Juba City.
 * Calculates real Haversine distances when user supplies ?lat=&lng= (with browser consent).
 */
mapRouter.get('/markers', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const neighbourhood =
      typeof req.query.neighbourhood === 'string' ? req.query.neighbourhood.trim() : '';
    const userLat = req.query.lat ? Number(req.query.lat) : undefined;
    const userLng = req.query.lng ? Number(req.query.lng) : undefined;
    const radiusKm = req.query.radiusKm ? Number(req.query.radiusKm) : undefined;
    const hasUserCoords =
      userLat !== undefined &&
      userLng !== undefined &&
      !Number.isNaN(userLat) &&
      !Number.isNaN(userLng);

    const where: Prisma.ServiceWhereInput = {
      isActive: true,
      ...(category ? { category: { slug: category } } : {}),
      ...(neighbourhood ? { location: { neighbourhood: { slug: neighbourhood } } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { summary: { contains: q, mode: 'insensitive' } },
              { category: { name: { contains: q, mode: 'insensitive' } } },
              { business: { name: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const services = await prisma.service.findMany({
      where,
      orderBy: [{ isFeatured: 'desc' }, { averageRating: 'desc' }],
      take: 100,
      include: {
        category: { select: { id: true, name: true, slug: true, icon: true } },
        business: {
          select: {
            id: true,
            name: true,
            slug: true,
            phone: true,
            verificationStatus: true,
            isDemo: true,
          },
        },
        provider: {
          select: {
            id: true,
            profession: true,
            verificationStatus: true,
            user: { select: { profile: { select: { displayName: true } } } },
          },
        },
        location: {
          select: {
            id: true,
            label: true,
            addressLine: true,
            landmark: true,
            latitude: true,
            longitude: true,
            isCoordinatesVerified: true,
            neighbourhood: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    });

    const mapped = services.map((service) => {
      const lat = service.location?.latitude ?? null;
      const lng = service.location?.longitude ?? null;
      const hasCoordinates = lat !== null && lng !== null;
      const distanceKm =
        hasUserCoords && hasCoordinates ? haversineKm(userLat!, userLng!, lat, lng) : null;

      return {
        id: service.id,
        title: service.title,
        slug: service.slug,
        summary: service.summary,
        priceAmount: service.priceAmount,
        priceUnit: service.priceUnit,
        currency: service.currency,
        isOpenNow: service.isOpenNow,
        isDemo: service.isDemo,
        averageRating: service.averageRating,
        reviewCount: service.reviewCount,
        category: service.category,
        business: service.business,
        provider: service.provider,
        location: service.location,
        hasCoordinates,
        distanceKm,
      };
    });

    const filtered =
      radiusKm && !Number.isNaN(radiusKm) && hasUserCoords
        ? mapped.filter((item) => item.distanceKm === null || item.distanceKm <= radiusKm)
        : mapped;

    if (hasUserCoords) {
      filtered.sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    }

    const pinned = filtered.filter((m) => m.hasCoordinates);
    const unpinned = filtered.filter((m) => !m.hasCoordinates);

    res.json({
      success: true,
      data: {
        viewportCenter: JUBA_CITY_CENTER,
        total: filtered.length,
        pinnedCount: pinned.length,
        unpinnedCount: unpinned.length,
        markers: pinned,
        unpinnedServices: unpinned,
        coordinatePolicy:
          'Only provider-submitted or administrator-verified coordinates are plotted as exact map pins. Unpinned services await verified GPS placement.',
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/v1/map/locations/:id
 * Allows the owning Business Owner or an Administrator to set/update verified map coordinates.
 */
mapRouter.patch(
  '/locations/:id',
  authenticate,
  validate(updateLocationSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const location = await prisma.serviceLocation.findUnique({
        where: { id: String(req.params.id) },
        include: { business: { select: { id: true, ownerId: true } } },
      });

      if (!location) {
        throw NotFoundError('Service location not found');
      }

      const isAdmin =
        req.user!.primaryRole === RoleType.ADMIN || req.user!.roles.includes(RoleType.ADMIN);
      const isOwner = location.business?.ownerId === req.user!.sub;

      if (!isAdmin && !isOwner) {
        throw ForbiddenError('Only the business owner or an administrator can update this location');
      }

      const updated = await prisma.serviceLocation.update({
        where: { id: location.id },
        data: {
          addressLine: req.body.addressLine ?? location.addressLine,
          landmark: req.body.landmark ?? location.landmark,
          neighbourhoodId: req.body.neighbourhoodId ?? location.neighbourhoodId,
          latitude: req.body.latitude,
          longitude: req.body.longitude,
          isCoordinatesVerified: isAdmin
            ? req.body.isCoordinatesVerified ?? true
            : true,
        },
        include: { neighbourhood: true },
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'SERVICE_LOCATION_COORDINATES_UPDATED',
        entityType: 'ServiceLocation',
        entityId: updated.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { latitude: updated.latitude, longitude: updated.longitude },
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);
