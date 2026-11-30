import { Router, Request, Response, NextFunction } from 'express';
import { CurrencyCode, RoleType, VerificationEntityType, VerificationStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate, authorize, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors';
import { logAuditEvent } from '../../utils/audit';

export const providersRouter = Router();

const createBusinessSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    tagline: z.string().trim().max(180).optional(),
    description: z.string().trim().min(10).max(2000),
    phone: z.string().trim().max(25).optional(),
    email: z.string().trim().email().optional().or(z.literal('')),
    website: z.string().trim().url().optional().or(z.literal('')),
    registrationNumber: z.string().trim().max(80).optional(),
    operatingHours: z.record(z.string(), z.string()).optional(),
    neighbourhoodId: z.string().uuid().optional(),
    addressLine: z.string().trim().min(3).max(200),
    landmark: z.string().trim().max(150).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  }),
});

const updateBusinessSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120).optional(),
    tagline: z.string().trim().max(180).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    phone: z.string().trim().max(25).optional(),
    email: z.string().trim().email().optional().or(z.literal('')),
    website: z.string().trim().url().optional().or(z.literal('')),
    operatingHours: z.record(z.string(), z.string()).optional(),
  }),
});

const updateProviderProfileSchema = z.object({
  body: z.object({
    profession: z.string().trim().min(2).max(100).optional(),
    headline: z.string().trim().max(160).optional(),
    bio: z.string().trim().min(10).max(1500).optional(),
    yearsExperience: z.coerce.number().int().min(0).max(60).optional(),
    hourlyRate: z.coerce.number().min(0).optional(),
    currency: z.nativeEnum(CurrencyCode).optional(),
    serviceAreas: z.array(z.string().trim().min(1)).max(20).optional(),
    isAvailableNow: z.boolean().optional(),
  }),
});

const createServiceSchema = z.object({
  body: z.object({
    categoryId: z.string().uuid(),
    subcategoryId: z.string().uuid().optional(),
    businessId: z.string().uuid().optional(),
    locationId: z.string().uuid().optional(),
    title: z.string().trim().min(3).max(140),
    summary: z.string().trim().min(8).max(260),
    description: z.string().trim().min(15).max(3000),
    priceAmount: z.coerce.number().min(0).optional(),
    priceUnit: z.string().trim().max(40).optional(),
    currency: z.nativeEnum(CurrencyCode).default(CurrencyCode.SSP),
    imageUrls: z.array(z.string().trim().min(3)).max(6).default([]),
    tags: z.array(z.string().trim().min(1)).max(15).default([]),
    isOpenNow: z.boolean().default(true),
    isBookable: z.boolean().default(true),
  }),
});

const updateServiceSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3).max(140).optional(),
    summary: z.string().trim().min(8).max(260).optional(),
    description: z.string().trim().min(15).max(3000).optional(),
    priceAmount: z.coerce.number().min(0).optional(),
    priceUnit: z.string().trim().max(40).optional(),
    currency: z.nativeEnum(CurrencyCode).optional(),
    isOpenNow: z.boolean().optional(),
    isActive: z.boolean().optional(),
  }),
});

const submitVerificationSchema = z.object({
  body: z.object({
    entityType: z.nativeEnum(VerificationEntityType),
    businessId: z.string().uuid().optional(),
    documentUrls: z.array(z.string().trim().min(3)).min(1, 'At least one document reference or URL is required'),
    notes: z.string().trim().max(1000).optional(),
  }),
});

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

/**
 * GET /api/v1/providers/businesses/:slug
 * Public rich Business Profile page data.
 */
providersRouter.get('/businesses/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const business = await prisma.business.findUnique({
      where: { slug: String(req.params.slug) },
      include: {
        city: { select: { name: true, state: true, country: true } },
        locations: { include: { neighbourhood: true } },
        services: {
          where: { isActive: true },
          orderBy: [{ isFeatured: 'desc' }, { averageRating: 'desc' }],
          include: {
            category: { select: { id: true, name: true, slug: true, icon: true } },
            location: { include: { neighbourhood: { select: { name: true, slug: true } } } },
          },
        },
        reviews: {
          where: { isVisible: true },
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: {
            user: { select: { profile: { select: { displayName: true } } } },
          },
        },
      },
    });

    if (!business) {
      throw NotFoundError('Business profile not found');
    }

    res.json({ success: true, data: business });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/providers/me/workspace
 * Returns Business Owner & Independent Provider workspace data.
 */
