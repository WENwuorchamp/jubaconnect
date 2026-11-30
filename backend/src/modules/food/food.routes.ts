import { Router, Request, Response, NextFunction } from 'express';
import { FulfillmentType, OrderStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { BadRequestError, NotFoundError } from '../../utils/errors';
import { logAuditEvent } from '../../utils/audit';

export const foodRouter = Router();

const createFoodOrderSchema = z.object({
  body: z.object({
    restaurantId: z.string().uuid(),
    fulfillmentType: z.nativeEnum(FulfillmentType).default(FulfillmentType.DELIVERY),
    deliveryAddress: z.string().trim().max(250).optional(),
    notes: z.string().trim().max(500).optional(),
    items: z
      .array(
        z.object({
          menuId: z.string().uuid(),
          quantity: z.coerce.number().int().min(1).max(30),
          notes: z.string().trim().max(200).optional(),
        })
      )
      .min(1, 'Select at least one menu item'),
  }),
});

/**
 * GET /api/v1/food/restaurants
 * Lists restaurants in Juba with their active digital menus.
 */
foodRouter.get('/restaurants', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const restaurants = await prisma.restaurant.findMany({
      orderBy: [{ isOpen: 'desc' }, { createdAt: 'desc' }],
      include: {
        business: {
          select: {
            id: true,
            name: true,
            slug: true,
            tagline: true,
            averageRating: true,
            reviewCount: true,
            verificationStatus: true,
            isDemo: true,
            locations: {
              take: 1,
              include: { neighbourhood: { select: { name: true, slug: true } } },
            },
          },
        },
        menus: {
          where: { isAvailable: true },
          orderBy: [{ category: 'asc' }, { name: 'asc' }],
        },
      },
    });
    res.json({ success: true, data: restaurants });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/food/orders
 * Places a food delivery or pickup order calculated directly from verified menu prices.
 */
foodRouter.post(
  '/orders',
  authenticate,
  validate(createFoodOrderSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const restaurant = await prisma.restaurant.findUnique({
        where: { id: req.body.restaurantId },
        include: { menus: true },
      });

      if (!restaurant) {
        throw NotFoundError('Restaurant not found');
      }

      if (req.body.fulfillmentType === FulfillmentType.DELIVERY && !req.body.deliveryAddress) {
        throw BadRequestError('Delivery address is required for food delivery');
      }

      const menuMap = new Map(restaurant.menus.map((m) => [m.id, m]));
      let subtotal = 0;

      const orderItems = req.body.items.map(
        (line: { menuId: string; quantity: number; notes?: string }) => {
          const menuItem = menuMap.get(line.menuId);
          if (!menuItem || !menuItem.isAvailable) {
            throw BadRequestError('One or more selected menu items are unavailable');
          }
          const unitPrice = Number(menuItem.price);
          const totalPrice = unitPrice * line.quantity;
          subtotal += totalPrice;
          return {
            menuId: menuItem.id,
            quantity: line.quantity,
            unitPrice,
            totalPrice,
            notes: line.notes,
          };
        }
      );

      const deliveryFee =
        req.body.fulfillmentType === FulfillmentType.DELIVERY ? Number(restaurant.deliveryFee) : 0;
      const totalAmount = subtotal + deliveryFee;
      const orderNumber = `JCF-${Date.now().toString(36).toUpperCase()}`;

      const foodOrder = await prisma.foodOrder.create({
        data: {
          orderNumber,
          userId: req.user!.sub,
          restaurantId: restaurant.id,
          status: OrderStatus.PENDING,
          fulfillmentType: req.body.fulfillmentType,
          subtotal,
          deliveryFee,
          totalAmount,
          currency: restaurant.currency,
          deliveryAddress: req.body.deliveryAddress,
          notes: req.body.notes,
          items: { create: orderItems },
        },
        include: {
          restaurant: { include: { business: { select: { name: true, slug: true } } } },
          items: { include: { menu: { select: { name: true } } } },
        },
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'FOOD_ORDER_PLACED',
        entityType: 'FoodOrder',
        entityId: foodOrder.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { orderNumber, totalAmount },
      });

      res.status(201).json({ success: true, data: foodOrder });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/food/orders/mine
 */
foodRouter.get(
  '/orders/mine',
  authenticate,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const orders = await prisma.foodOrder.findMany({
        where: { userId: req.user!.sub },
        orderBy: { createdAt: 'desc' },
        include: {
          restaurant: { include: { business: { select: { name: true, slug: true } } } },
          items: { include: { menu: { select: { name: true } } } },
        },
      });
      res.json({ success: true, data: orders });
    } catch (error) {
      next(error);
    }
  }
);
