import { NextFunction, Request, Response } from 'express';
import { RoleType } from '@prisma/client';
import { AccessTokenPayload, verifyAccessToken } from '../utils/jwt';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';

export interface AuthenticatedRequest extends Request {
  user?: AccessTokenPayload;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  if (req.cookies && typeof req.cookies.jc_access_token === 'string') {
    return req.cookies.jc_access_token;
  }
  return null;
}

export function authenticate(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return next(UnauthorizedError('Missing authentication token'));
    }
    const payload = verifyAccessToken(token);
    req.user = payload;
    return next();
  } catch {
    return next(UnauthorizedError('Invalid or expired authentication token'));
  }
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  try {
    const token = extractBearerToken(req);
    if (token) {
      req.user = verifyAccessToken(token);
    }
  } catch {
    // Ignore invalid optional tokens on public routes
  }
  return next();
}

export function authorize(...allowedRoles: RoleType[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(UnauthorizedError());
    }
    const userRoles = new Set<RoleType>([req.user.primaryRole, ...(req.user.roles || [])]);
    const hasAccess = allowedRoles.some((role) => userRoles.has(role));
    if (!hasAccess) {
      return next(
        ForbiddenError(`Requires one of the following roles: ${allowedRoles.join(', ')}`)
      );
    }
    return next();
  };
}
