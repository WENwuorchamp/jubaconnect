import { Router, Request, Response, NextFunction } from 'express';
import { BookingStatus, RoleType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate, authorize, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors';

export const reviewsRouter = Router();

const createReviewSchema = z.object({
  body: z.object({
    serviceId: z.string().uuid().optional(),
    businessId: z.string().uuid().optional(),
    providerId: z.string().uuid().optional(),
    bookingId: z.string().uuid().optional(),
    rating: z.coerce.number().int().min(1).max(5),
    title: z.string().trim().max(120).optional(),
    comment: z.string().trim().min(5).max(1500),
    photoUrls: z.array(z.string().url()).max(5).default([]),
  }),
});

const respondReviewSchema = z.object({
  body: z.object({
    providerResponse: z.string().trim().min(2).max(1000),
  }),
});

/**
 * GET /api/v1/reviews
 */
reviewsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const serviceId = typeof req.query.serviceId === 'string' ? req.query.serviceId : undefined;
    const businessId = typeof req.query.businessId === 'string' ? req.query.businessId : undefined;
    const providerId = typeof req.query.providerId === 'string' ? req.query.providerId : undefined;

    const reviews = await prisma.review.findMany({
      where: {
        isVisible: true,
        ...(serviceId ? { serviceId } : {}),
        ...(businessId ? { businessId } : {}),
        ...(providerId ? { providerId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: {
        user: { select: { profile: { select: { displayName: true, firstName: true } } } },
      },
    });
    res.json({ success: true, data: reviews });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/reviews
 * Submits a customer review; automatically awards isVerifiedBooking ONLY for verified user bookings.
 */
reviewsRouter.post(
  '/',
  authenticate,
  validate(createReviewSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { serviceId, businessId, providerId, bookingId, rating, title, comment, photoUrls } =
        req.body;

      if (!serviceId && !businessId && !providerId) {
        throw BadRequestError('Provide serviceId, businessId, or providerId to review');
      }

      let isVerifiedBooking = false;
      if (bookingId) {
        const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
        if (
          booking &&
          booking.userId === req.user!.sub &&
          (booking.status === BookingStatus.COMPLETED || booking.status === BookingStatus.CONFIRMED)
        ) {
          isVerifiedBooking = true;
        }
      } else if (serviceId) {
        const matchingBooking = await prisma.booking.findFirst({
          where: {
            userId: req.user!.sub,
            status: { in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] },
            items: { some: { serviceId } },
          },
        });
        if (matchingBooking) isVerifiedBooking = true;
      }

      const review = await prisma.review.create({
        data: {
          userId: req.user!.sub,
          serviceId,
          businessId,
          providerId,
          bookingId: isVerifiedBooking ? bookingId : undefined,
          rating,
          title,
          comment,
          photoUrls,
          isVerifiedBooking,
        },
        include: {
          user: { select: { profile: { select: { displayName: true, firstName: true } } } },
        },
      });

      // Recalculate aggregate rating on Service or Business
      if (serviceId) {
        const agg = await prisma.review.aggregate({
          where: { serviceId, isVisible: true },
          _avg: { rating: true },
          _count: { rating: true },
        });
        await prisma.service.update({
          where: { id: serviceId },
          data: {
            averageRating: Number((agg._avg.rating || 0).toFixed(2)),
            reviewCount: agg._count.rating,
          },
        });
      }

      if (businessId) {
        const agg = await prisma.review.aggregate({
          where: { businessId, isVisible: true },
          _avg: { rating: true },
          _count: { rating: true },
        });
        await prisma.business.update({
          where: { id: businessId },
          data: {
            averageRating: Number((agg._avg.rating || 0).toFixed(2)),
            reviewCount: agg._count.rating,
          },
        });
      }

      res.status(201).json({ success: true, data: review });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PATCH /api/v1/reviews/:id/respond
 * Business Owner or Provider replies to a review.
 */
reviewsRouter.patch(
  '/:id/respond',
  authenticate,
  authorize(RoleType.BUSINESS_OWNER, RoleType.SERVICE_PROVIDER, RoleType.ADMIN),
  validate(respondReviewSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const review = await prisma.review.findUnique({
        where: { id: String(req.params.id) },
        include: {
          business: { select: { ownerId: true } },
          provider: { select: { userId: true } },
        },
      });
      if (!review) throw NotFoundError('Review not found');

      const isAdmin = req.user!.primaryRole === RoleType.ADMIN || req.user!.roles.includes(RoleType.ADMIN);
      const isOwner =
        review.business?.ownerId === req.user!.sub || review.provider?.userId === req.user!.sub;
      if (!isAdmin && !isOwner) {
        throw ForbiddenError('Only the reviewed provider or admin can respond');
      }

      const updated = await prisma.review.update({
        where: { id: review.id },
        data: {
          providerResponse: req.body.providerResponse,
          providerRespondedAt: new Date(),
        },
      });
      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/v1/reviews/:id/flag
 */
reviewsRouter.post(
  '/:id/flag',
  authenticate,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const updated = await prisma.review.update({
        where: { id: String(req.params.id) },
        data: { isFlagged: true },
      });
      res.json({ success: true, data: { id: updated.id, isFlagged: true } });
    } catch (error) {
      next(error);
    }
  }
);
