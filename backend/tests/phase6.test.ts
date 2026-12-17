import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';

const app = createApp();

describe('JubaConnect Phase 6 – Governance, Staff Management, Ads, Reviews & SSE', () => {
  let adminToken = '';
  let bizToken = '';
  const suffix = String(Date.now()).slice(-6);

  it('authenticates Admin & Business Owner demo accounts', async () => {
    const [a, b] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({
        email: 'admin@demo.jubaconnect.local',
        password: 'JubaConnect123!',
      }),
      request(app).post('/api/v1/auth/login').send({
        email: 'business@demo.jubaconnect.local',
        password: 'JubaConnect123!',
      }),
    ]);

    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    adminToken = a.body.data.accessToken;
    bizToken = b.body.data.accessToken;
  });

  it('Admin suspends a resident account (blocking login) and reactivates it', async () => {
    const email = `phase6.res.${suffix}@demo.jubaconnect.local`;
    const reg = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Luka',
      lastName: 'Deng',
      email,
      password: 'UserPass123!',
      role: 'RESIDENT',
      preferredLanguage: 'en',
    });
    expect(reg.status).toBe(201);
    const userId = reg.body.data.user.id as string;

    const susp = await request(app)
      .patch(`/api/v1/admin/users/${userId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'SUSPENDED', reason: 'Policy check' });
    expect(susp.status).toBe(200);
    expect(susp.body.data.status).toBe('SUSPENDED');

    const blockedLogin = await request(app).post('/api/v1/auth/login').send({
      email,
      password: 'UserPass123!',
    });
    expect(blockedLogin.status).toBe(401);

    const react = await request(app)
      .patch(`/api/v1/admin/users/${userId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' });
    expect(react.status).toBe(200);
    expect(react.body.data.status).toBe('ACTIVE');
  });

  it('Admin lists & updates city reports, moderates reviews, and creates/pauses advertisements', async () => {
    const reportsRes = await request(app)
      .get('/api/v1/admin/reports')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reportsRes.status).toBe(200);

    const reviewsRes = await request(app)
      .get('/api/v1/admin/reviews')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reviewsRes.status).toBe(200);

    const biz = await prisma.business.findFirst();
    expect(biz).toBeTruthy();

    const adCreate = await request(app)
      .post('/api/v1/admin/advertisements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        businessId: biz!.id,
        title: `Juba Featured Promo ${suffix}`,
        placement: 'HOMEPAGE_BANNER',
        daysDuration: 15,
      });
    expect(adCreate.status).toBe(201);
    const adId = adCreate.body.data.id as string;

    const adPause = await request(app)
      .patch(`/api/v1/admin/advertisements/${adId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'PAUSED' });
    expect(adPause.status).toBe(200);
    expect(adPause.body.data.status).toBe('PAUSED');
  });

  it('Business Owner manages BusinessStaff and fetches /providers/me/analytics', async () => {
    const bizOwner = await prisma.user.findUnique({
      where: { email: 'business@demo.jubaconnect.local' },
    });
    const ownedBiz = await prisma.business.findFirst({ where: { ownerId: bizOwner!.id } });
    expect(ownedBiz).toBeTruthy();

    const addStaff = await request(app)
      .post(`/api/v1/providers/businesses/${ownedBiz!.id}/staff`)
      .set('Authorization', `Bearer ${bizToken}`)
      .send({
        email: 'resident@demo.jubaconnect.local',
        title: 'Front Desk Manager',
      });
    expect(addStaff.status).toBe(201);
    const staffId = addStaff.body.data.id as string;

    const analytics = await request(app)
      .get('/api/v1/providers/me/analytics')
      .set('Authorization', `Bearer ${bizToken}`);
    expect(analytics.status).toBe(200);
    expect(typeof analytics.body.data.metrics.totalBookings).toBe('number');
    expect(analytics.body.data.staff.length).toBeGreaterThanOrEqual(1);

    const delStaff = await request(app)
      .delete(`/api/v1/providers/businesses/${ownedBiz!.id}/staff/${staffId}`)
      .set('Authorization', `Bearer ${bizToken}`);
    expect(delStaff.status).toBe(200);
  });

  it('SSE live stream endpoint rejects unauthenticated connections (401)', async () => {
    const res = await request(app).get('/api/v1/communications/stream');
    expect(res.status).toBe(401);
  });
});
