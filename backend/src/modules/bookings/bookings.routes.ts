import { Router, Response, NextFunction } from 'express';
import { BookingStatus, BookingType, NotificationType, RoleType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate, authorize, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors';
import { logAuditEvent } from '../../utils/audit';
import { emitUserNotification } from '../../sockets';

export const bookingsRouter = Router();

bookingsRouter.use(authenticate);

const createBookingSchema = z.object({
  body: z.object({
    serviceId: z.string().uuid(),
    bookingType: z.nativeEnum(BookingType).default(BookingType.PROFESSIONAL_SERVICE),
    scheduledDate: z.string().min(4, 'Scheduled date is required'),
    scheduledTimeSlot: z.string().trim().max(50).optional(),
    endDate: z.string().optional(),
    quantity: z.coerce.number().int().min(1).max(50).default(1),
    customerNotes: z.string().trim().max(1000).optional(),
  }),
});

const updateBookingStatusSchema = z.object({
  body: z.object({
    status: z.nativeEnum(BookingStatus),
    providerNotes: z.string().trim().max(1000).optional(),
  }),
});

/**
 * POST /api/v1/bookings
 * Universal booking creation for any bookable JubaConnect service.
 */
bookingsRouter.post(
  '/',
  validate(createBookingSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const service = await prisma.service.findUnique({
        where: { id: req.body.serviceId },
        include: {
          business: { select: { id: true, name: true, ownerId: true } },
          provider: { select: { id: true, userId: true, profession: true } },
        },
      });

      if (!service || !service.isActive) {
        throw NotFoundError('Service listing not found or inactive');
      }

      const scheduledDate = new Date(req.body.scheduledDate);
      if (Number.isNaN(scheduledDate.getTime())) {
        throw BadRequestError('Invalid scheduledDate format');
      }

      const endDate = req.body.endDate ? new Date(req.body.endDate) : undefined;
      const quantity = Number(req.body.quantity) || 1;
      const unitPrice = Number(service.priceAmount ?? 0);
      const totalAmount = unitPrice * quantity;
      const reference = `JCB-${Date.now().toString(36).toUpperCase()}`;

      const booking = await prisma.booking.create({
        data: {
          reference,
          userId: req.user!.sub,
          businessId: service.businessId,
          providerId: service.providerId,
          bookingType: req.body.bookingType,
          status: BookingStatus.PENDING,
          scheduledDate,
          scheduledTimeSlot: req.body.scheduledTimeSlot,
          endDate: endDate && !Number.isNaN(endDate.getTime()) ? endDate : undefined,
          totalAmount,
          currency: service.currency,
          cancellationPolicy: 'Free cancellation up to 2 hours before scheduled time.',
          customerNotes: req.body.customerNotes,
          statusHistory: [
            {
              status: 'PENDING',
              timestamp: new Date().toISOString(),
              actorUserId: req.user!.sub,
              note: 'Booking request submitted by customer.',
            },
          ],
          items: {
            create: [
              {
                serviceId: service.id,
                title: service.title,
                quantity,
                unitPrice,
                totalPrice: totalAmount,
              },
            ],
          },
        },
        include: {
          items: true,
          business: { select: { id: true, name: true, slug: true } },
          provider: { select: { id: true, profession: true } },
        },
      });

      const recipientUserId = service.business?.ownerId || service.provider?.userId;
      if (recipientUserId && recipientUserId !== req.user!.sub) {
        await prisma.notification.create({
          data: {
            userId: recipientUserId,
            type: NotificationType.BOOKING_UPDATE,
            title: `New Booking Request (${reference})`,
            body: `You received a new booking request for ${service.title}.`,
            linkUrl: '/bookings',
          },
        });
        emitUserNotification(recipientUserId, 'booking:new', {
          bookingId: booking.id,
          reference,
          serviceTitle: service.title,
        });
      }

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'BOOKING_CREATED',
        entityType: 'Booking',
        entityId: booking.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { reference, bookingType: booking.bookingType },
      });

      res.status(201).json({ success: true, data: booking });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/bookings/mine
 * Authenticated customer's bookings history.
 */
bookingsRouter.get('/mine', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const bookings = await prisma.booking.findMany({
      where: { userId: req.user!.sub },
      orderBy: { createdAt: 'desc' },
      include: {
        items: { include: { service: { select: { slug: true, title: true } } } },
        business: { select: { id: true, name: true, slug: true } },
        provider: {
          select: {
            id: true,
            profession: true,
            user: { select: { profile: { select: { displayName: true } } } },
          },
        },
      },
    });
    res.json({ success: true, data: bookings });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/bookings/provider
 * Incoming bookings for Business Owners, Independent Service Providers, or Admins.
 */
bookingsRouter.get(
  '/provider',
  authorize(RoleType.BUSINESS_OWNER, RoleType.SERVICE_PROVIDER, RoleType.ADMIN),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const isAdmin =
        req.user!.primaryRole === RoleType.ADMIN || req.user!.roles.includes(RoleType.ADMIN);

      const bookings = await prisma.booking.findMany({
        where: isAdmin
          ? undefined
          : {
              OR: [
                { business: { ownerId: req.user!.sub } },
                { provider: { userId: req.user!.sub } },
              ],
            },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          user: {
            select: {
              email: true,
              phone: true,
              profile: { select: { displayName: true, firstName: true, lastName: true } },
            },
          },
          items: true,
          business: { select: { id: true, name: true } },
          provider: { select: { id: true, profession: true } },
        },
      });
      res.json({ success: true, data: bookings });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PATCH /api/v1/bookings/:id/status
 * Provider confirms/rejects/starts/completes; Customer or Admin can cancel.
 */
bookingsRouter.patch(
  '/:id/status',
  validate(updateBookingStatusSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const booking = await prisma.booking.findUnique({
        where: { id: String(req.params.id) },
        include: {
          business: { select: { ownerId: true } },
          provider: { select: { userId: true } },
        },
      });

      if (!booking) {
        throw NotFoundError('Booking not found');
      }

      const isAdmin =
        req.user!.primaryRole === RoleType.ADMIN || req.user!.roles.includes(RoleType.ADMIN);
      const isCustomer = booking.userId === req.user!.sub;
      const isProviderOwner =
        booking.business?.ownerId === req.user!.sub || booking.provider?.userId === req.user!.sub;

      const nextStatus = req.body.status as BookingStatus;

      if (nextStatus === BookingStatus.CANCELLED) {
        if (!isCustomer && !isProviderOwner && !isAdmin) {
          throw ForbiddenError('You cannot cancel this booking');
        }
      } else if (!isProviderOwner && !isAdmin) {
        throw ForbiddenError('Only the assigned provider or an administrator can update this status');
      }

      const history = Array.isArray(booking.statusHistory) ? [...booking.statusHistory] : [];
      history.push({
        status: nextStatus,
        timestamp: new Date().toISOString(),
        actorUserId: req.user!.sub,
        note: req.body.providerNotes || `Status updated to ${nextStatus}`,
      });

      const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: {
          status: nextStatus,
          providerNotes: req.body.providerNotes ?? booking.providerNotes,
          statusHistory: history,
        },
        include: { items: true },
      });

      if (booking.userId !== req.user!.sub) {
        await prisma.notification.create({
          data: {
            userId: booking.userId,
            type: NotificationType.BOOKING_UPDATE,
            title: `Booking ${booking.reference} is now ${nextStatus}`,
            body: req.body.providerNotes || `Your booking status changed to ${nextStatus}.`,
            linkUrl: '/bookings',
          },
        });
        emitUserNotification(booking.userId, 'booking:status', {
          bookingId: booking.id,
          reference: booking.reference,
          status: nextStatus,
        });
      }

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: `BOOKING_${nextStatus}`,
        entityType: 'Booking',
        entityId: booking.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);