providersRouter.get(
  '/me/workspace',
  authenticate,
  authorize(RoleType.BUSINESS_OWNER, RoleType.SERVICE_PROVIDER, RoleType.ADMIN),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const [businesses, serviceProvider, verifications] = await Promise.all([
        prisma.business.findMany({
          where: { ownerId: req.user!.sub },
          orderBy: { createdAt: 'desc' },
          include: {
            locations: { include: { neighbourhood: true } },
            services: {
              orderBy: { createdAt: 'desc' },
              include: { category: { select: { id: true, name: true, slug: true } } },
            },
          },
        }),
        prisma.serviceProvider.findUnique({
          where: { userId: req.user!.sub },
          include: {
            services: {
              orderBy: { createdAt: 'desc' },
              include: { category: { select: { id: true, name: true, slug: true } } },
            },
          },
        }),
        prisma.verificationRequest.findMany({
          where: { submittedById: req.user!.sub },
          orderBy: { createdAt: 'desc' },
          include: {
            business: { select: { id: true, name: true } },
          },
        }),
      ]);

      res.json({
        success: true,
        data: { businesses, serviceProvider, verifications },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/v1/providers/businesses
 * Business Owner registers a new business + initial location.
 */
providersRouter.post(
  '/businesses',
  authenticate,
  authorize(RoleType.BUSINESS_OWNER, RoleType.ADMIN),
  validate(createBusinessSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const jubaCity = await prisma.city.findUniqueOrThrow({ where: { slug: 'juba' } });
      const uniqueSlug = `${slugify(req.body.name)}-${Date.now().toString(36).slice(-4)}`;
      const hasCoords =
        typeof req.body.latitude === 'number' && typeof req.body.longitude === 'number';

      const business = await prisma.business.create({
        data: {
          ownerId: req.user!.sub,
          cityId: jubaCity.id,
          name: req.body.name,
          slug: uniqueSlug,
          tagline: req.body.tagline,
          description: req.body.description,
          phone: req.body.phone,
          email: req.body.email || null,
          website: req.body.website || null,
          registrationNumber: req.body.registrationNumber,
          operatingHours: req.body.operatingHours,
          verificationStatus: VerificationStatus.UNVERIFIED,
          locations: {
            create: {
              cityId: jubaCity.id,
              neighbourhoodId: req.body.neighbourhoodId,
              label: req.body.name,
              addressLine: req.body.addressLine,
              landmark: req.body.landmark,
              latitude: hasCoords ? req.body.latitude : null,
              longitude: hasCoords ? req.body.longitude : null,
              isCoordinatesVerified: hasCoords,
            },
          },
        },
        include: { locations: { include: { neighbourhood: true } } },
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'BUSINESS_CREATED',
        entityType: 'Business',
        entityId: business.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { name: business.name },
      });

      res.status(201).json({ success: true, data: business });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PATCH /api/v1/providers/businesses/:id
 */
providersRouter.patch(
  '/businesses/:id',
  authenticate,
  authorize(RoleType.BUSINESS_OWNER, RoleType.ADMIN),
  validate(updateBusinessSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.business.findUnique({ where: { id: String(req.params.id) } });
      if (!existing) throw NotFoundError('Business not found');

      const isAdmin = req.user!.primaryRole === RoleType.ADMIN || req.user!.roles.includes(RoleType.ADMIN);
      if (!isAdmin && existing.ownerId !== req.user!.sub) {
        throw ForbiddenError('You do not own this business');
      }

      const updated = await prisma.business.update({
        where: { id: existing.id },
        data: {
          ...req.body,
          email: req.body.email === '' ? null : req.body.email,
          website: req.body.website === '' ? null : req.body.website,
        },
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PATCH /api/v1/providers/profile
 * Independent Service Provider updates trade profile, rate, service areas, and live availability.
 */
providersRouter.patch(
  '/profile',
  authenticate,
  authorize(RoleType.SERVICE_PROVIDER, RoleType.ADMIN),
  validate(updateProviderProfileSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.serviceProvider.findUnique({
        where: { userId: req.user!.sub },
      });
      if (!existing) {
        throw NotFoundError('Independent service provider profile not found');
      }

      const updated = await prisma.serviceProvider.update({
        where: { id: existing.id },
        data: req.body,
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/v1/providers/services
 * Creates a new searchable service listing for a Business Owner or Independent Provider.
 */
providersRouter.post(
  '/services',
  authenticate,
  authorize(RoleType.BUSINESS_OWNER, RoleType.SERVICE_PROVIDER, RoleType.ADMIN),
  validate(createServiceSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      let businessId: string | undefined;
      let providerId: string | undefined;
      let locationId: string | undefined = req.body.locationId;

      if (req.body.businessId) {
        const biz = await prisma.business.findUnique({
          where: { id: req.body.businessId },
          include: { locations: { take: 1 } },
        });
        if (!biz) throw NotFoundError('Business not found');
        const isAdmin = req.user!.primaryRole === RoleType.ADMIN || req.user!.roles.includes(RoleType.ADMIN);
        if (!isAdmin && biz.ownerId !== req.user!.sub) {
          throw ForbiddenError('You can only add services to your own business');
        }
        businessId = biz.id;
        if (!locationId && biz.locations[0]) {
          locationId = biz.locations[0].id;
        }
      } else {
        const provider = await prisma.serviceProvider.findUnique({
          where: { userId: req.user!.sub },
        });
        if (!provider) {
          throw BadRequestError('Provide a businessId or register an independent service provider profile');
        }
        providerId = provider.id;
      }

      const uniqueSlug = `${slugify(req.body.title)}-${Date.now().toString(36).slice(-4)}`;

      const created = await prisma.service.create({
        data: {
          categoryId: req.body.categoryId,
          subcategoryId: req.body.subcategoryId,
          businessId,
          providerId,
          locationId,
          title: req.body.title,
          slug: uniqueSlug,
          summary: req.body.summary,
          description: req.body.description,
          priceAmount: req.body.priceAmount,
          priceUnit: req.body.priceUnit,
          currency: req.body.currency,
          imageUrls: req.body.imageUrls,
          tags: req.body.tags,
          isOpenNow: req.body.isOpenNow,
          isBookable: req.body.isBookable,
          isDemo: false,
        },
        include: {
          category: { select: { id: true, name: true, slug: true } },
          location: { include: { neighbourhood: true } },
        },
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'SERVICE_LISTING_CREATED',
        entityType: 'Service',
        entityId: created.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { title: created.title },
      });

      res.status(201).json({ success: true, data: created });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PATCH /api/v1/providers/services/:id
 */
providersRouter.patch(
  '/services/:id',
  authenticate,
  authorize(RoleType.BUSINESS_OWNER, RoleType.SERVICE_PROVIDER, RoleType.ADMIN),
  validate(updateServiceSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const service = await prisma.service.findUnique({
        where: { id: String(req.params.id) },
        include: {
          business: { select: { ownerId: true } },
          provider: { select: { userId: true } },
        },
      });
      if (!service) throw NotFoundError('Service not found');

      const isAdmin = req.user!.primaryRole === RoleType.ADMIN || req.user!.roles.includes(RoleType.ADMIN);
      const isOwner =
        service.business?.ownerId === req.user!.sub || service.provider?.userId === req.user!.sub;

      if (!isAdmin && !isOwner) {
        throw ForbiddenError('You do not have permission to edit this service');
      }

      const updated = await prisma.service.update({
        where: { id: service.id },
        data: req.body,
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/v1/providers/verifications
 * Business Owner or Independent Service Provider submits verification documents for admin review.
 */
providersRouter.post(
  '/verifications',
  authenticate,
  authorize(RoleType.BUSINESS_OWNER, RoleType.SERVICE_PROVIDER, RoleType.ADMIN),
  validate(submitVerificationSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      let businessId: string | undefined;
      let providerId: string | undefined;

      if (req.body.entityType === VerificationEntityType.BUSINESS) {
        if (!req.body.businessId) {
          throw BadRequestError('businessId is required for business verification');
        }
        const biz = await prisma.business.findUnique({ where: { id: req.body.businessId } });
        if (!biz) throw NotFoundError('Business not found');
        if (biz.ownerId !== req.user!.sub && req.user!.primaryRole !== RoleType.ADMIN) {
          throw ForbiddenError('You can only submit verification for your own business');
        }
        businessId = biz.id;

        await prisma.business.update({
          where: { id: biz.id },
          data: { verificationStatus: VerificationStatus.PENDING },
        });
      } else if (req.body.entityType === VerificationEntityType.SERVICE_PROVIDER) {
        const provider = await prisma.serviceProvider.findUnique({
          where: { userId: req.user!.sub },
        });
        if (!provider) throw NotFoundError('Service provider profile not found');
        providerId = provider.id;

        await prisma.serviceProvider.update({
          where: { id: provider.id },
          data: { verificationStatus: VerificationStatus.PENDING },
        });
      }

      const verification = await prisma.verificationRequest.create({
        data: {
          submittedById: req.user!.sub,
          entityType: req.body.entityType,
          businessId,
          providerId,
          documentUrls: req.body.documentUrls,
          notes: req.body.notes,
          status: VerificationStatus.PENDING,
        },
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'VERIFICATION_REQUEST_SUBMITTED',
        entityType: 'VerificationRequest',
        entityId: verification.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { entityType: verification.entityType },
      });

      res.status(201).json({ success: true, data: verification });
    } catch (error) {
      next(error);
    }
  }
);
