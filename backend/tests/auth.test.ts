import request from 'supertest';
import { describe, it, expect, afterAll } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import { authenticateWithGoogle } from '../src/modules/auth/auth.service';

const app = createApp();
const uniqueEmail = `test.resident.${Date.now()}@demo.jubaconnect.local`;
const uniqueGmail = `test.gmail.${Date.now()}@gmail.com`;
let createdUserId: string | null = null;
let createdGmailUserId: string | null = null;
let accessToken = '';
let refreshToken = '';

describe('JubaConnect Authentication & RBAC API', () => {
  afterAll(async () => {
    if (createdUserId) {
      await prisma.user.delete({ where: { id: createdUserId } }).catch(() => {});
    }
    if (createdGmailUserId) {
      await prisma.user.delete({ where: { id: createdGmailUserId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it('GET /api/v1/health confirms PostgreSQL connectivity', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
  });

  it('POST /api/v1/auth/register creates a Resident account and issues JWT tokens', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: uniqueEmail,
      password: 'Password123!',
      firstName: 'Test',
      lastName: 'Resident',
      role: 'RESIDENT',
      preferredLanguage: 'en',
      neighbourhoodName: 'Munuki',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(uniqueEmail);
    expect(res.body.data.user.primaryRole).toBe('RESIDENT');
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeTruthy();

    createdUserId = res.body.data.user.id;
    accessToken = res.body.data.accessToken;
    refreshToken = res.body.data.refreshToken;
  });

  it('POST /api/v1/auth/register rejects self-registration as ADMIN', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: `bad.admin.${Date.now()}@demo.jubaconnect.local`,
      password: 'Password123!',
      firstName: 'Bad',
      lastName: 'Actor',
      role: 'ADMIN',
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/v1/auth/me returns the authenticated user profile', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(uniqueEmail);
  });

  it('GET /api/v1/admin/overview blocks non-ADMIN users with 403 Forbidden', async () => {
    const res = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/v1/auth/refresh rotates refresh tokens cleanly', async () => {
    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken });

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).not.toBe(refreshToken);
  });

  it('GET /api/v1/auth/google/status reports Google OAuth status and callback URI', async () => {
    const res = await request(app).get('/api/v1/auth/google/status');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.data.enabled).toBe('boolean');
    expect(res.body.data.redirectUri).toContain('/api/v1/auth/google/callback');
  });

  it('GET /api/v1/auth/google redirects to Google OAuth 2.0 consent screen when configured', async () => {
    const res = await request(app).get('/api/v1/auth/google?role=BUSINESS_OWNER');
    expect(res.status).toBe(302);
    const location = res.headers.location as string;
    if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
      expect(location).toContain('https://accounts.google.com/o/oauth2/v2/auth');
      expect(location).toContain('scope=openid+email+profile');
      expect(location).toContain('prompt=select_account');
      expect(location).toContain('state=');
    } else {
      expect(location).toContain('/auth/login?error=');
    }
  });

  it('GET /api/v1/auth/google/callback handles cancelled OAuth and authenticateWithGoogle provisions verified Gmail accounts', async () => {
    const cancelRes = await request(app).get('/api/v1/auth/google/callback?error=access_denied');
    expect(cancelRes.status).toBe(302);
    expect(cancelRes.headers.location).toContain('/auth/login?error=');

    const firstSignIn = await authenticateWithGoogle(
      {
        email: uniqueGmail,
        firstName: 'Achol',
        lastName: 'Deng',
        avatarUrl: 'https://lh3.googleusercontent.com/demo-avatar',
      },
      'VISITOR',
      { ipAddress: '127.0.0.1', userAgent: 'vitest' }
    );
    expect(firstSignIn.user.email).toBe(uniqueGmail);
    expect(firstSignIn.user.emailVerified).toBe(true);
    expect(firstSignIn.user.primaryRole).toBe('VISITOR');
    expect(firstSignIn.accessToken).toBeTruthy();
    createdGmailUserId = firstSignIn.user.id;

    // Returning sign-in reuses the exact same account without duplicating
    const secondSignIn = await authenticateWithGoogle(
      {
        email: uniqueGmail,
        firstName: 'Achol',
        lastName: 'Deng',
      },
      'RESIDENT',
      { ipAddress: '127.0.0.1', userAgent: 'vitest' }
    );
    expect(secondSignIn.user.id).toBe(firstSignIn.user.id);
    expect(secondSignIn.user.primaryRole).toBe('VISITOR');
  });
});
