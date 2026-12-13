const express = require('express');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../src/app');
const { createLoginLimiter } = require('../src/middleware/rateLimit');
const db = require('./helpers/testDb');

beforeAll(db.startDb);
afterAll(db.stopDb);
beforeEach(db.resetDb);

// Signs with the same secret the app verifies with (set in tests/setupEnv.js),
// so these tokens fail only for the reason each test is about.
const signToken = (payload, options) =>
  jwt.sign(payload, process.env.JWT_SECRET, { subject: '64b000000000000000000001', ...options });
const nowSeconds = () => Math.floor(Date.now() / 1000);

describe('POST /api/auth/login', () => {
  it('returns a JWT for valid officer credentials', async () => {
    const res = await request(app).post('/api/auth/login').send(db.TEST_OFFICER);

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toEqual({ username: 'officer', role: 'officer' });
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('rejects a wrong password with 401 and a generic message', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'officer', password: 'wrong' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('gives the same 401 for an unknown username (no user enumeration)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'nobody', password: 'whatever' });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid username or password');
  });

  it('returns 400 when fields are missing', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'officer' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 429 on the 6th attempt within the window', async () => {
    // The app's own limiter is skipped under NODE_ENV=test, so put a fresh one with
    // the real settings in front of the real app.
    const limited = express();
    limited.post('/api/auth/login', createLoginLimiter());
    limited.use(app);

    const attempt = () =>
      request(limited).post('/api/auth/login').send({ username: 'officer', password: 'wrong' });

    for (let i = 1; i <= 5; i += 1) {
      const res = await attempt();
      expect(res.status).toBe(401);
    }

    const res = await attempt();
    expect(res.status).toBe(429);
    expect(res.body).toEqual({
      error: { code: 'TOO_MANY_REQUESTS', message: expect.any(String) },
    });
  });
});

describe('Officer endpoints without a valid token → 401', () => {
  const cases = [
    ['GET /api/visits', (r) => r.get('/api/visits')],
    [
      'POST /api/visits/lookup',
      (r) => r.post('/api/visits/lookup').send({ passCode: 'DCP-AAAA-AAAA' }),
    ],
    [
      'PATCH /api/visits/:id/status',
      (r) => r.patch('/api/visits/64b000000000000000000000/status').send({ action: 'approve' }),
    ],
  ];

  it.each(cases)('%s with no Authorization header', async (_name, send) => {
    const res = await send(request(app));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it.each(cases)('%s with a forged token', async (_name, send) => {
    const res = await send(request(app)).set('Authorization', 'Bearer not.a.real.token');
    expect(res.status).toBe(401);
  });

  it.each(cases)('%s with an expired token', async (_name, send) => {
    // Correctly signed with the real secret, but expired a minute ago.
    const expired = signToken({ username: 'officer', role: 'officer', exp: nowSeconds() - 60 });

    const res = await send(request(app)).set('Authorization', `Bearer ${expired}`);

    expect(res.status).toBe(401);
    expect(res.body.error).toEqual({
      code: 'UNAUTHENTICATED',
      message: 'Invalid or expired token',
    });
  });

  it.each(cases)('%s with a wrong auth scheme ("Token abc")', async (_name, send) => {
    const res = await send(request(app)).set('Authorization', 'Token abc');

    expect(res.status).toBe(401);
    expect(res.body.error).toEqual({
      code: 'UNAUTHENTICATED',
      message: 'Missing or malformed Authorization header',
    });
  });
});

describe('Officer endpoints with a valid token for a non-officer role → 403', () => {
  const cases = [
    ['GET /api/visits', (r) => r.get('/api/visits')],
    [
      'POST /api/visits/lookup',
      (r) => r.post('/api/visits/lookup').send({ passCode: 'DCP-AAAA-AAAA' }),
    ],
    [
      'PATCH /api/visits/:id/status',
      (r) => r.patch('/api/visits/64b000000000000000000000/status').send({ action: 'approve' }),
    ],
  ];

  it.each(cases)('%s with role "visitor"', async (_name, send) => {
    const token = signToken({ username: 'someone', role: 'visitor' }, { expiresIn: '1h' });

    const res = await send(request(app)).set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error).toEqual({ code: 'FORBIDDEN', message: 'Officer role required' });
  });
});
