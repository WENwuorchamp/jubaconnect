import { Router, Request, Response, NextFunction } from 'express';
import {
  CurrencyCode,
  PropertyListingType,
  RoleType,
  TransportType,
  VerificationEntityType,
  VerificationStatus,
} from '@prisma/client';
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

const createPropertySchema = z.object({
  body: z.object({
    businessId: z.string().uuid(),
    neighbourhoodId: z.string().uuid().optional(),
    title: z.string().trim().min(3).max(160),
    listingType: z.nativeEnum(PropertyListingType),
    description: z.string().trim().min(10).max(2000),
    address: z.string().trim().min(3).max(200),
    unitName: z.string().trim().min(2).max(100),
    pricePerPeriod: z.coerce.number().positive(),
    periodUnit: z.enum(['night', 'month', 'year', 'sale']).default('night'),
    currency: z.nativeEnum(CurrencyCode).default(CurrencyCode.USD),
    maxGuests: z.coerce.number().int().min(1).max(20).default(2),
    amenities: z.array(z.string().trim()).default([]),
  }),
});

/**
 * POST /api/v1/providers/properties
 * Real hotels, apartments, house rentals, and offices published directly to /accommodation.
 */
providersRouter.post(
  '/properties',
  authenticate,
  authorize(RoleType.BUSINESS_OWNER, RoleType.ADMIN),
  validate(createPropertySchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const biz = await prisma.business.findUnique({ where: { id: req.body.businessId } });
      if (!biz) throw NotFoundError('Business not found');
      const isAdmin = req.user!.primaryRole === RoleType.ADMIN || req.user!.roles.includes(RoleType.ADMIN);
      if (!isAdmin && biz.ownerId !== req.user!.sub) {
        throw ForbiddenError('You can only add properties to your own business');
      }

      const uniqueSlug = `${slugify(req.body.title)}-${Date.now().toString(36).slice(-4)}`;
      const created = await prisma.property.create({
        data: {
          businessId: biz.id,
          neighbourhoodId: req.body.neighbourhoodId,
          title: req.body.title,
          slug: uniqueSlug,
          listingType: req.body.listingType,
          description: req.body.description,
          address: req.body.address,
          amenities: req.body.amenities,
          isDemo: false,
          accommodationListings: {
            create: [
              {
                unitName: req.body.unitName,
                pricePerPeriod: req.body.pricePerPeriod,
                periodUnit: req.body.periodUnit,
                currency: req.body.currency,
                maxGuests: req.body.maxGuests,
              },
            ],
          },
        },
        include: { accommodationListings: true },
      });

      res.status(201).json({ success: true, data: created });
    } catch (error) {
      next(error);
    }
  }
);

const createRestaurantMenuSchema = z.object({
  body: z.object({
    businessId: z.string().uuid(),
    cuisineTypes: z.array(z.string().trim().min(1)).default(['South Sudanese']),
    deliveryFee: z.coerce.number().min(0).default(0),
    dishName: z.string().trim().min(2).max(120),
    dishCategory: z.string().trim().min(2).max(60).default('Mains'),
    dishDescription: z.string().trim().max(500).optional(),
    dishPrice: z.coerce.number().positive(),
    currency: z.nativeEnum(CurrencyCode).default(CurrencyCode.SSP),
  }),
});

/**
 * POST /api/v1/providers/restaurants/menu-item
 * Creates or attaches to a business's Restaurant record and adds a real Menu dish to /food.
 */
