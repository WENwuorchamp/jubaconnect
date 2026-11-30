import { Router, Request, Response, NextFunction } from 'express';
import { CurrencyCode, JobType, Prisma, RoleType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate, authorize, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { ConflictError, ForbiddenError, NotFoundError } from '../../utils/errors';

export const jobsRouter = Router();

const createJobSchema = z.object({
  body: z.object({
    businessId: z.string().uuid(),
    title: z.string().trim().min(3).max(140),
    description: z.string().trim().min(15).max(3000),
    requirements: z.string().trim().max(2000).optional(),
    jobType: z.nativeEnum(JobType).default(JobType.FULL_TIME),
    locationText: z.string().trim().max(120).default('Juba, South Sudan'),
    salaryMin: z.coerce.number().min(0).optional(),
    salaryMax: z.coerce.number().min(0).optional(),
    currency: z.nativeEnum(CurrencyCode).default(CurrencyCode.USD),
  }),
});

const applyJobSchema = z.object({
  body: z.object({
    coverLetter: z.string().trim().min(10).max(2000),
    cvFileUrl: z.string().trim().max(500).optional(),
  }),
});

/**
 * GET /api/v1/jobs
 */
jobsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const jobType =
      typeof req.query.jobType === 'string' &&
      Object.values(JobType).includes(req.query.jobType as JobType)
        ? (req.query.jobType as JobType)
        : undefined;

    const where: Prisma.JobListingWhereInput = {
      isActive: true,
      ...(jobType ? { jobType } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
              { business: { name: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const jobs = await prisma.jobListing.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        business: { select: { id: true, name: true, slug: true, verificationStatus: true, isDemo: true } },
        _count: { select: { applications: true } },
      },
    });
    res.json({ success: true, data: jobs });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/jobs
 */
jobsRouter.post(
  '/',
  authenticate,
  authorize(RoleType.BUSINESS_OWNER, RoleType.ADMIN),
  validate(createJobSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const biz = await prisma.business.findUnique({ where: { id: req.body.businessId } });
      if (!biz) throw NotFoundError('Employer business not found');

      const isAdmin = req.user!.primaryRole === RoleType.ADMIN || req.user!.roles.includes(RoleType.ADMIN);
      if (!isAdmin && biz.ownerId !== req.user!.sub) {
        throw ForbiddenError('You can only post jobs for your own business');
      }

      const slug = `${req.body.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}-${Date.now().toString(36).slice(-4)}`;

      const job = await prisma.jobListing.create({
        data: {
          businessId: biz.id,
          title: req.body.title,
          slug,
          description: req.body.description,
          requirements: req.body.requirements,
          jobType: req.body.jobType,
          locationText: req.body.locationText,
          salaryMin: req.body.salaryMin,
          salaryMax: req.body.salaryMax,
          currency: req.body.currency,
        },
      });
      res.status(201).json({ success: true, data: job });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/v1/jobs/:id/apply
 */
jobsRouter.post(
  '/:id/apply',
  authenticate,
  validate(applyJobSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const jobId = String(req.params.id);
      const job = await prisma.jobListing.findUnique({ where: { id: jobId } });
      if (!job || !job.isActive) throw NotFoundError('Job listing not found');

      const existing = await prisma.jobApplication.findUnique({
        where: { jobListingId_userId: { jobListingId: jobId, userId: req.user!.sub } },
      });
      if (existing) {
        throw ConflictError('You have already applied for this position');
      }

      const application = await prisma.jobApplication.create({
        data: {
          jobListingId: jobId,
          userId: req.user!.sub,
          coverLetter: req.body.coverLetter,
          cvFileUrl: req.body.cvFileUrl,
        },
        include: {
          jobListing: { select: { title: true, business: { select: { name: true } } } },
        },
      });
      res.status(201).json({ success: true, data: application });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/jobs/applications/mine
 */
jobsRouter.get(
  '/applications/mine',
  authenticate,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const applications = await prisma.jobApplication.findMany({
        where: { userId: req.user!.sub },
        orderBy: { createdAt: 'desc' },
        include: {
          jobListing: {
            select: {
              title: true,
              jobType: true,
              locationText: true,
              business: { select: { name: true, slug: true } },
            },
          },
        },
      });
      res.json({ success: true, data: applications });
    } catch (error) {
      next(error);
    }
  }
);
