import bcrypt from 'bcryptjs';
import { RoleType, TokenType } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../../utils/errors';
import {
  generateRandomToken,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt';
import { logAuditEvent } from '../../utils/audit';
import { sendEmail } from '../../utils/mailer';

interface RequestContext {
  ipAddress?: string;
  userAgent?: string;
}

const SALT_ROUNDS = 12;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function sanitizeUser(user: {
  id: string;
  email: string;
  phone: string | null;
  primaryRole: RoleType;
  status: string;
  emailVerified: boolean;
  preferredLanguage: string;
  createdAt: Date;
  roles: { role: RoleType }[];
  profile: {
    firstName: string;
    lastName: string;
    displayName: string | null;
    avatarUrl: string | null;
    neighbourhoodName: string | null;
    nationality: string | null;
    isVisitor: boolean;
    emergencyContactName: string | null;
    emergencyContactPhone: string | null;
  } | null;
}) {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    primaryRole: user.primaryRole,
    roles: user.roles.map((r) => r.role),
    status: user.status,
    emailVerified: user.emailVerified,
    preferredLanguage: user.preferredLanguage,
    createdAt: user.createdAt,
    profile: user.profile,
  };
}

async function issueTokenPair(
  userId: string,
  email: string,
  primaryRole: RoleType,
  roles: RoleType[],
  ctx: RequestContext
) {
  const rawRefreshId = generateRandomToken(24);
  const refreshToken = signRefreshToken({ sub: userId, tokenId: rawRefreshId });
  const accessToken = signAccessToken({ sub: userId, email, primaryRole, roles });

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: hashToken(refreshToken),
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  });

  return { accessToken, refreshToken };
}

export async function registerUser(
  input: {
    email: string;
    phone?: string;
    password: string;
    firstName: string;
    lastName: string;
    role: 'RESIDENT' | 'VISITOR' | 'BUSINESS_OWNER' | 'SERVICE_PROVIDER';
    preferredLanguage: string;
    neighbourhoodName?: string;
    nationality?: string;
    businessName?: string;
    profession?: string;
  },
  ctx: RequestContext
) {
  const existingEmail = await prisma.user.findUnique({ where: { email: input.email } });
  if (existingEmail) {
    throw ConflictError('An account with this email address already exists.');
  }

  const normalizedPhone = input.phone && input.phone.trim() !== '' ? input.phone.trim() : null;
  if (normalizedPhone) {
    const existingPhone = await prisma.user.findUnique({ where: { phone: normalizedPhone } });
    if (existingPhone) {
      throw ConflictError('An account with this phone number already exists.');
    }
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
  const roleEnum = input.role as RoleType;

  const user = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        email: input.email,
        phone: normalizedPhone,
        passwordHash,
        primaryRole: roleEnum,
        preferredLanguage: input.preferredLanguage,
        roles: {
          create: [{ role: roleEnum }],
        },
        profile: {
          create: {
            firstName: input.firstName,
            lastName: input.lastName,
            displayName: `${input.firstName} ${input.lastName}`,
            neighbourhoodName: input.neighbourhoodName,
            nationality: input.nationality,
            isVisitor: roleEnum === 'VISITOR',
          },
        },
      },
      include: {
        roles: true,
        profile: true,
      },
    });

    if (roleEnum === 'SERVICE_PROVIDER') {
      await tx.serviceProvider.create({
        data: {
          userId: createdUser.id,
          profession: input.profession || 'General Technician',
          bio: `${input.firstName} ${input.lastName} – Registered independent provider on JubaConnect.`,
          serviceAreas: input.neighbourhoodName ? [input.neighbourhoodName] : ['Juba'],
        },
      });
    }

    if (roleEnum === 'BUSINESS_OWNER' && input.businessName) {
      const jubaCity = await tx.city.findUnique({ where: { slug: 'juba' } });
      if (jubaCity) {
        const slugBase = input.businessName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        await tx.business.create({
          data: {
            ownerId: createdUser.id,
            cityId: jubaCity.id,
            name: input.businessName,
            slug: `${slugBase}-${createdUser.id.slice(0, 6)}`,
            description: `${input.businessName} – Pending verification on JubaConnect.`,
            verificationStatus: 'PENDING',
          },
        });
      }
    }

    return createdUser;
  });

  // Create email verification token (manual/console fallback when SMTP is unconfigured)
  const rawVerificationToken = generateRandomToken(24);
  await prisma.verificationToken.create({
    data: {
      userId: user.id,
      type: TokenType.EMAIL_VERIFICATION,
      tokenHash: hashToken(rawVerificationToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  await sendEmail({
    to: user.email,
    subject: 'Verify your JubaConnect account',
    text: `Welcome to JubaConnect, ${input.firstName}!\n\nYour email verification token is:\n${rawVerificationToken}\n\nThis token expires in 24 hours.`,
  });

  const tokens = await issueTokenPair(
    user.id,
    user.email,
    user.primaryRole,
    user.roles.map((r) => r.role),
    ctx
  );

  await logAuditEvent({
    actorUserId: user.id,
    action: 'AUTH_REGISTER',
    entityType: 'User',
    entityId: user.id,
    ipAddress: ctx.ipAddress,
    userAgent: ctx.userAgent,
    metadata: { primaryRole: user.primaryRole },
  });

  return {
    user: sanitizeUser(user),
    ...tokens,
    ...(env.NODE_ENV !== 'production' ? { devEmailVerificationToken: rawVerificationToken } : {}),
  };
}

export async function loginUser(
  input: { email: string; password: string },
  ctx: RequestContext
) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: { roles: true, profile: true },
  });

  if (!user) {
    throw UnauthorizedError('Invalid email or password.');
  }

  if (user.status === 'SUSPENDED' || user.status === 'DEACTIVATED') {
    throw UnauthorizedError('This account is suspended or deactivated. Contact support.');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw UnauthorizedError('Invalid email or password.');
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const tokens = await issueTokenPair(
    user.id,
    user.email,
    user.primaryRole,
    user.roles.map((r) => r.role),
    ctx
  );

  await logAuditEvent({
    actorUserId: user.id,
    action: 'AUTH_LOGIN',
    entityType: 'User',
    entityId: user.id,
    ipAddress: ctx.ipAddress,
    userAgent: ctx.userAgent,
  });

  return {
    user: sanitizeUser(user),
    ...tokens,
  };
}

export async function refreshSession(refreshToken: string, ctx: RequestContext) {
  let decoded: { sub: string; tokenId: string };
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw UnauthorizedError('Invalid or expired refresh token.');
  }

  const tokenHash = hashToken(refreshToken);
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });

  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    throw UnauthorizedError('Refresh session is no longer valid.');
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    include: { roles: true, profile: true },
  });

  if (!user || user.status === 'SUSPENDED' || user.status === 'DEACTIVATED') {
    throw UnauthorizedError('User account is not active.');
  }

  // Rotate refresh token
  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });

  const tokens = await issueTokenPair(
    user.id,
    user.email,
    user.primaryRole,
    user.roles.map((r) => r.role),
    ctx
  );

  return {
    user: sanitizeUser(user),
    ...tokens,
  };
}

