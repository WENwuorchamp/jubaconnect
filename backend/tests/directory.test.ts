import request from 'supertest';
import { describe, it, expect, afterAll } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';

const app = createApp();

describe('JubaConnect City Directory & Civic API', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('GET /api/v1/directory/categories returns all 25 seeded service categories', async () => {
    const res = await request(app).get('/api/v1/directory/categories');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(25);
  });

  it('GET /api/v1/directory/homepage returns aggregated smart-city payload', async () => {
    const res = await request(app).get('/api/v1/directory/homepage');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.city?.slug).toBe('juba');
    expect(res.body.data.neighbourhoods.length).toBeGreaterThan(0);
    expect(res.body.data.popularServices.length).toBeGreaterThan(0);
  });

  it('GET /api/v1/directory/services supports search query and pagination', async () => {
    const res = await request(app).get('/api/v1/directory/services?q=airport&page=1&limit=5');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.pagination.page).toBe(1);
  });

  it('GET /api/v1/civic/emergency returns verification notice and emergency entries', async () => {
    const res = await request(app).get('/api/v1/civic/emergency');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.verificationNotice).toContain('verified');
  });
});
