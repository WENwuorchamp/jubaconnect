import { Router, Request, Response, NextFunction } from 'express';
import { CityReportCategory, CityReportStatus, NotificationType, RoleType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate, authorize, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { NotFoundError } from '../../utils/errors';
import { logAuditEvent } from '../../utils/audit';
import { emitUserNotification } from '../../sockets';

export const civicRouter = Router();

const createReportSchema = z.object({
  body: z.object({
    category: z.nativeEnum(CityReportCategory),
    title: z.string().trim().min(5).max(140),
    description: z.string().trim().min(10).max(2000),
    locationText: z.string().trim().min(3).max(200),
    neighbourhoodId: z.string().uuid().optional(),
  }),
});

/**
 * GET /api/v1/civic/emergency
 * Returns published emergency directory entries along with verification status.
 */
civicRouter.get('/emergency', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const contacts = await prisma.emergencyContact.findMany({
      where: { isPublished: true },
      orderBy: { displayOrder: 'asc' },
    });

    const safetyAlerts = await prisma.publicAnnouncement.findMany({
      where: { isPublished: true, isEmergency: true },
      orderBy: { publishedAt: 'desc' },
      take: 5,
    });

    res.json({
      success: true,
      data: {
        contacts,
        safetyAlerts,
        verificationNotice:
          'Emergency phone numbers must be verified by authorized JubaConnect administrators before live publication. Entries marked PENDING or DEMO are placeholders for local testing.',
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/civic/announcements
 */
civicRouter.get('/announcements', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const announcements = await prisma.publicAnnouncement.findMany({
      where: { isPublished: true },
      orderBy: [{ isEmergency: 'desc' }, { publishedAt: 'desc' }],
      take: 20,
      include: {
        institution: {
          select: { id: true, name: true, institutionType: true, isOfficiallyAuthorized: true },
        },
      },
    });
    res.json({ success: true, data: announcements });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/civic/institutions
 */
civicRouter.get('/institutions', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const institutions = await prisma.governmentInstitution.findMany({
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: institutions });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/civic/reports
 * Authenticated residents can report city infrastructure or safety issues.
 */
civicRouter.post(
  '/reports',
  authenticate,
  validate(createReportSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const jubaCity = await prisma.city.findUniqueOrThrow({ where: { slug: 'juba' } });
      const reference = `JCR-${Date.now().toString(36).toUpperCase()}`;

      const report = await prisma.cityReport.create({
        data: {
          reference,
          cityId: jubaCity.id,
          reporterId: req.user!.sub,
          neighbourhoodId: req.body.neighbourhoodId,
          category: req.body.category,
          title: req.body.title,
          description: req.body.description,
          locationText: req.body.locationText,
          responseHistory: [
            {
              status: 'SUBMITTED',
              timestamp: new Date().toISOString(),
              note: 'Report submitted by resident.',
            },
          ],
        },
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'CITY_REPORT_SUBMITTED',
        entityType: 'CityReport',
        entityId: report.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { reference, category: report.category },
      });

      res.status(201).json({ success: true, data: report });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/civic/reports/mine
 */
civicRouter.get(
  '/reports/mine',
  authenticate,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const reports = await prisma.cityReport.findMany({
        where: { reporterId: req.user!.sub },
        orderBy: { createdAt: 'desc' },
        include: { neighbourhood: { select: { name: true } } },
      });
      res.json({ success: true, data: reports });
    } catch (error) {
      next(error);
    }
  }
);

const updateReportStatusSchema = z.object({
  body: z.object({
    status: z.nativeEnum(CityReportStatus),
    note: z.string().trim().max(500).optional(),
  }),
});

/**
 * GET /api/v1/civic/reports
 * Admin or authorized Institutional accounts view all Juba city reports.
 */
civicRouter.get(
  '/reports',
  authenticate,
  authorize(RoleType.ADMIN, RoleType.GOVERNMENT_INSTITUTION),
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const reports = await prisma.cityReport.findMany({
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
  }
);

/**
 * PATCH /api/v1/civic/reports/:id/status
 */
civicRouter.patch(
  '/reports/:id/status',
  authenticate,
  authorize(RoleType.ADMIN, RoleType.GOVERNMENT_INSTITUTION),
  validate(updateReportStatusSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.cityReport.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!existing) throw NotFoundError('City report not found');

      const history = Array.isArray(existing.responseHistory) ? [...existing.responseHistory] : [];
      history.push({
        status: req.body.status,
        timestamp: new Date().toISOString(),
        actorUserId: req.user!.sub,
        note: req.body.note || `Status updated to ${req.body.status}`,
      });

      const updated = await prisma.cityReport.update({
        where: { id: existing.id },
        data: {
          status: req.body.status,
          responseHistory: history,
        },
      });

      await prisma.notification.create({
        data: {
          userId: existing.reporterId,
          type: NotificationType.CITY_ANNOUNCEMENT,
          title: `City Report ${existing.reference}: ${req.body.status}`,
          body: req.body.note || `Your city report "${existing.title}" is now ${req.body.status}.`,
          linkUrl: '/dashboard',
        },
      });
      emitUserNotification(existing.reporterId, 'report:status', {
        reference: existing.reference,
        status: req.body.status,
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);
