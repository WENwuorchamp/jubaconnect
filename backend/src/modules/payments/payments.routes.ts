import crypto from 'crypto';
import { Router, Request, Response, NextFunction } from 'express';
import { CurrencyCode, NotificationType, PaymentMethod, PaymentStatus, RoleType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { authenticate, authorize, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors';
import { logAuditEvent } from '../../utils/audit';
import { emitUserNotification } from '../../sockets';

export const paymentsRouter = Router();

const initiatePaymentSchema = z.object({
  body: z.object({
    bookingId: z.string().uuid().optional(),
    orderId: z.string().uuid().optional(),
    foodOrderId: z.string().uuid().optional(),
    method: z.nativeEnum(PaymentMethod),
    providerName: z.string().trim().max(60).optional(),
  }),
});

const confirmPaymentSchema = z.object({
  body: z.object({
    externalRef: z.string().trim().max(120).optional(),
    notes: z.string().trim().max(500).optional(),
  }),
});

/**
 * GET /api/v1/payments/methods
 * Lists enabled configurable payment methods without assuming external gateways are connected.
 */
paymentsRouter.get('/methods', (_req: Request, res: Response) => {
  const enabled = env.enabledPaymentProviders;
  res.json({
    success: true,
    data: {
      enabledMethods: enabled,
      supportedArchitecture: ['CASH', 'BANK_TRANSFER', 'MOBILE_MONEY', 'ONLINE_GATEWAY'],
      securityNotice:
        'JubaConnect never stores raw card numbers. External mobile-money and online gateways require configured provider credentials and webhook signature verification.',
    },
  });
});

/**
 * POST /api/v1/payments/initiate
 * Initiates a payment record and transaction ledger entry for a booking, marketplace order, or food order.
 */
paymentsRouter.post(
  '/initiate',
  authenticate,
  validate(initiatePaymentSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { bookingId, orderId, foodOrderId, method, providerName } = req.body;
      if (!bookingId && !orderId && !foodOrderId) {
        throw BadRequestError('Provide bookingId, orderId, or foodOrderId');
      }

      if (!env.enabledPaymentProviders.includes(method)) {
        throw BadRequestError(
          `Payment method ${method} is not currently enabled. Enabled methods: ${env.enabledPaymentProviders.join(', ')}`
        );
      }

      let amount = 0;
      let currency: CurrencyCode = CurrencyCode.SSP;

      if (bookingId) {
        const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
        if (!booking) throw NotFoundError('Booking not found');
        if (booking.userId !== req.user!.sub) throw ForbiddenError('Not your booking');
        amount = Number(booking.totalAmount);
        currency = booking.currency;
      } else if (orderId) {
        const order = await prisma.order.findUnique({ where: { id: orderId } });
        if (!order) throw NotFoundError('Order not found');
        if (order.userId !== req.user!.sub) throw ForbiddenError('Not your order');
        amount = Number(order.totalAmount);
        currency = order.currency;
      } else if (foodOrderId) {
        const foodOrder = await prisma.foodOrder.findUnique({ where: { id: foodOrderId } });
        if (!foodOrder) throw NotFoundError('Food order not found');
        if (foodOrder.userId !== req.user!.sub) throw ForbiddenError('Not your food order');
        amount = Number(foodOrder.totalAmount);
        currency = foodOrder.currency;
      }

      const commissionFee =
        method === PaymentMethod.CASH ? 0 : Number((amount * 0.03).toFixed(2));
      const receiptNumber = `JCRCT-${Date.now().toString(36).toUpperCase()}`;

      const payment = await prisma.payment.create({
        data: {
          userId: req.user!.sub,
          bookingId,
          orderId,
          foodOrderId,
          amount,
          commissionFee,
          currency,
          method,
          status: PaymentStatus.PENDING,
          providerName: providerName || method.toLowerCase(),
          receiptNumber,
          transactions: {
            create: [
              {
                eventType: 'INITIATED',
                amount,
                currency,
                status: PaymentStatus.PENDING,
                providerPayload: {
                  method,
                  mode: method === 'CASH' || method === 'BANK_TRANSFER' ? 'manual_workflow' : 'gateway',
                },
              },
            ],
          },
        },
        include: { transactions: true },
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'PAYMENT_INITIATED',
        entityType: 'Payment',
        entityId: payment.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { receiptNumber, method, amount, currency },
      });

      res.status(201).json({ success: true, data: payment });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/v1/payments/:id/confirm
 * Admin or Business Owner confirms manual Cash/Bank Transfer receipt and marks transaction PAID.
 */
paymentsRouter.post(
  '/:id/confirm',
  authenticate,
  authorize(RoleType.ADMIN, RoleType.BUSINESS_OWNER, RoleType.SERVICE_PROVIDER),
  validate(confirmPaymentSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const payment = await prisma.payment.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!payment) throw NotFoundError('Payment record not found');

      const updated = await prisma.$transaction(async (tx) => {
        const paid = await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: PaymentStatus.PAID,
            transactions: {
              create: [
                {
                  externalRef: req.body.externalRef || `MANUAL-${Date.now().toString(36)}`,
                  eventType: 'CONFIRMED',
                  amount: payment.amount,
                  currency: payment.currency,
                  status: PaymentStatus.PAID,
                  providerPayload: { confirmedBy: req.user!.sub, notes: req.body.notes || null },
                },
              ],
            },
          },
          include: { transactions: true },
        });

        if (payment.bookingId) {
          await tx.booking.update({
            where: { id: payment.bookingId },
            data: { paymentStatus: PaymentStatus.PAID },
          });
        }
        if (payment.orderId) {
          await tx.order.update({
            where: { id: payment.orderId },
            data: { paymentStatus: PaymentStatus.PAID },
          });
        }
        if (payment.foodOrderId) {
          await tx.foodOrder.update({
            where: { id: payment.foodOrderId },
            data: { paymentStatus: PaymentStatus.PAID },
          });
        }

        await tx.notification.create({
          data: {
            userId: payment.userId,
            type: NotificationType.PAYMENT_CONFIRMATION,
            title: `Payment Receipt ${payment.receiptNumber}`,
            body: `Your ${payment.method} payment of ${payment.currency} ${payment.amount} has been confirmed.`,
            linkUrl: '/messages',
          },
        });

        return paid;
      });

      emitUserNotification(payment.userId, 'payment:confirmed', {
        paymentId: payment.id,
        receiptNumber: payment.receiptNumber,
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'PAYMENT_CONFIRMED',
        entityType: 'Payment',
        entityId: payment.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/v1/payments/:id/refund
 * Admin-only refund workflow.
 */
paymentsRouter.post(
  '/:id/refund',
  authenticate,
  authorize(RoleType.ADMIN),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const payment = await prisma.payment.findUnique({ where: { id: String(req.params.id) } });
      if (!payment) throw NotFoundError('Payment not found');
      if (payment.status !== PaymentStatus.PAID) {
        throw BadRequestError('Only PAID payments can be refunded');
      }

      const refunded = await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.REFUNDED,
          transactions: {
            create: [
              {
                eventType: 'REFUNDED',
                amount: payment.amount,
                currency: payment.currency,
                status: PaymentStatus.REFUNDED,
                providerPayload: { refundedBy: req.user!.sub },
              },
            ],
          },
        },
        include: { transactions: true },
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'PAYMENT_REFUNDED',
        entityType: 'Payment',
        entityId: payment.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });

      res.json({ success: true, data: refunded });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/v1/payments/webhook/:provider
 * Verifies HMAC-SHA256 provider callback signatures when PAYMENT_WEBHOOK_SECRET is configured.
 */
paymentsRouter.post('/webhook/:provider', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!secret) {
      return res.status(503).json({
        success: false,
        error: {
          code: 'WEBHOOK_NOT_CONFIGURED',
          message: 'Configure PAYMENT_WEBHOOK_SECRET in backend/.env to enable live gateway webhooks.',
        },
      });
    }

    const signature = req.get('x-jubaconnect-signature') || '';
    const expected = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(req.body))
      .digest('hex');

    if (!signature || signature !== expected) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_SIGNATURE', message: 'Webhook signature verification failed' },
      });
    }

    return res.json({ success: true, data: { received: true, provider: String(req.params.provider) } });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/v1/payments/mine
 */
paymentsRouter.get('/mine', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const payments = await prisma.payment.findMany({
      where: { userId: req.user!.sub },
      orderBy: { createdAt: 'desc' },
      include: {
        booking: { select: { reference: true, bookingType: true } },
        order: { select: { orderNumber: true } },
        foodOrder: { select: { orderNumber: true } },
      },
    });
    res.json({ success: true, data: payments });
  } catch (error) {
    next(error);
  }
});
