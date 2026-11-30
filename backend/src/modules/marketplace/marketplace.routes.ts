import { Router, Request, Response, NextFunction } from 'express';
import { CurrencyCode, FulfillmentType, OrderStatus, Prisma, RoleType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate, authorize, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors';
import { logAuditEvent } from '../../utils/audit';

export const marketplaceRouter = Router();

const cartItemSchema = z.object({
  body: z.object({
    productId: z.string().uuid(),
    quantity: z.coerce.number().int().min(1).max(100),
  }),
});

const checkoutSchema = z.object({
  body: z.object({
    fulfillmentType: z.nativeEnum(FulfillmentType).default(FulfillmentType.DELIVERY),
    deliveryAddress: z.string().trim().max(250).optional(),
    notes: z.string().trim().max(500).optional(),
  }),
});

const createProductSchema = z.object({
  body: z.object({
    businessId: z.string().uuid(),
    productCategoryId: z.string().uuid(),
    name: z.string().trim().min(2).max(140),
    description: z.string().trim().min(10).max(2000),
    price: z.coerce.number().positive(),
    currency: z.nativeEnum(CurrencyCode).default(CurrencyCode.SSP),
    sku: z.string().trim().max(50).optional(),
    quantityAvailable: z.coerce.number().int().min(0).default(10),
  }),
});

/**
 * GET /api/v1/marketplace/categories
 */
marketplaceRouter.get('/categories', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const categories = await prisma.productCategory.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      include: { _count: { select: { products: { where: { isActive: true } } } } },
    });
    res.json({ success: true, data: categories });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/marketplace/products
 */
