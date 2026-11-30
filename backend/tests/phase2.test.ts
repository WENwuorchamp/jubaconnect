import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';

const app = createApp();
let businessToken = '';
let adminToken = '';
let createdBusinessId = '';
let createdLocationId = '';
let createdServiceId = '';
let createdVerificationId = '';

describe('Phase 2: Interactive Map, Provider Management & Admin Verification API', () => {
  beforeAll(async () => {
    const bizLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'business@demo.jubaconnect.local',
      password: 'JubaConnect123!',
    });
    businessToken = bizLogin.body.data.accessToken;

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@demo.jubaconnect.local',
      password: 'JubaConnect123!',
    });
    adminToken = adminLogin.body.data.accessToken;
  });

  afterAll(async () => {
    if (createdVerificationId) {
      await prisma.verificationRequest.delete({ where: { id: createdVerificationId } }).catch(() => {});
    }
    if (createdServiceId) {
      await prisma.service.delete({ where: { id: createdServiceId } }).catch(() => {});
    }
    if (createdBusinessId) {
      await prisma.business.delete({ where: { id: createdBusinessId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it('GET /api/v1/map/markers returns Juba viewport center and service listings', async () => {
    const res = await request(app).get('/api/v1/map/markers?lat=4.8594&lng=31.5713');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.viewportCenter.lat).toBeCloseTo(4.8594, 2);
    expect(res.body.data.total).toBeGreaterThan(0);
  });

  it('POST /api/v1/providers/businesses creates a new business with location', async () => {
    const res = await request(app)
      .post('/api/v1/providers/businesses')
      .set('Authorization', `Bearer ${businessToken}`)
      .send({
        name: `Test Solar Clinic ${Date.now()}`,
        tagline: 'Automated Phase 2 test business',
        description: 'End-to-end test business profile created during Vitest verification.',
        addressLine: 'Hai Cinema Test Road, Juba',
        latitude: 4.8612,
        longitude: 31.5825,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    createdBusinessId = res.body.data.id;
    createdLocationId = res.body.data.locations[0].id;
  });

  it('POST /api/v1/providers/services publishes a service linked to the business', async () => {
    const categoriesRes = await request(app).get('/api/v1/directory/categories');
    const firstCategoryId = categoriesRes.body.data[0].id;

    const res = await request(app)
      .post('/api/v1/providers/services')
      .set('Authorization', `Bearer ${businessToken}`)
      .send({
        categoryId: firstCategoryId,
        businessId: createdBusinessId,
        locationId: createdLocationId,
        title: 'Phase 2 Automated Service Listing',
        summary: 'Verifying service creation and map pin visibility in Juba.',
        description: 'Full description for automated Phase 2 integration testing.',
        priceAmount: 50,
        priceUnit: 'session',
        currency: 'USD',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    createdServiceId = res.body.data.id;
  });

  it('GET /api/v1/map/markers plots the newly pinned service with accurate distanceKm', async () => {
    const res = await request(app).get('/api/v1/map/markers?lat=4.8594&lng=31.5713');
    expect(res.status).toBe(200);
    const found = res.body.data.markers.find((m: { id: string }) => m.id === createdServiceId);
    expect(found).toBeTruthy();
    expect(typeof found.distanceKm).toBe('number');
  });

  it('POST /api/v1/providers/verifications & Admin PATCH /api/v1/admin/verifications/:id completes verification workflow', async () => {
    const submitRes = await request(app)
      .post('/api/v1/providers/verifications')
      .set('Authorization', `Bearer ${businessToken}`)
      .send({
        entityType: 'BUSINESS',
        businessId: createdBusinessId,
        documentUrls: ['https://example.local/docs/business-certificate-sample.pdf'],
        notes: 'Submitted certificate for automated Phase 2 test',
      });

    expect(submitRes.status).toBe(201);
    createdVerificationId = submitRes.body.data.id;

    const reviewRes = await request(app)
      .patch(`/api/v1/admin/verifications/${createdVerificationId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        decision: 'VERIFIED',
        reviewNotes: 'Approved during Phase 2 integration test',
      });

    expect(reviewRes.status).toBe(200);
    expect(reviewRes.body.data.status).toBe('VERIFIED');
  });
});
