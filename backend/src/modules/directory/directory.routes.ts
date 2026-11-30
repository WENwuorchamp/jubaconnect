import { Router, Request, Response, NextFunction } from 'express';
import { Prisma, RoleType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate, authorize, AuthenticatedRequest, optionalAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { NotFoundError } from '../../utils/errors';
import { logAuditEvent } from '../../utils/audit';

export const directoryRouter = Router();

const createCategorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
    description: z.string().trim().min(5).max(400),
    icon: z.string().trim().min(2).max(50).default('LayoutGrid'),
    colorHex: z.string().trim().max(20).optional(),
    displayOrder: z.coerce.number().int().min(0).default(100),
  }),
});

/**
 * GET /api/v1/directory/categories
 * Lists all active service categories with subcategories & listing counts.
 */
directoryRouter.get('/categories', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const categories = await prisma.serviceCategory.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        subcategories: {
          where: { isActive: true },
          orderBy: { displayOrder: 'asc' },
          select: { id: true, name: true, slug: true },
        },
        _count: {
          select: { services: { where: { isActive: true } } },
        },
      },
    });
    res.json({ success: true, data: categories });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/directory/categories
 * Admin-only: Create additional city service categories dynamically without code changes.
 */
directoryRouter.post(
  '/categories',
  authenticate,
  authorize(RoleType.ADMIN),
  validate(createCategorySchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const category = await prisma.serviceCategory.create({
        data: req.body,
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'SERVICE_CATEGORY_CREATED',
        entityType: 'ServiceCategory',
        entityId: category.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { name: category.name, slug: category.slug },
      });

      res.status(201).json({ success: true, data: category });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/directory/neighbourhoods
 */
directoryRouter.get('/neighbourhoods', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const citySlug = typeof req.query.city === 'string' ? req.query.city : 'juba';
    const neighbourhoods = await prisma.neighbourhood.findMany({
      where: { city: { slug: citySlug } },
      orderBy: [{ isPopular: 'desc' }, { name: 'asc' }],
      include: {
        _count: { select: { serviceLocations: true } },
      },
    });
    res.json({ success: true, data: neighbourhoods });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/directory/services/suggestions
 * Fast autocomplete for the global search bar.
 */
directoryRouter.get('/services/suggestions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q.length < 2) {
      return res.json({ success: true, data: { categories: [], services: [], neighbourhoods: [] } });
    }

    const [categories, services, neighbourhoods] = await Promise.all([
      prisma.serviceCategory.findMany({
        where: { isActive: true, name: { contains: q, mode: 'insensitive' } },
        take: 4,
        select: { id: true, name: true, slug: true, icon: true },
      }),
      prisma.service.findMany({
        where: {
          isActive: true,
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { summary: { contains: q, mode: 'insensitive' } },
            { tags: { has: q.toLowerCase() } },
            { business: { name: { contains: q, mode: 'insensitive' } } },
          ],
        },
        take: 6,
        select: {
          id: true,
          title: true,
          slug: true,
          isDemo: true,
          category: { select: { name: true, slug: true } },
          location: { select: { neighbourhood: { select: { name: true } } } },
        },
      }),
      prisma.neighbourhood.findMany({
        where: { name: { contains: q, mode: 'insensitive' } },
        take: 3,
        select: { id: true, name: true, slug: true },
      }),
    ]);

    return res.json({ success: true, data: { categories, services, neighbourhoods } });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/v1/directory/services
 * Advanced search, filtering & sorting across all Juba services.
 */
directoryRouter.get('/services', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const neighbourhood = typeof req.query.neighbourhood === 'string' ? req.query.neighbourhood.trim() : '';
    const openNow = req.query.openNow === 'true';
    const minRating = req.query.minRating ? Number(req.query.minRating) : undefined;
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) : undefined;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
    const skip = (page - 1) * limit;

    const where: Prisma.ServiceWhereInput = {
      isActive: true,
      ...(openNow ? { isOpenNow: true } : {}),
      ...(minRating && !Number.isNaN(minRating) ? { averageRating: { gte: minRating } } : {}),
      ...(minPrice !== undefined && !Number.isNaN(minPrice) ? { priceAmount: { gte: minPrice } } : {}),
      ...(maxPrice !== undefined && !Number.isNaN(maxPrice) ? { priceAmount: { lte: maxPrice } } : {}),
      ...(category ? { category: { slug: category } } : {}),
      ...(neighbourhood ? { location: { neighbourhood: { slug: neighbourhood } } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { summary: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
              { category: { name: { contains: q, mode: 'insensitive' } } },
              { business: { name: { contains: q, mode: 'insensitive' } } },
              { location: { neighbourhood: { name: { contains: q, mode: 'insensitive' } } } },
            ],
          }
        : {}),
    };

    let orderBy: Prisma.ServiceOrderByWithRelationInput[] = [
      { isFeatured: 'desc' },
      { averageRating: 'desc' },
      { createdAt: 'desc' },
    ];
    if (sort === 'rating') orderBy = [{ averageRating: 'desc' }, { reviewCount: 'desc' }];
    if (sort === 'price_asc') orderBy = [{ priceAmount: 'asc' }];
    if (sort === 'price_desc') orderBy = [{ priceAmount: 'desc' }];
    if (sort === 'newest') orderBy = [{ createdAt: 'desc' }];

    const [items, total] = await Promise.all([
      prisma.service.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          category: { select: { id: true, name: true, slug: true, icon: true } },
          subcategory: { select: { id: true, name: true, slug: true } },
          business: {
            select: {
              id: true,
              name: true,
              slug: true,
              verificationStatus: true,
              phone: true,
              isDemo: true,
            },
          },
          provider: {
            select: {
              id: true,
              profession: true,
              verificationStatus: true,
              isAvailableNow: true,
              user: { select: { profile: { select: { displayName: true } } } },
            },
          },
          location: {
            select: {
              id: true,
              label: true,
              addressLine: true,
              landmark: true,
              neighbourhood: { select: { id: true, name: true, slug: true } },
            },
          },
        },
      }),
      prisma.service.count({ where }),
    ]);

    res.json({
      success: true,
      data: {
        items,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/directory/services/:slug
 */
directoryRouter.get('/services/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const service = await prisma.service.findUnique({
      where: { slug: String(req.params.slug) },
      include: {
        category: true,
        subcategory: true,
        business: true,
        provider: {
          include: {
            user: { select: { profile: { select: { displayName: true, avatarUrl: true } } } },
          },
        },
        location: { include: { neighbourhood: true, city: true } },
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

    if (!service) {
      throw NotFoundError('Service listing not found');
    }

    // Increment view counter asynchronously
    prisma.service
      .update({ where: { id: service.id }, data: { viewCount: { increment: 1 } } })
      .catch(() => {});

    res.json({ success: true, data: service });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/directory/homepage
 * Aggregated dynamic payload for the JubaConnect Smart City Homepage.
 */
directoryRouter.get('/homepage', optionalAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const neighbourhoodSlug =
      typeof req.query.neighbourhood === 'string' && req.query.neighbourhood.trim()
        ? req.query.neighbourhood.trim()
        : undefined;

    const locationFilter: Prisma.ServiceWhereInput = neighbourhoodSlug
      ? { location: { neighbourhood: { slug: neighbourhoodSlug } } }
      : {};

    const serviceInclude = {
      category: { select: { name: true, slug: true, icon: true } },
      business: { select: { name: true, slug: true, verificationStatus: true, isDemo: true } },
      provider: {
        select: {
          profession: true,
          verificationStatus: true,
          user: { select: { profile: { select: { displayName: true } } } },
        },
      },
      location: {
        select: {
          addressLine: true,
          landmark: true,
          neighbourhood: { select: { name: true, slug: true } },
        },
      },
    } satisfies Prisma.ServiceInclude;

    const [
      city,
      categories,
      neighbourhoods,
      popularServices,
      featuredBusinesses,
      restaurants,
      accommodations,
      transportServices,
      upcomingEvents,
      announcements,
      emergencyContacts,
    ] = await Promise.all([
      prisma.city.findUnique({ where: { slug: 'juba' } }),
      prisma.serviceCategory.findMany({
        where: { isActive: true },
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
        include: {
          _count: { select: { services: { where: { isActive: true } } } },
        },
      }),
      prisma.neighbourhood.findMany({
        where: { city: { slug: 'juba' } },
        orderBy: [{ isPopular: 'desc' }, { name: 'asc' }],
      }),
      prisma.service.findMany({
        where: { isActive: true, ...locationFilter },
        orderBy: [{ isFeatured: 'desc' }, { averageRating: 'desc' }, { viewCount: 'desc' }],
        take: 8,
        include: serviceInclude,
      }),
      prisma.business.findMany({
        where: { isActive: true, isFeatured: true },
        orderBy: { averageRating: 'desc' },
        take: 6,
        include: {
          locations: {
            take: 1,
            include: { neighbourhood: { select: { name: true, slug: true } } },
          },
          _count: { select: { services: true } },
        },
      }),
      prisma.service.findMany({
        where: { isActive: true, category: { slug: 'restaurants-food-delivery' }, ...locationFilter },
        orderBy: { averageRating: 'desc' },
        take: 4,
        include: serviceInclude,
      }),
      prisma.service.findMany({
        where: { isActive: true, category: { slug: 'accommodation-housing' }, ...locationFilter },
        orderBy: { averageRating: 'desc' },
        take: 4,
        include: serviceInclude,
      }),
      prisma.service.findMany({
        where: { isActive: true, category: { slug: 'transportation-mobility' }, ...locationFilter },
        orderBy: { averageRating: 'desc' },
        take: 4,
        include: serviceInclude,
      }),
      prisma.event.findMany({
        where: { isPublished: true, startAt: { gte: new Date() } },
        orderBy: { startAt: 'asc' },
        take: 4,
      }),
      prisma.publicAnnouncement.findMany({
        where: { isPublished: true },
        orderBy: [{ isEmergency: 'desc' }, { publishedAt: 'desc' }],
        take: 4,
        include: {
          institution: { select: { name: true, isOfficiallyAuthorized: true } },
        },
      }),
      prisma.emergencyContact.findMany({
        where: { isPublished: true },
        orderBy: { displayOrder: 'asc' },
        take: 6,
      }),
    ]);

    res.json({
      success: true,
      data: {
        city,
        categories,
        neighbourhoods,
        popularServices,
        featuredBusinesses,
        restaurants,
        accommodations,
        transportServices,
        upcomingEvents,
        announcements,
        emergencyContacts,
        authenticatedUser: req.user
          ? { id: req.user.sub, primaryRole: req.user.primaryRole, email: req.user.email }
          : null,
      },
    });
  } catch (error) {
    next(error);
  }
});