providersRouter.post(
  '/restaurants/menu-item',
  authenticate,
  authorize(RoleType.BUSINESS_OWNER, RoleType.ADMIN),
  validate(createRestaurantMenuSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const biz = await prisma.business.findUnique({ where: { id: req.body.businessId } });
      if (!biz) throw NotFoundError('Business not found');
      const isAdmin = req.user!.primaryRole === RoleType.ADMIN || req.user!.roles.includes(RoleType.ADMIN);
      if (!isAdmin && biz.ownerId !== req.user!.sub) {
        throw ForbiddenError('You can only add menu items to your own business');
      }

      let restaurant = await prisma.restaurant.findFirst({ where: { businessId: biz.id } });
      if (!restaurant) {
        restaurant = await prisma.restaurant.create({
          data: {
            businessId: biz.id,
            cuisineTypes: req.body.cuisineTypes,
            deliveryFee: req.body.deliveryFee,
            currency: req.body.currency,
            isOpen: true,
            isDemo: false,
          },
        });
      }

      const menuItem = await prisma.menu.create({
        data: {
          restaurantId: restaurant.id,
          name: req.body.dishName,
          category: req.body.dishCategory,
          description: req.body.dishDescription,
          price: req.body.dishPrice,
          currency: req.body.currency,
        },
      });

      res.status(201).json({ success: true, data: { restaurant, menuItem } });
    } catch (error) {
      next(error);
    }
  }
);

const registerDriverVehicleSchema = z.object({
  body: z.object({
    licenseNumber: z.string().trim().min(3).max(60),
    transportType: z.nativeEnum(TransportType),
    make: z.string().trim().min(2).max(60),
    model: z.string().trim().min(1).max(60),
    plateNumber: z.string().trim().min(3).max(30),
    capacity: z.coerce.number().int().min(1).max(50).default(4),
  }),
});

/**
 * POST /api/v1/providers/driver-vehicle
 * Registers the authenticated user as a real Juba driver + vehicle visible on /transport.
 */
providersRouter.post(
  '/driver-vehicle',
  authenticate,
  authorize(RoleType.SERVICE_PROVIDER, RoleType.BUSINESS_OWNER, RoleType.ADMIN),
  validate(registerDriverVehicleSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const driver = await prisma.driver.upsert({
        where: { userId: req.user!.sub },
        update: { licenseNumber: req.body.licenseNumber, isAvailable: true, isDemo: false },
        create: {
          userId: req.user!.sub,
          licenseNumber: req.body.licenseNumber,
          isAvailable: true,
          isDemo: false,
        },
      });

      const vehicle = await prisma.vehicle.create({
        data: {
          driverId: driver.id,
          transportType: req.body.transportType,
          make: req.body.make,
          model: req.body.model,
          plateNumber: req.body.plateNumber,
          capacity: req.body.capacity,
        },
      });

      res.status(201).json({ success: true, data: { driver, vehicle } });
    } catch (error) {
      next(error);
    }
  }
);

// ============================================================================
// BUSINESS STAFF MANAGEMENT & PROVIDER PERFORMANCE ANALYTICS
// ============================================================================

const addStaffSchema = z.object({
  body: z.object({
    email: z.string().trim().email().toLowerCase(),
    title: z.string().trim().min(2).max(80),
  }),
});

/**
 * GET /api/v1/providers/me/analytics
 * Business & provider bookings, sales revenue, average ratings, and customer reviews awaiting replies.
 */
