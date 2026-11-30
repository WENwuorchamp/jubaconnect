import { Router, Response, NextFunction } from 'express';
import { authenticate, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { authRateLimiter } from '../../middleware/rateLimit';
import {
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from './auth.schema';
import {
  confirmPasswordReset,
  getCurrentUser,
  loginUser,
  logoutSession,
  refreshSession,
  registerUser,
  requestPasswordReset,
  updateCurrentUserProfile,
  verifyEmailToken,
} from './auth.service';

export const authRouter = Router();

authRouter.post(
  '/register',
  authRateLimiter,
  validate(registerSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const result = await registerUser(req.body, {
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
      res.status(201).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
);

authRouter.post(
  '/login',
  authRateLimiter,
  validate(loginSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const result = await loginUser(req.body, {
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
);

authRouter.post(
  '/refresh',
  validate(refreshSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const result = await refreshSession(req.body.refreshToken, {
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
);

authRouter.post(
  '/logout',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      await logoutSession(req.body?.refreshToken, req.user?.sub);
      res.json({ success: true, data: { message: 'Signed out successfully.' } });
    } catch (error) {
      next(error);
    }
  }
);

authRouter.get(
  '/me',
  authenticate,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const user = await getCurrentUser(req.user!.sub);
      res.json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  }
);

authRouter.patch(
  '/profile',
  authenticate,
  validate(updateProfileSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const updated = await updateCurrentUserProfile(req.user!.sub, req.body);
      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
);

authRouter.post(
  '/forgot-password',
  authRateLimiter,
  validate(forgotPasswordSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const result = await requestPasswordReset(req.body.email, {
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
);

authRouter.post(
  '/reset-password',
  authRateLimiter,
  validate(resetPasswordSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const result = await confirmPasswordReset(req.body.token, req.body.newPassword, {
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
);

authRouter.post(
  '/verify-email',
  validate(verifyEmailSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const result = await verifyEmailToken(req.body.token);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
);
