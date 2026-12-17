import { Router, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { authenticate, AuthenticatedRequest } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { authRateLimiter } from '../../middleware/rateLimit';
import {
  forgotPasswordSchema,
  loginSchema,
  publicRegisterRoles,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from './auth.schema';
import {
  authenticateWithGoogle,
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

/**
 * GET /api/v1/auth/google/status
 * Reports whether Google OAuth 2.0 credentials are configured on the server
 * and returns the exact callback URI expected by Google Cloud Console.
 */
authRouter.get('/google/status', (_req, res) => {
  const redirectUri = `${env.BACKEND_PUBLIC_URL}/api/v1/auth/google/callback`;
  res.json({
    success: true,
    data: {
      enabled: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
      redirectUri,
      origin: env.FRONTEND_URL,
    },
  });
});

/**
 * GET /api/v1/auth/google
 * Starts the Google OAuth 2.0 login/registration flow.
 * Supports optional ?role=RESIDENT|VISITOR|BUSINESS_OWNER|SERVICE_PROVIDER and ?intent=admin|standard.
 */
authRouter.get('/google', (req, res) => {
  const intent = req.query.intent === 'admin' ? 'admin' : 'standard';
  const fallbackLoginPath = intent === 'admin' ? '/admin/login' : '/auth/login';

  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return res.redirect(
      `${env.FRONTEND_URL}${fallbackLoginPath}?error=${encodeURIComponent(
        'Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to backend/.env.'
      )}`
    );
  }

  const requestedRole = typeof req.query.role === 'string' ? req.query.role : 'RESIDENT';
  const safeRole = (publicRegisterRoles as readonly string[]).includes(requestedRole)
    ? requestedRole
    : 'RESIDENT';

  const stateToken = jwt.sign({ role: safeRole, intent }, env.JWT_ACCESS_SECRET, {
    expiresIn: '10m',
  });
  const redirectUri = `${env.BACKEND_PUBLIC_URL}/api/v1/auth/google/callback`;

  const googleAuthUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  googleAuthUrl.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
  googleAuthUrl.searchParams.set('redirect_uri', redirectUri);
  googleAuthUrl.searchParams.set('response_type', 'code');
  googleAuthUrl.searchParams.set('scope', 'openid email profile');
  googleAuthUrl.searchParams.set('state', stateToken);
  googleAuthUrl.searchParams.set('prompt', 'select_account');

  return res.redirect(googleAuthUrl.toString());
});

/**
 * GET /api/v1/auth/google/callback
 * Exchanges Google authorization code for verified userinfo and issues JubaConnect JWTs.
 */
authRouter.get('/google/callback', async (req: AuthenticatedRequest, res: Response) => {
  let loginPath = '/auth/login';
  const redirectError = (msg: string) =>
    res.redirect(`${env.FRONTEND_URL}${loginPath}?error=${encodeURIComponent(msg)}`);

  try {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      return redirectError('Google Sign-In is not configured on the server.');
    }

    const oauthError = typeof req.query.error === 'string' ? req.query.error : '';
    const oauthErrorDesc =
      typeof req.query.error_description === 'string' ? req.query.error_description : '';
    if (oauthError) {
      if (oauthError === 'access_denied') {
        return redirectError(
          'Google sign-in was cancelled or this Gmail account is not authorized as a Test User in Google Cloud Console.'
        );
      }
      return redirectError(
        `Google sign-in returned an error (${oauthError}${oauthErrorDesc ? `: ${oauthErrorDesc}` : ''}).`
      );
    }

    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    if (!code || !state) {
      return redirectError('Google sign-in was cancelled or incomplete.');
    }

    const decodedState = jwt.verify(state, env.JWT_ACCESS_SECRET) as {
      role?: 'RESIDENT' | 'VISITOR' | 'BUSINESS_OWNER' | 'SERVICE_PROVIDER';
      intent?: 'admin' | 'standard';
    };
    const safeRole = decodedState.role || 'RESIDENT';
    const intent = decodedState.intent === 'admin' ? 'admin' : 'standard';
    if (intent === 'admin') {
      loginPath = '/admin/login';
    }

    const redirectUri = `${env.BACKEND_PUBLIC_URL}/api/v1/auth/google/callback`;

    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenResponse.ok) {
      const errBody = (await tokenResponse.json().catch(() => ({}))) as {
        error?: string;
        error_description?: string;
      };
      console.error('[GoogleOAuthTokenError]', tokenResponse.status, errBody);
      if (errBody.error === 'redirect_uri_mismatch') {
        return redirectError(
          `Google OAuth redirect URI mismatch. Add ${redirectUri} under Authorized redirect URIs in Google Cloud Console.`
        );
      }
      return redirectError(
        `Could not verify authorization code with Google${errBody.error ? ` (${errBody.error})` : ''}.`
      );
    }

    const tokenJson = (await tokenResponse.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return redirectError('Missing Google access token.');
    }

    const profileResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });

    if (!profileResponse.ok) {
      return redirectError('Could not fetch Google profile details.');
    }

    const googleProfile = (await profileResponse.json()) as {
      email?: string;
      email_verified?: boolean;
      given_name?: string;
      family_name?: string;
      name?: string;
      picture?: string;
    };

    if (!googleProfile.email || googleProfile.email_verified === false) {
      return redirectError('Your Google account must have a verified email address.');
    }

    const fallbackNameParts = (googleProfile.name || '').trim().split(/\s+/);
    const firstName = googleProfile.given_name || fallbackNameParts[0] || 'JubaConnect';
    const lastName =
      googleProfile.family_name || fallbackNameParts.slice(1).join(' ') || 'User';

    const result = await authenticateWithGoogle(
      {
        email: googleProfile.email,
        firstName,
        lastName,
        avatarUrl: googleProfile.picture,
      },
      safeRole,
      { ipAddress: req.ip, userAgent: req.get('user-agent') }
    );

    if (
      intent === 'admin' &&
      result.user.primaryRole !== 'ADMIN' &&
      !result.user.roles.includes('ADMIN')
    ) {
      await logoutSession(result.refreshToken, result.user.id).catch(() => {});
      return redirectError(
        'Access denied: This Gmail account does not have Administrator privileges. Promote it with "npm run admin:setup".'
      );
    }

    // Pass tokens via URL hash fragment (never sent to server logs or Referer headers)
    const hash = new URLSearchParams({
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      intent,
    }).toString();

    return res.redirect(`${env.FRONTEND_URL}/auth/google/callback#${hash}`);
  } catch (error) {
    console.error('[GoogleOAuthError]', error);
    const msg =
      error instanceof Error && error.message
        ? error.message
        : 'Google authentication failed. Please try again.';
    return redirectError(msg);
  }
});
