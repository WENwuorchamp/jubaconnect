import { Router, Response, NextFunction } from 'express';
import { NotificationType, RoleType, VerificationStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate, authorize, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { NotFoundError } from '../../utils/errors';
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
