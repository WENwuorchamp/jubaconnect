import { Router, Request, Response, NextFunction } from 'express';
import { BookingStatus, BookingType, Prisma, PropertyListingType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { BadRequestError, NotFoundError } from '../../utils/errors';
import { logAuditEvent } from '../../utils/audit';

export const accommodationRouter = Router();

const reserveAccommodationSchema = z.object({
  body: z.object({
    listingId: z.string().uuid(),
    checkInDate: z.string().min(4),
    checkOutDate: z.string().optional(),
    guests: z.coerce.number().int().min(1).max(20).default(1),
    customerNotes: z.string().trim().max(1000).optional(),
  }),
});

/**
 * GET /api/v1/accommodation/properties
 * Lists Juba hotels, apartments, house rentals, office spaces, and properties for sale.
 */
accommodationRouter.get('/properties', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const listingType =
      typeof req.query.listingType === 'string' &&
      Object.values(PropertyListingType).includes(req.query.listingType as PropertyListingType)
        ? (req.query.listingType as PropertyListingType)
        : undefined;
    const neighbourhood =
      typeof req.query.neighbourhood === 'string' ? req.query.neighbourhood.trim() : '';

    const where: Prisma.PropertyWhereInput = {
      isActive: true,
      ...(listingType ? { listingType } : {}),
      ...(neighbourhood ? { neighbourhood: { slug: neighbourhood } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
              { address: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const properties = await prisma.property.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        business: {
          select: { id: true, name: true, slug: true, verificationStatus: true, phone: true, isDemo: true },
        },
        neighbourhood: { select: { id: true, name: true, slug: true } },
        accommodationListings: {
          where: { isAvailable: true },
          orderBy: { pricePerPeriod: 'asc' },
        },
      },
    });

    res.json({ success: true, data: properties });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/accommodation/reserve
 * Creates a tracked accommodation reservation inside the universal Booking engine.
 */
accommodationRouter.post(
  '/reserve',
  authenticate,
  validate(reserveAccommodationSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const listing = await prisma.accommodationListing.findUnique({
        where: { id: req.body.listingId },
        include: { property: { include: { business: true } } },
      });

      if (!listing || !listing.isAvailable) {
        throw NotFoundError('Accommodation unit not available');
      }

      const checkIn = new Date(req.body.checkInDate);
      if (Number.isNaN(checkIn.getTime())) {
        throw BadRequestError('Invalid check-in date');
      }

      let periods = 1;
      let checkOut: Date | undefined;
      if (req.body.checkOutDate) {
        checkOut = new Date(req.body.checkOutDate);
        if (!Number.isNaN(checkOut.getTime()) && checkOut > checkIn) {
          periods = Math.max(
            1,
            Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24))
          );
        }
      }

      const unitPrice = Number(listing.pricePerPeriod);
      const totalAmount = listing.periodUnit === 'night' ? unitPrice * periods : unitPrice;
      const reference = `JCA-${Date.now().toString(36).toUpperCase()}`;

      const bookingType =
        listing.property.listingType === PropertyListingType.HOTEL_ROOM
          ? BookingType.HOTEL
          : BookingType.APARTMENT;

      const booking = await prisma.booking.create({
        data: {
          reference,
          userId: req.user!.sub,
          businessId: listing.property.businessId,
          bookingType,
          status: BookingStatus.PENDING,
          scheduledDate: checkIn,
          endDate: checkOut,
          totalAmount,
          currency: listing.currency,
          cancellationPolicy: 'Free cancellation up to 24 hours before check-in.',
          customerNotes: req.body.customerNotes || `${req.body.guests} guest(s)`,
          statusHistory: [
            {
              status: 'PENDING',
              timestamp: new Date().toISOString(),
              actorUserId: req.user!.sub,
              note: `Reservation inquiry for ${listing.unitName} (${periods} ${listing.periodUnit})`,
            },
          ],
          items: {
            create: [
              {
                title: `${listing.property.title} — ${listing.unitName}`,
                quantity: listing.periodUnit === 'night' ? periods : 1,
                unitPrice,
                totalPrice: totalAmount,
                metadata: { guests: req.body.guests, periodUnit: listing.periodUnit },
              },
            ],
          },
        },
        include: { items: true, business: { select: { name: true, slug: true } } },
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'ACCOMMODATION_RESERVATION_CREATED',
        entityType: 'Booking',
        entityId: booking.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { reference, unitName: listing.unitName },
      });

      res.status(201).json({ success: true, data: booking });
    } catch (error) {
      next(error);
    }
  }
);
