import { Router, Request, Response, NextFunction } from 'express';
import { BookingStatus, CurrencyCode, RoleType, TransportType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { ForbiddenError, NotFoundError } from '../../utils/errors';
import { logAuditEvent } from '../../utils/audit';

export const transportRouter = Router();

const createTransportSchema = z.object({
  body: z.object({
    transportType: z.nativeEnum(TransportType),
    pickupAddress: z.string().trim().min(3).max(200),
    dropoffAddress: z.string().trim().min(3).max(200),
    driverId: z.string().uuid().optional(),
    vehicleId: z.string().uuid().optional(),
    scheduledAt: z.string().optional(),
    passengerNotes: z.string().trim().max(500).optional(),
    currency: z.nativeEnum(CurrencyCode).default(CurrencyCode.SSP),
  }),
});

const updateTransportStatusSchema = z.object({
  body: z.object({
    status: z.nativeEnum(BookingStatus),
    finalFare: z.coerce.number().min(0).optional(),
  }),
});

/**
 * GET /api/v1/transport/drivers
 * Public listing of available drivers & vehicles in Juba.
 * Only includes coordinates if driver explicitly enabled locationConsentGranted.
 */
transportRouter.get('/drivers', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const typeFilter =
      typeof req.query.transportType === 'string' &&
      Object.values(TransportType).includes(req.query.transportType as TransportType)
        ? (req.query.transportType as TransportType)
        : undefined;

    const drivers = await prisma.driver.findMany({
      where: {
        isAvailable: true,
        ...(typeFilter ? { vehicles: { some: { transportType: typeFilter, isActive: true } } } : {}),
      },
      orderBy: { averageRating: 'desc' },
      include: {
        user: { select: { profile: { select: { displayName: true, firstName: true, lastName: true } } } },
        vehicles: {
          where: { isActive: true, ...(typeFilter ? { transportType: typeFilter } : {}) },
        },
      },
    });

    const sanitized = drivers.map((d) => ({
      id: d.id,
      displayName: d.user.profile?.displayName || 'JubaConnect Driver',
      verificationStatus: d.verificationStatus,
      isAvailable: d.isAvailable,
      averageRating: d.averageRating,
      completedTrips: d.completedTrips,
      isDemo: d.isDemo,
      locationConsentGranted: d.locationConsentGranted,
      currentLat: d.locationConsentGranted ? d.currentLat : null,
      currentLng: d.locationConsentGranted ? d.currentLng : null,
      vehicles: d.vehicles,
    }));

    res.json({ success: true, data: sanitized });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/transport/requests
 * Authenticated user requests a taxi, airport transfer, car rental, motorcycle, or towing.
 */
transportRouter.post(
  '/requests',
  authenticate,
  validate(createTransportSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const reference = `JCT-${Date.now().toString(36).toUpperCase()}`;
      const scheduledAt = req.body.scheduledAt ? new Date(req.body.scheduledAt) : undefined;

      const created = await prisma.transportRequest.create({
        data: {
          reference,
          userId: req.user!.sub,
          driverId: req.body.driverId,
          vehicleId: req.body.vehicleId,
          transportType: req.body.transportType,
          pickupAddress: req.body.pickupAddress,
          dropoffAddress: req.body.dropoffAddress,
          scheduledAt: scheduledAt && !Number.isNaN(scheduledAt.getTime()) ? scheduledAt : undefined,
          // Fare confirmed directly with provider rather than fabricating unverified distance tariffs
          estimatedFare: null,
          currency: req.body.currency,
          status: BookingStatus.PENDING,
          passengerNotes: req.body.passengerNotes,
        },
        include: {
          driver: {
            select: {
              id: true,
              user: { select: { profile: { select: { displayName: true } } } },
            },
          },
          vehicle: true,
        },
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'TRANSPORT_REQUEST_CREATED',
        entityType: 'TransportRequest',
        entityId: created.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { reference, transportType: created.transportType },
      });

      res.status(201).json({ success: true, data: created });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/transport/requests/mine
 */
transportRouter.get(
  '/requests/mine',
  authenticate,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const trips = await prisma.transportRequest.findMany({
        where: { userId: req.user!.sub },
        orderBy: { createdAt: 'desc' },
        include: {
          driver: {
            select: {
              id: true,
              user: { select: { profile: { select: { displayName: true } } } },
            },
          },
          vehicle: true,
        },
      });
      res.json({ success: true, data: trips });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PATCH /api/v1/transport/requests/:id/status
 */
transportRouter.patch(
  '/requests/:id/status',
  authenticate,
  validate(updateTransportStatusSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const trip = await prisma.transportRequest.findUnique({
        where: { id: String(req.params.id) },
        include: { driver: { select: { userId: true } } },
      });
      if (!trip) throw NotFoundError('Transport request not found');

      const isAdmin =
        req.user!.primaryRole === RoleType.ADMIN || req.user!.roles.includes(RoleType.ADMIN);
      const isPassenger = trip.userId === req.user!.sub;
      const isDriver = trip.driver?.userId === req.user!.sub;

      if (req.body.status === BookingStatus.CANCELLED) {
        if (!isPassenger && !isDriver && !isAdmin) {
          throw ForbiddenError('Cannot cancel this transport request');
        }
      } else if (!isDriver && !isAdmin) {
        throw ForbiddenError('Only the assigned driver or admin can update trip status');
      }

      const updated = await prisma.transportRequest.update({
        where: { id: trip.id },
        data: {
          status: req.body.status,
          finalFare: req.body.finalFare ?? trip.finalFare,
        },
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);
