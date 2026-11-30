import request from 'supertest';
import { describe, it, expect, afterAll } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';

const app = createApp();
const uniqueEmail = `test.resident.${Date.now()}@demo.jubaconnect.local`;
let createdUserId: string | null = null;
let accessToken = '';
let refreshToken = '';

describe('JubaConnect Authentication & RBAC API', () => {
  afterAll(async () => {
    if (createdUserId) {
      await prisma.user.delete({ where: { id: createdUserId } }).catch(() => {});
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
});
