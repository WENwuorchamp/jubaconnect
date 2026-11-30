import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';

const app = createApp();
let adminToken = '';

describe('Phase 5: AI RAG Assistant, Admin Analytics & Upload Security', () => {
  beforeAll(async () => {
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@demo.jubaconnect.local',
      password: 'JubaConnect123!',
    });
    adminToken = adminLogin.body.data.accessToken;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('POST /api/v1/ai/chat returns database-grounded results without fabricating data', async () => {
    const res = await request(app).post('/api/v1/ai/chat').send({
      message: 'Where can I find an airport taxi in Juba?',
      language: 'en',
    });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.groundedInDatabase).toBe(true);
    expect(typeof res.body.data.reply).toBe('string');
  });

  it('GET /api/v1/admin/analytics returns category, neighbourhood, and data-readiness metrics', async () => {
    const res = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.topCategories.length).toBeGreaterThan(0);
    expect(typeof res.body.data.dataReadiness.realBusinesses).toBe('number');
  });

  it('POST /api/v1/uploads blocks unauthenticated file uploads with 401', async () => {
    const res = await request(app).post('/api/v1/uploads');
    expect(res.status).toBe(401);
  });
});