export async function logoutSession(refreshToken?: string, userId?: string) {
  if (refreshToken) {
    const tokenHash = hashToken(refreshToken);
    await prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  } else if (userId) {
    await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roles: true,
      profile: true,
      ownedBusinesses: {
        select: { id: true, name: true, slug: true, verificationStatus: true, isActive: true },
      },
      serviceProvider: {
        select: { id: true, profession: true, verificationStatus: true, isAvailableNow: true },
      },
      _count: {
        select: {
          bookings: true,
          favorites: true,
          cityReports: true,
          notifications: { where: { isRead: false } },
        },
      },
    },
  });

  if (!user) {
    throw NotFoundError('User not found');
  }

  return {
    ...sanitizeUser(user),
    ownedBusinesses: user.ownedBusinesses,
    serviceProvider: user.serviceProvider,
    counts: user._count,
  };
}

export async function updateCurrentUserProfile(
  userId: string,
  input: {
    firstName?: string;
    lastName?: string;
    displayName?: string;
    bio?: string;
    preferredLanguage?: string;
    neighbourhoodName?: string;
    address?: string;
    nationality?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
  }
) {
  const { preferredLanguage, ...profileFields } = input;

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(preferredLanguage ? { preferredLanguage } : {}),
      profile: {
        update: profileFields,
      },
    },
    include: { roles: true, profile: true },
  });

  return sanitizeUser(updated);
}

