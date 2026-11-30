import { Router, Response, NextFunction } from 'express';
import { prisma } from '../../config/prisma';
import { authenticate, AuthenticatedRequest } from '../../middleware/auth';
import { NotFoundError } from '../../utils/errors';

export const favoritesRouter = Router();

favoritesRouter.use(authenticate);

favoritesRouter.get('/', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const favorites = await prisma.savedFavorite.findMany({
      where: { userId: req.user!.sub },
      orderBy: { createdAt: 'desc' },
      include: {
        service: {
          include: {
            category: { select: { name: true, slug: true } },
            location: { include: { neighbourhood: { select: { name: true } } } },
          },
        },
      },
    });
    res.json({ success: true, data: favorites });
  } catch (error) {
    next(error);
  }
});

favoritesRouter.post('/:serviceId', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const serviceId = String(req.params.serviceId);
    const service = await prisma.service.findUnique({ where: { id: serviceId } });
    if (!service) {
      throw NotFoundError('Service not found');
    }

    const saved = await prisma.savedFavorite.upsert({
      where: {
        userId_serviceId: { userId: req.user!.sub, serviceId: service.id },
      },
      update: { notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined },
      create: {
        userId: req.user!.sub,
        serviceId: service.id,
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
      },
    });

    res.status(201).json({ success: true, data: saved });
  } catch (error) {
    next(error);
  }
});

favoritesRouter.delete('/:serviceId', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    await prisma.savedFavorite.deleteMany({
      where: { userId: req.user!.sub, serviceId: String(req.params.serviceId) },
    });
    res.json({ success: true, data: { removed: true } });
  } catch (error) {
    next(error);
  }
});