marketplaceRouter.get('/products', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';

    const where: Prisma.ProductWhereInput = {
      isActive: true,
      ...(category ? { productCategory: { slug: category } } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
              { business: { name: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const products = await prisma.product.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      include: {
        productCategory: { select: { id: true, name: true, slug: true } },
        business: { select: { id: true, name: true, slug: true, verificationStatus: true, isDemo: true } },
        inventory: true,
      },
    });

    res.json({ success: true, data: products });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/marketplace/products
 * Seller adds a new product with inventory tracking.
 */
marketplaceRouter.post(
  '/products',
  authenticate,
  authorize(RoleType.BUSINESS_OWNER, RoleType.ADMIN),
  validate(createProductSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const biz = await prisma.business.findUnique({ where: { id: req.body.businessId } });
      if (!biz) throw NotFoundError('Business not found');

      const isAdmin = req.user!.primaryRole === RoleType.ADMIN || req.user!.roles.includes(RoleType.ADMIN);
      if (!isAdmin && biz.ownerId !== req.user!.sub) {
        throw ForbiddenError('You can only add products to your own business');
      }

      const slug = `${req.body.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}-${Date.now().toString(36).slice(-4)}`;

      const product = await prisma.product.create({
        data: {
          businessId: biz.id,
          productCategoryId: req.body.productCategoryId,
          name: req.body.name,
          slug,
          description: req.body.description,
          price: req.body.price,
          currency: req.body.currency,
          sku: req.body.sku,
          inventory: {
            create: {
              quantityAvailable: req.body.quantityAvailable,
            },
          },
        },
        include: { inventory: true, productCategory: true },
      });

      res.status(201).json({ success: true, data: product });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/marketplace/cart
 */
marketplaceRouter.get('/cart', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const cart = await prisma.shoppingCart.findUnique({
      where: { userId: req.user!.sub },
      include: {
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            product: {
              include: {
                business: { select: { id: true, name: true, slug: true } },
                inventory: true,
              },
            },
          },
        },
      },
    });
    res.json({ success: true, data: cart || { items: [] } });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/marketplace/cart/items
 */
marketplaceRouter.post(
  '/cart/items',
  authenticate,
  validate(cartItemSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const product = await prisma.product.findUnique({
        where: { id: req.body.productId },
        include: { inventory: true },
      });
      if (!product || !product.isActive) {
        throw NotFoundError('Product not found');
      }

      const available = product.inventory?.quantityAvailable ?? 0;
      if (available < req.body.quantity) {
        throw BadRequestError(`Only ${available} unit(s) currently available in inventory`);
      }

      const cart = await prisma.shoppingCart.upsert({
        where: { userId: req.user!.sub },
        update: {},
        create: { userId: req.user!.sub },
      });

      const item = await prisma.cartItem.upsert({
        where: { cartId_productId: { cartId: cart.id, productId: product.id } },
        update: { quantity: req.body.quantity },
        create: { cartId: cart.id, productId: product.id, quantity: req.body.quantity },
        include: { product: true },
      });

      res.status(201).json({ success: true, data: item });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /api/v1/marketplace/cart/items/:productId
 */
marketplaceRouter.delete(
  '/cart/items/:productId',
  authenticate,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const cart = await prisma.shoppingCart.findUnique({ where: { userId: req.user!.sub } });
      if (cart) {
        await prisma.cartItem.deleteMany({
          where: { cartId: cart.id, productId: String(req.params.productId) },
        });
      }
      res.json({ success: true, data: { removed: true } });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/v1/marketplace/orders/checkout
 * Atomic checkout: verifies inventory, decrements stock, splits orders per seller business, clears cart.
 */
marketplaceRouter.post(
  '/orders/checkout',
  authenticate,
  validate(checkoutSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const cart = await prisma.shoppingCart.findUnique({
        where: { userId: req.user!.sub },
        include: {
          items: {
            include: {
              product: { include: { inventory: true } },
            },
          },
        },
      });

      if (!cart || cart.items.length === 0) {
        throw BadRequestError('Your shopping cart is empty');
      }

      if (req.body.fulfillmentType === FulfillmentType.DELIVERY && !req.body.deliveryAddress) {
        throw BadRequestError('Delivery address is required for delivery orders');
      }

      // Group cart items by seller businessId
      const grouped = new Map<string, typeof cart.items>();
      for (const item of cart.items) {
        const available = item.product.inventory?.quantityAvailable ?? 0;
        if (available < item.quantity) {
          throw BadRequestError(`Insufficient stock for ${item.product.name} (${available} left)`);
        }
        const bizId = item.product.businessId;
        const arr = grouped.get(bizId) || [];
        arr.push(item);
        grouped.set(bizId, arr);
      }

      const createdOrders = await prisma.$transaction(async (tx) => {
        const orders = [];

        for (const [businessId, items] of grouped.entries()) {
          const currency = items[0].product.currency;
          let subtotal = 0;

          const orderItemsData = items.map((item) => {
            const unitPrice = Number(item.product.price);
            const totalPrice = unitPrice * item.quantity;
            subtotal += totalPrice;
            return {
              productId: item.productId,
              quantity: item.quantity,
              unitPrice,
              totalPrice,
            };
          });

          // Decrement inventory atomically
          for (const item of items) {
            await tx.inventory.update({
              where: { productId: item.productId },
              data: { quantityAvailable: { decrement: item.quantity } },
            });
          }

          const orderNumber = `JCO-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

          const order = await tx.order.create({
            data: {
              orderNumber,
              userId: req.user!.sub,
              businessId,
              status: OrderStatus.PENDING,
              fulfillmentType: req.body.fulfillmentType,
              subtotal,
              deliveryFee: 0,
              totalAmount: subtotal,
              currency,
              deliveryAddress: req.body.deliveryAddress,
              notes: req.body.notes,
              items: { create: orderItemsData },
            },
            include: {
              items: { include: { product: { select: { name: true, slug: true } } } },
              business: { select: { id: true, name: true } },
            },
          });

          orders.push(order);
        }

        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        return orders;
      });

      await logAuditEvent({
        actorUserId: req.user!.sub,
        action: 'MARKETPLACE_CHECKOUT_COMPLETED',
        entityType: 'Order',
        entityId: createdOrders[0]?.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { orderCount: createdOrders.length },
      });

      res.status(201).json({ success: true, data: createdOrders });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/marketplace/orders/mine
 */
marketplaceRouter.get(
  '/orders/mine',
  authenticate,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const orders = await prisma.order.findMany({
        where: { userId: req.user!.sub },
        orderBy: { createdAt: 'desc' },
        include: {
          business: { select: { id: true, name: true, slug: true } },
          items: { include: { product: { select: { name: true, slug: true } } } },
        },
      });
      res.json({ success: true, data: orders });
    } catch (error) {
      next(error);
    }
  }
);