export async function requestPasswordReset(email: string, ctx: RequestContext) {
  const user = await prisma.user.findUnique({ where: { email } });
  // Always return generic success message to prevent email enumeration
  if (!user) {
    return { message: 'If an account matches this email, password reset instructions have been issued.' };
  }

  const rawToken = generateRandomToken(24);
  await prisma.verificationToken.create({
    data: {
      userId: user.id,
      type: TokenType.PASSWORD_RESET,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
    },
  });

  await logAuditEvent({
    actorUserId: user.id,
    action: 'AUTH_PASSWORD_RESET_REQUESTED',
    entityType: 'User',
    entityId: user.id,
    ipAddress: ctx.ipAddress,
    userAgent: ctx.userAgent,
  });

  await sendEmail({
    to: email,
    subject: 'JubaConnect Password Reset Code',
    text: `You requested a password reset on JubaConnect.\n\nUse this reset token within 1 hour:\n${rawToken}\n\nOpen ${env.FRONTEND_URL}/auth/forgot-password to complete your reset.`,
  });

  return {
    message: 'If an account matches this email, password reset instructions have been issued.',
    ...(env.NODE_ENV !== 'production' ? { devResetToken: rawToken } : {}),
  };
}

export async function confirmPasswordReset(token: string, newPassword: string, ctx: RequestContext) {
  const tokenHash = hashToken(token);
  const record = await prisma.verificationToken.findUnique({ where: { tokenHash } });

  if (!record || record.type !== TokenType.PASSWORD_RESET || record.usedAt || record.expiresAt < new Date()) {
    throw BadRequestError('Invalid or expired password reset token.');
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    }),
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.refreshToken.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await logAuditEvent({
    actorUserId: record.userId,
    action: 'AUTH_PASSWORD_RESET_COMPLETED',
    entityType: 'User',
    entityId: record.userId,
    ipAddress: ctx.ipAddress,
    userAgent: ctx.userAgent,
  });

  return { message: 'Password updated successfully. Please sign in with your new password.' };
}

export async function verifyEmailToken(token: string) {
  const tokenHash = hashToken(token);
  const record = await prisma.verificationToken.findUnique({ where: { tokenHash } });

  if (!record || record.type !== TokenType.EMAIL_VERIFICATION || record.usedAt || record.expiresAt < new Date()) {
    throw BadRequestError('Invalid or expired email verification token.');
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerified: true, emailVerifiedAt: new Date() },
    }),
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
  ]);

  return { message: 'Email verified successfully.' };
}

export async function authenticateWithGoogle(
  googleUser: {
    email: string;
    firstName: string;
    lastName: string;
    avatarUrl?: string;
  },
  requestedRole: 'RESIDENT' | 'VISITOR' | 'BUSINESS_OWNER' | 'SERVICE_PROVIDER',
  ctx: RequestContext
) {
  const normalizedEmail = googleUser.email.trim().toLowerCase();
  let user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: { roles: true, profile: true },
  });

  if (user && (user.status === 'SUSPENDED' || user.status === 'DEACTIVATED')) {
    throw UnauthorizedError('This account is suspended or deactivated.');
  }

  if (!user) {
    const roleEnum = requestedRole as RoleType;
    const randomPasswordHash = await bcrypt.hash(generateRandomToken(24), SALT_ROUNDS);

    user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash: randomPasswordHash,
        primaryRole: roleEnum,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        lastLoginAt: new Date(),
        roles: { create: [{ role: roleEnum }] },
        profile: {
          create: {
            firstName: googleUser.firstName || 'JubaConnect',
            lastName: googleUser.lastName || 'User',
            displayName: `${googleUser.firstName || 'JubaConnect'} ${googleUser.lastName || 'User'}`.trim(),
            avatarUrl: googleUser.avatarUrl,
            isVisitor: roleEnum === 'VISITOR',
          },
        },
      },
      include: { roles: true, profile: true },
    });

    if (roleEnum === 'SERVICE_PROVIDER') {
      await prisma.serviceProvider.create({
        data: {
          userId: user.id,
          profession: 'General Technician',
          bio: `${googleUser.firstName} – Independent service provider on JubaConnect.`,
          serviceAreas: ['Juba'],
        },
      });
    }
  } else {
    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerifiedAt: user.emailVerifiedAt || new Date(),
        lastLoginAt: new Date(),
        ...(googleUser.avatarUrl && !user.profile?.avatarUrl && user.profile
          ? {
              profile: {
                update: { avatarUrl: googleUser.avatarUrl },
              },
            }
          : {}),
      },
      include: { roles: true, profile: true },
    });
  }

  const tokens = await issueTokenPair(
    user.id,
    user.email,
    user.primaryRole,
    user.roles.map((r) => r.role),
    ctx
  );

  await logAuditEvent({
    actorUserId: user.id,
    action: 'AUTH_GOOGLE_LOGIN',
    entityType: 'User',
    entityId: user.id,
    ipAddress: ctx.ipAddress,
    userAgent: ctx.userAgent,
  });

  return {
    user: sanitizeUser(user),
    ...tokens,
  };
}
