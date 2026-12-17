import { Router, Response, NextFunction } from 'express';
import {
  AccountStatus,
  AdStatus,
  CityReportStatus,
  CurrencyCode,
  NotificationType,
  RoleType,
  VerificationStatus,
} from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { authenticate, authorize, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { BadRequestError, NotFoundError } from '../../utils/errors';
import { logAuditEvent } from '../../utils/audit';
import { emitUserNotification } from '../../sockets';

export const adminRouter = Router();

adminRouter.use(authenticate, authorize(RoleType.ADMIN));

const reviewVerificationSchema = z.object({
  body: z.object({
    decision: z.enum(['VERIFIED', 'REJECTED']),
    reviewNotes: z.string().trim().max(1000).optional(),
  }),
});

const verifyEmergencySchema = z.object({
  body: z.object({
    phoneNumber: z.string().trim().min(3).max(30),
    address: z.string().trim().max(200).optional(),
    description: z.string().trim().max(500).optional(),
    isPublished: z.boolean().default(true),
  }),
});

/**
 * GET /api/v1/admin/overview
 * Executive smart-city platform metrics & recent security audit trail.
 */
adminRouter.get('/overview', async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const [
      totalUsers,
      totalBusinesses,
      totalServiceProviders,
      totalCategories,
      totalServices,
      totalBookings,
      pendingVerifications,
      openCityReports,
      recentAuditLogs,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.business.count(),
      prisma.serviceProvider.count(),
      prisma.serviceCategory.count({ where: { isActive: true } }),
      prisma.service.count({ where: { isActive: true } }),
      prisma.booking.count(),
      prisma.verificationRequest.count({ where: { status: 'PENDING' } }),
      prisma.cityReport.count({ where: { status: { notIn: ['RESOLVED', 'CLOSED'] } } }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 15,
        include: {
          actor: { select: { email: true, primaryRole: true } },
        },
      }),
    ]);

    res.json({
      success: true,
      data: {
        metrics: {
          totalUsers,
          totalBusinesses,
          totalServiceProviders,
          totalCategories,
          totalServices,
          totalBookings,
          pendingVerifications,
          openCityReports,
        },
        recentAuditLogs,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/admin/users
 */
adminRouter.get('/users', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          phone: true,
          primaryRole: true,
          status: true,
          emailVerified: true,
          preferredLanguage: true,
          createdAt: true,
          lastLoginAt: true,
          profile: { select: { firstName: true, lastName: true, neighbourhoodName: true } },
        },
      }),
      prisma.user.count(),
    ]);

    res.json({
      success: true,
      data: {
        items: users,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/admin/verifications
 * Lists all business and service-provider verification requests.
 */
adminRouter.get('/verifications', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const status =
      typeof req.query.status === 'string' &&
      ['PENDING', 'VERIFIED', 'REJECTED'].includes(req.query.status)
        ? (req.query.status as VerificationStatus)
        : undefined;

    const requests = await prisma.verificationRequest.findMany({
      where: status ? { status } : undefined,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      include: {
        submittedBy: {
          select: {
            id: true,
            email: true,
            primaryRole: true,
            profile: { select: { displayName: true } },
          },
        },
        business: { select: { id: true, name: true, slug: true, registrationNumber: true } },
        provider: { select: { id: true, profession: true } },
      },
    });

    res.json({ success: true, data: requests });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/v1/admin/verifications/:id
 * Admin approves or rejects a business or provider verification request.
 */
adminRouter.patch(
  '/verifications/:id',
  validate(reviewVerificationSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.verificationRequest.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!existing) throw NotFoundError('Verification request not found');

      const decision = req.body.decision as VerificationStatus;

      const updated = await prisma.$transaction(async (tx) => {
        const rev = await tx.verificationRequest.update({
          where: { id: existing.id },
          data: {
            status: decision,
            reviewedById: req.user!.sub,
            reviewNotes: req.body.reviewNotes,
            reviewedAt: new Date(),
          },
        });

        if (existing.businessId) {
          await tx.business.update({
            where: { id: existing.businessId },
            data: { verificationStatus: decision },
          });
        }
        if (existing.providerId) {
          await tx.serviceProvider.update({
            where: { id: existing.providerId },
            data: { verificationStatus: decision },
          });
        }

        await tx.notification.create({
          data: {
            userId: existing.submittedById,
            type: NotificationType.VERIFICATION_UPDATE,
            title:
              decision === VerificationStatus.VERIFIED
                ? 'Verification Approved'
                : 'Verification Update Required',
            body:
              req.body.reviewNotes ||
              `Your ${existing.entityType.toLowerCase().replace('_', ' ')} verification status is now ${decision}.`,
            linkUrl: '/provider',
          },
        });

        return rev;
      });

      emitUserNotification(existing.submittedById, 'notification:new', {
        type: 'VERIFICATION_UPDATE',
        status: decision,
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: `VERIFICATION_${decision}`,
        entityType: 'VerificationRequest',
        entityId: updated.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { entityType: existing.entityType, reviewNotes: req.body.reviewNotes },
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PATCH /api/v1/admin/emergency/:id
 * Admin verifies and publishes an official emergency contact number.
 */
adminRouter.patch(
  '/emergency/:id',
  validate(verifyEmergencySchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.emergencyContact.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!existing) throw NotFoundError('Emergency contact entry not found');

      const updated = await prisma.emergencyContact.update({
        where: { id: existing.id },
        data: {
          phoneNumber: req.body.phoneNumber,
          address: req.body.address ?? existing.address,
          description: req.body.description ?? existing.description,
          verificationStatus: VerificationStatus.VERIFIED,
          verifiedByAdminId: req.user!.sub,
          verifiedAt: new Date(),
          isPublished: req.body.isPublished,
          isDemo: false,
        },
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'EMERGENCY_CONTACT_VERIFIED',
        entityType: 'EmergencyContact',
        entityId: updated.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { serviceName: updated.serviceName },
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/admin/analytics
 * Phase 5 Executive Analytics: top categories, active neighbourhoods, booking breakdown, and real vs demo ratio.
 */
adminRouter.get('/analytics', async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const [
      topCategories,
      topNeighbourhoods,
      bookingStatuses,
      paymentSummary,
      realBusinessCount,
      demoBusinessCount,
    ] = await Promise.all([
      prisma.serviceCategory.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          slug: true,
          _count: { select: { services: { where: { isActive: true } } } },
        },
        orderBy: { services: { _count: 'desc' } },
        take: 10,
      }),
      prisma.neighbourhood.findMany({
        select: {
          id: true,
          name: true,
          _count: { select: { serviceLocations: true, cityReports: true } },
        },
        orderBy: { serviceLocations: { _count: 'desc' } },
        take: 8,
      }),
      prisma.booking.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      prisma.payment.groupBy({
        by: ['currency', 'status'],
        _sum: { amount: true, commissionFee: true },
        _count: { _all: true },
      }),
      prisma.business.count({ where: { isDemo: false } }),
      prisma.business.count({ where: { isDemo: true } }),
    ]);

    res.json({
      success: true,
      data: {
        generatedAt: new Date().toISOString(),
        dataReadiness: {
          realBusinesses: realBusinessCount,
          demoBusinesses: demoBusinessCount,
        },
        topCategories: topCategories.map((c) => ({
          name: c.name,
          slug: c.slug,
          serviceCount: c._count.services,
        })),
        topNeighbourhoods: topNeighbourhoods.map((n) => ({
          name: n.name,
          locations: n._count.serviceLocations,
          cityReports: n._count.cityReports,
        })),
        bookingStatuses: bookingStatuses.map((b) => ({
          status: b.status,
          count: b._count._all,
        })),
        paymentSummary: paymentSummary.map((p) => ({
          currency: p.currency,
          status: p.status,
          count: p._count._all,
          totalAmount: Number(p._sum.amount || 0),
          totalCommission: Number(p._sum.commissionFee || 0),
        })),
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/admin/system-status
 * Reports live configuration health for Google OAuth, Gmail SMTP, Storage, Payments, and Real vs Demo counts.
 */
adminRouter.get('/system-status', async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const [realServices, demoServices, realBusinesses, demoBusinesses, verifiedEmergency] =
      await Promise.all([
        prisma.service.count({ where: { isDemo: false, isActive: true } }),
        prisma.service.count({ where: { isDemo: true, isActive: true } }),
        prisma.business.count({ where: { isDemo: false } }),
        prisma.business.count({ where: { isDemo: true } }),
        prisma.emergencyContact.count({ where: { verificationStatus: VerificationStatus.VERIFIED } }),
      ]);

    res.json({
      success: true,
      data: {
        integrations: {
          googleOAuthConfigured: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
          googleCallbackUrl: `${env.BACKEND_PUBLIC_URL}/api/v1/auth/google/callback`,
          gmailSmtpConfigured: Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS),
          mapsProvider: env.MAPS_PROVIDER,
          storageProvider: env.STORAGE_PROVIDER,
          paymentMethods: env.enabledPaymentProviders,
        },
        dataCounts: {
          realServices,
          demoServices,
          realBusinesses,
          demoBusinesses,
          verifiedEmergency,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

const createEmergencySchema = z.object({
  body: z.object({
    serviceName: z.string().trim().min(3).max(140),
    category: z.string().trim().min(2).max(60),
    phoneNumber: z.string().trim().min(3).max(30),
    address: z.string().trim().max(200).optional(),
    description: z.string().trim().max(500).optional(),
    availabilityHours: z.string().trim().max(60).default('24/7'),
  }),
});

/**
 * POST /api/v1/admin/emergency
 * Admin creates and immediately verifies a real Juba emergency hotline.
 */
adminRouter.post(
  '/emergency',
  validate(createEmergencySchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const juba = await prisma.city.findUniqueOrThrow({ where: { slug: 'juba' } });
      const created = await prisma.emergencyContact.create({
        data: {
          cityId: juba.id,
          serviceName: req.body.serviceName,
          category: req.body.category,
          phoneNumber: req.body.phoneNumber,
          address: req.body.address,
          description: req.body.description,
          availabilityHours: req.body.availabilityHours,
          verificationStatus: VerificationStatus.VERIFIED,
          verifiedByAdminId: req.user!.sub,
          verifiedAt: new Date(),
          isPublished: true,
          isDemo: false,
        },
      });
      res.status(201).json({ success: true, data: created });
    } catch (error) {
      next(error);
    }
  }
);

const createAnnouncementSchema = z.object({
  body: z.object({
    title: z.string().trim().min(4).max(180),
    body: z.string().trim().min(10).max(2000),
    category: z.string().trim().min(2).max(60).default('City Notice'),
    isEmergency: z.boolean().default(false),
  }),
});

/**
 * POST /api/v1/admin/announcements
 * Publishes a real Juba city announcement to the homepage.
 */
adminRouter.post(
  '/announcements',
  validate(createAnnouncementSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const juba = await prisma.city.findUniqueOrThrow({ where: { slug: 'juba' } });
      const created = await prisma.publicAnnouncement.create({
        data: {
          cityId: juba.id,
          title: req.body.title,
          body: req.body.body,
          category: req.body.category,
          isEmergency: req.body.isEmergency,
          isPublished: true,
          isDemo: false,
        },
      });
      res.status(201).json({ success: true, data: created });
    } catch (error) {
      next(error);
    }
  }
);

const createInstitutionSchema = z.object({
  body: z.object({
    name: z.string().trim().min(3).max(160),
    institutionType: z.string().trim().min(2).max(80),
    description: z.string().trim().min(10).max(2000),
    verifiedAddress: z.string().trim().min(4).max(200),
    contactPhone: z.string().trim().max(30).optional(),
    officialWebsite: z.string().trim().url().optional().or(z.literal('')),
    serviceRequirements: z.string().trim().max(1500).optional(),
    applicationProcedure: z.string().trim().max(1500).optional(),
    isOfficiallyAuthorized: z.boolean().default(false),
  }),
});

/**
 * POST /api/v1/admin/institutions
 * Adds a real public/government office to the Juba civic directory.
 */
adminRouter.post(
  '/institutions',
  validate(createInstitutionSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const juba = await prisma.city.findUniqueOrThrow({ where: { slug: 'juba' } });
      const slug = `${req.body.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}-${Date.now().toString(36).slice(-4)}`;

      const created = await prisma.governmentInstitution.create({
        data: {
          cityId: juba.id,
          name: req.body.name,
          slug,
          institutionType: req.body.institutionType,
          description: req.body.description,
          verifiedAddress: req.body.verifiedAddress,
          contactPhone: req.body.contactPhone,
          officialWebsite: req.body.officialWebsite || null,
          serviceRequirements: req.body.serviceRequirements,
          applicationProcedure: req.body.applicationProcedure,
          isOfficiallyAuthorized: req.body.isOfficiallyAuthorized,
          verificationStatus: VerificationStatus.VERIFIED,
          isDemo: false,
        },
      });
      res.status(201).json({ success: true, data: created });
    } catch (error) {
      next(error);
    }
  }
);

const createEventSchema = z.object({
  body: z.object({
    title: z.string().trim().min(4).max(160),
    description: z.string().trim().min(10).max(2000),
    category: z.string().trim().min(2).max(60),
    venueName: z.string().trim().min(2).max(120),
    venueAddress: z.string().trim().min(3).max(200),
    startAt: z.string().min(4),
    ticketPrice: z.coerce.number().min(0).default(0),
    currency: z.nativeEnum(CurrencyCode).default(CurrencyCode.SSP),
  }),
});

/**
 * POST /api/v1/admin/events
 * Publishes a real upcoming Juba event with ticket booking enabled.
 */
adminRouter.post(
  '/events',
  validate(createEventSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const juba = await prisma.city.findUniqueOrThrow({ where: { slug: 'juba' } });
      const slug = `${req.body.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}-${Date.now().toString(36).slice(-4)}`;

      const created = await prisma.event.create({
        data: {
          cityId: juba.id,
          title: req.body.title,
          slug,
          description: req.body.description,
          category: req.body.category,
          venueName: req.body.venueName,
          venueAddress: req.body.venueAddress,
          startAt: new Date(req.body.startAt),
          ticketPrice: req.body.ticketPrice,
          currency: req.body.currency,
          isPublished: true,
          isDemo: false,
        },
      });
      res.status(201).json({ success: true, data: created });
    } catch (error) {
      next(error);
    }
  }
);

// ============================================================================
// PHASE 6 ADMIN COMPLETENESS: USER SUSPENSION, COMPLAINTS, REVIEWS & ADS
// ============================================================================

const updateUserStatusSchema = z.object({
  body: z.object({
    status: z.enum([AccountStatus.ACTIVE, AccountStatus.SUSPENDED, AccountStatus.DEACTIVATED]),
    reason: z.string().trim().max(300).optional(),
  }),
});

/**
 * PATCH /api/v1/admin/users/:id/status
 * Suspend, deactivate, or reactivate a user account (revokes active sessions when suspended).
 */
adminRouter.patch(
  '/users/:id/status',
  validate(updateUserStatusSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const targetId = String(req.params.id);
      if (targetId === req.user!.sub && req.body.status !== AccountStatus.ACTIVE) {
        throw BadRequestError('You cannot suspend your own active administrator account');
      }

      const existing = await prisma.user.findUnique({ where: { id: targetId } });
      if (!existing) throw NotFoundError('User account not found');

      const updated = await prisma.user.update({
        where: { id: targetId },
        data: { status: req.body.status },
        select: { id: true, email: true, primaryRole: true, status: true },
      });

      if (req.body.status !== AccountStatus.ACTIVE) {
        await prisma.refreshToken.updateMany({
          where: { userId: targetId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: `USER_STATUS_${req.body.status}`,
        entityType: 'User',
        entityId: targetId,
        ipAddress: req.ip,
        metadata: { reason: req.body.reason },
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/admin/reports
 * Lists all resident city reports & complaints for civic resolution.
 */
adminRouter.get('/reports', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const status =
      typeof req.query.status === 'string' &&
      Object.values(CityReportStatus).includes(req.query.status as CityReportStatus)
        ? (req.query.status as CityReportStatus)
        : undefined;

    const reports = await prisma.cityReport.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        reporter: { select: { email: true, profile: { select: { displayName: true } } } },
        neighbourhood: { select: { name: true } },
      },
    });
    res.json({ success: true, data: reports });
  } catch (error) {
    next(error);
  }
});

const updateReportSchema = z.object({
  body: z.object({
    status: z.nativeEnum(CityReportStatus),
    note: z.string().trim().max(500).optional(),
  }),
});

/**
 * PATCH /api/v1/admin/reports/:id
 * Updates a resident city complaint status and notifies the reporter.
 */
adminRouter.patch(
  '/reports/:id',
  validate(updateReportSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const reportId = String(req.params.id);
      const existing = await prisma.cityReport.findUnique({ where: { id: reportId } });
      if (!existing) throw NotFoundError('City report not found');

      const prevHistory = Array.isArray(existing.responseHistory)
        ? (existing.responseHistory as unknown[])
        : [];
      const nextHistory = [
        ...prevHistory,
        {
          status: req.body.status,
          note: req.body.note || `Status updated to ${req.body.status}`,
          updatedBy: req.user!.email,
          at: new Date().toISOString(),
        },
      ];

      const updated = await prisma.cityReport.update({
        where: { id: reportId },
        data: {
          status: req.body.status,
          responseHistory: nextHistory as object,
        },
      });

      await prisma.notification.create({
        data: {
          userId: existing.reporterId,
          type: NotificationType.SYSTEM,
          title: `City Report ${existing.reference}: ${req.body.status}`,
          body: req.body.note || `Your Juba city report "${existing.title}" is now ${req.body.status}.`,
          linkUrl: '/dashboard',
        },
      });
      emitUserNotification(existing.reporterId, 'notification:new', {
        type: 'CITY_REPORT_UPDATE',
        reference: existing.reference,
        status: req.body.status,
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/admin/reviews
 * Lists recent and flagged reviews for moderation.
 */
adminRouter.get('/reviews', async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const reviews = await prisma.review.findMany({
      orderBy: [{ isFlagged: 'desc' }, { createdAt: 'desc' }],
      take: 40,
      include: {
        user: { select: { email: true, profile: { select: { displayName: true } } } },
        business: { select: { name: true } },
        service: { select: { title: true } },
      },
    });
    res.json({ success: true, data: reviews });
  } catch (error) {
    next(error);
  }
});

const moderateReviewSchema = z.object({
  body: z.object({
    isVisible: z.boolean(),
    isFlagged: z.boolean().optional(),
  }),
});

/**
 * PATCH /api/v1/admin/reviews/:id
 * Hides or restores a moderated customer review.
 */
adminRouter.patch(
  '/reviews/:id',
  validate(moderateReviewSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const reviewId = String(req.params.id);
      const existing = await prisma.review.findUnique({ where: { id: reviewId } });
      if (!existing) throw NotFoundError('Review not found');

      const updated = await prisma.review.update({
        where: { id: reviewId },
        data: {
          isVisible: req.body.isVisible,
          ...(req.body.isFlagged !== undefined ? { isFlagged: req.body.isFlagged } : {}),
        },
      });
      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);

const createAdSchema = z.object({
  body: z.object({
    businessId: z.string().uuid(),
    title: z.string().trim().min(3).max(140),
    placement: z.string().trim().min(2).max(60).default('HOMEPAGE_BANNER'),
    imageUrl: z.string().trim().optional(),
    targetUrl: z.string().trim().optional(),
    status: z.nativeEnum(AdStatus).default(AdStatus.ACTIVE),
    daysDuration: z.coerce.number().int().min(1).max(365).default(30),
  }),
});

/**
 * GET / POST / PATCH /api/v1/admin/advertisements
 */
adminRouter.get('/advertisements', async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const ads = await prisma.advertisement.findMany({
      orderBy: { createdAt: 'desc' },
      take: 40,
      include: { business: { select: { id: true, name: true, slug: true } } },
    });
    res.json({ success: true, data: ads });
  } catch (error) {
    next(error);
  }
});

adminRouter.post(
  '/advertisements',
  validate(createAdSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const startsAt = new Date();
      const endsAt = new Date(startsAt.getTime() + req.body.daysDuration * 24 * 60 * 60 * 1000);
      const created = await prisma.advertisement.create({
        data: {
          businessId: req.body.businessId,
          title: req.body.title,
          placement: req.body.placement,
          imageUrl: req.body.imageUrl || null,
          targetUrl: req.body.targetUrl || null,
          status: req.body.status,
          startsAt,
          endsAt,
        },
        include: { business: { select: { id: true, name: true, slug: true } } },
      });
      res.status(201).json({ success: true, data: created });
    } catch (error) {
      next(error);
    }
  }
);

adminRouter.patch('/advertisements/:id', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const adId = String(req.params.id);
    const nextStatus = req.body?.status as AdStatus;
    if (!Object.values(AdStatus).includes(nextStatus)) {
      throw BadRequestError('Invalid advertisement status');
    }
    const updated = await prisma.advertisement.update({
      where: { id: adId },
      data: { status: nextStatus },
    });
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
});