providersRouter.get(
  '/me/analytics',
  authenticate,
  authorize(RoleType.BUSINESS_OWNER, RoleType.SERVICE_PROVIDER, RoleType.ADMIN),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const [businesses, provider] = await Promise.all([
        prisma.business.findMany({
          where: { ownerId: req.user!.sub },
          select: { id: true, name: true, averageRating: true, reviewCount: true },
        }),
        prisma.serviceProvider.findUnique({
          where: { userId: req.user!.sub },
          select: { id: true, profession: true, completedJobsCount: true, averageRating: true },
        }),
      ]);

      const bizIds = businesses.map((b) => b.id);
      const bookingFilter = {
        OR: [
          ...(bizIds.length > 0 ? [{ businessId: { in: bizIds } }] : []),
          ...(provider ? [{ providerId: provider.id }] : []),
        ],
      };

      const [bookings, reviews, staff] = await Promise.all([
        bookingFilter.OR.length > 0
          ? prisma.booking.findMany({
              where: bookingFilter,
              select: { status: true, totalAmount: true, currency: true },
            })
          : Promise.resolve([]),
        bookingFilter.OR.length > 0
          ? prisma.review.findMany({
              where: {
                isVisible: true,
                OR: [
                  ...(bizIds.length > 0 ? [{ businessId: { in: bizIds } }] : []),
                  ...(provider ? [{ providerId: provider.id }] : []),
                ],
              },
              orderBy: { createdAt: 'desc' },
              take: 20,
              include: {
                user: { select: { email: true, profile: { select: { displayName: true } } } },
                business: { select: { name: true } },
                service: { select: { title: true } },
              },
            })
          : Promise.resolve([]),
        bizIds.length > 0
          ? prisma.businessStaff.findMany({
              where: { businessId: { in: bizIds }, isActive: true },
              include: {
                business: { select: { id: true, name: true } },
                user: { select: { id: true, email: true, profile: { select: { displayName: true } } } },
              },
              orderBy: { createdAt: 'desc' },
            })
          : Promise.resolve([]),
      ]);

      let revenueSsp = 0;
      let revenueUsd = 0;
      let pendingBookings = 0;
      let completedBookings = 0;

      for (const b of bookings) {
        if (b.status === 'PENDING') pendingBookings++;
        if (b.status === 'COMPLETED' || b.status === 'CONFIRMED') {
          if (b.status === 'COMPLETED') completedBookings++;
          if (b.currency === 'USD') revenueUsd += Number(b.totalAmount || 0);
          else revenueSsp += Number(b.totalAmount || 0);
        }
      }

      res.json({
        success: true,
        data: {
          metrics: {
            totalBookings: bookings.length,
            pendingBookings,
            completedBookings,
            revenueSsp,
            revenueUsd,
            reviewCount: reviews.length,
            staffCount: staff.length,
          },
          reviews,
          staff,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/v1/providers/businesses/:id/staff
 * Adds an existing JubaConnect user as staff on the owner's business.
 */
providersRouter.post(
  '/businesses/:id/staff',
  authenticate,
  authorize(RoleType.BUSINESS_OWNER, RoleType.ADMIN),
  validate(addStaffSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const businessId = String(req.params.id);
      const biz = await prisma.business.findUnique({ where: { id: businessId } });
      if (!biz) throw NotFoundError('Business not found');

      const isAdmin = req.user!.primaryRole === RoleType.ADMIN || req.user!.roles.includes(RoleType.ADMIN);
      if (!isAdmin && biz.ownerId !== req.user!.sub) {
        throw ForbiddenError('Only the business owner or admin can manage staff');
      }

      const staffUser = await prisma.user.findUnique({ where: { email: req.body.email } });
      if (!staffUser) {
        throw NotFoundError(`No JubaConnect user found with email ${req.body.email}. Ask them to register first.`);
      }

      const staff = await prisma.businessStaff.upsert({
        where: { businessId_userId: { businessId, userId: staffUser.id } },
        update: { title: req.body.title, isActive: true },
        create: { businessId, userId: staffUser.id, title: req.body.title, isActive: true },
        include: {
          business: { select: { id: true, name: true } },
          user: { select: { id: true, email: true, profile: { select: { displayName: true } } } },
        },
      });

      res.status(201).json({ success: true, data: staff });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /api/v1/providers/businesses/:id/staff/:staffId
 */
providersRouter.delete(
  '/businesses/:id/staff/:staffId',
  authenticate,
  authorize(RoleType.BUSINESS_OWNER, RoleType.ADMIN),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const businessId = String(req.params.id);
      const staffId = String(req.params.staffId);
      const biz = await prisma.business.findUnique({ where: { id: businessId } });
      if (!biz) throw NotFoundError('Business not found');

      const isAdmin = req.user!.primaryRole === RoleType.ADMIN || req.user!.roles.includes(RoleType.ADMIN);
      if (!isAdmin && biz.ownerId !== req.user!.sub) {
        throw ForbiddenError('Only the business owner or admin can remove staff');
      }

      await prisma.businessStaff.delete({ where: { id: staffId } });
      res.json({ success: true, data: { removed: true } });
    } catch (error) {
      next(error);
    }
  }
);
