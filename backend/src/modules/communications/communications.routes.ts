import { Router, Request, Response, NextFunction } from 'express';
import { NotificationType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { BadRequestError, NotFoundError, UnauthorizedError } from '../../utils/errors';
import { emitUserNotification, registerSseClient } from '../../sockets';
import { verifyAccessToken } from '../../utils/jwt';

export const communicationsRouter = Router();

/**
 * GET /api/v1/communications/stream?token=<JWT>
 * Native Server-Sent Events (SSE) real-time push stream for browser notifications & live chat.
 */
communicationsRouter.get('/stream', (req: Request, res: Response, next: NextFunction) => {
  try {
    const header = req.headers.authorization;
    const rawToken =
      (header?.startsWith('Bearer ') ? header.slice(7).trim() : '') ||
      (typeof req.query.token === 'string' ? req.query.token.trim() : '');

    if (!rawToken) return next(UnauthorizedError('Access token required for live stream'));

    const payload = verifyAccessToken(rawToken);
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify({ userId: payload.sub })}\n\n`);
    registerSseClient(payload.sub, res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 25000);

    res.on('close', () => clearInterval(keepAlive));
  } catch {
    return next(UnauthorizedError('Invalid or expired access token'));
  }
});

communicationsRouter.use(authenticate);

const sendMessageSchema = z.object({
  body: z.object({
    recipientId: z.string().uuid().optional(),
    recipientEmail: z.string().email().optional(),
    body: z.string().trim().min(1).max(2000),
  }),
});

function buildThreadId(userA: string, userB: string): string {
  return [userA, userB].sort().join('__');
}

/**
 * GET /api/v1/communications/notifications
 */
communicationsRouter.get(
  '/notifications',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const [items, unreadCount] = await Promise.all([
        prisma.notification.findMany({
          where: { userId: req.user!.sub },
          orderBy: { createdAt: 'desc' },
          take: 40,
        }),
        prisma.notification.count({
          where: { userId: req.user!.sub, isRead: false },
        }),
      ]);
      res.json({ success: true, data: { items, unreadCount } });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PATCH /api/v1/communications/notifications/read-all
 */
communicationsRouter.patch(
  '/notifications/read-all',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      await prisma.notification.updateMany({
        where: { userId: req.user!.sub, isRead: false },
        data: { isRead: true, readAt: new Date() },
      });
      res.json({ success: true, data: { markedAllRead: true } });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/communications/messages
 * Returns the user's recent sent and received messages grouped by threadId.
 */
communicationsRouter.get(
  '/messages',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const messages = await prisma.message.findMany({
        where: {
          OR: [{ senderId: req.user!.sub }, { recipientId: req.user!.sub }],
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          sender: { select: { id: true, email: true, profile: { select: { displayName: true } } } },
          recipient: { select: { id: true, email: true, profile: { select: { displayName: true } } } },
        },
      });
      res.json({ success: true, data: messages });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/v1/communications/messages
 * Customer-to-provider internal messaging with Socket.IO push.
 */
communicationsRouter.post(
  '/messages',
  validate(sendMessageSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      let recipientId = req.body.recipientId as string | undefined;
      if (!recipientId && req.body.recipientEmail) {
        const user = await prisma.user.findUnique({ where: { email: req.body.recipientEmail } });
        if (!user) throw NotFoundError('Recipient account not found');
        recipientId = user.id;
      }
      if (!recipientId) {
        throw BadRequestError('Provide recipientId or recipientEmail');
      }
      if (recipientId === req.user!.sub) {
        throw BadRequestError('Cannot send a message to yourself');
      }

      const threadId = buildThreadId(req.user!.sub, recipientId);
      const message = await prisma.message.create({
        data: {
          senderId: req.user!.sub,
          recipientId,
          threadId,
          body: req.body.body,
        },
        include: {
          sender: { select: { id: true, email: true, profile: { select: { displayName: true } } } },
          recipient: { select: { id: true, email: true, profile: { select: { displayName: true } } } },
        },
      });

      await prisma.notification.create({
        data: {
          userId: recipientId,
          type: NotificationType.MESSAGE,
          title: `New message from ${message.sender.profile?.displayName || message.sender.email}`,
          body: req.body.body.slice(0, 140),
          linkUrl: '/messages',
        },
      });

      emitUserNotification(recipientId, 'message:new', message);

      res.status(201).json({ success: true, data: message });
    } catch (error) {
      next(error);
    }
  }
);
