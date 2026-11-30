import { Router, Request, Response, NextFunction } from 'express';
import { BookingStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { NotFoundError } from '../../utils/errors';
import { logAuditEvent } from '../../utils/audit';

export const eventsRouter = Router();

const bookTicketSchema = z.object({
  body: z.object({
    quantity: z.coerce.number().int().min(1).max(20).default(1),
  }),
});

/**
 * GET /api/v1/events
 */
eventsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';

    const where: Prisma.EventWhereInput = {
      isPublished: true,
      ...(category ? { category: { equals: category, mode: 'insensitive' } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
              { venueName: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const events = await prisma.event.findMany({
      where,
      orderBy: { startAt: 'asc' },
      include: {
        business: { select: { name: true, slug: true } },
        _count: { select: { tickets: true } },
      },
    });
    res.json({ success: true, data: events });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/events/:id/tickets
 */
eventsRouter.post(
  '/:id/tickets',
  authenticate,
  validate(bookTicketSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const event = await prisma.event.findUnique({ where: { id: String(req.params.id) } });
      if (!event || !event.isPublished) {
        throw NotFoundError('Event not found');
      }

      const quantity = Number(req.body.quantity) || 1;
      const totalPrice = Number(event.ticketPrice) * quantity;
      const ticketCode = `JCE-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

      const ticket = await prisma.eventTicket.create({
        data: {
          eventId: event.id,
          userId: req.user!.sub,
          ticketCode,
          quantity,
          totalPrice,
          currency: event.currency,
          status: BookingStatus.CONFIRMED,
        },
        include: { event: { select: { title: true, venueName: true, startAt: true } } },
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'EVENT_TICKET_BOOKED',
        entityType: 'EventTicket',
        entityId: ticket.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { ticketCode, eventId: event.id },
      });

      res.status(201).json({ success: true, data: ticket });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/events/tickets/mine
 */
eventsRouter.get(
  '/tickets/mine',
  authenticate,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const tickets = await prisma.eventTicket.findMany({
        where: { userId: req.user!.sub },
        orderBy: { createdAt: 'desc' },
        include: {
          event: { select: { title: true, venueName: true, venueAddress: true, startAt: true } },
        },
      });
      res.json({ success: true, data: tickets });
    } catch (error) {
      next(error);
    }
  }
);
