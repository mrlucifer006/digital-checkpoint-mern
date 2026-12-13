const request = require('supertest');
const app = require('../src/app');
const db = require('./helpers/testDb');

beforeAll(db.startDb);
afterAll(db.stopDb);
beforeEach(db.resetDb);

async function validBody(overrides = {}) {
  return {
    routeId: await db.getRouteId(),
    leaderName: 'Asha Kumar',
    phone: '+91 98765 43210',
    vehicleNumber: 'tn37ab1234',
    groupSize: 4,
    ...overrides,
  };
}

describe('GET /api/routes', () => {
  it('lists the 2 seeded active routes', async () => {
    const res = await request(app).get('/api/routes');
    expect(res.status).toBe(200);
    expect(res.body.routes.map((r) => r.code).sort()).toEqual(['CBE-MNR', 'MYS-OTY']);
  });
});

describe('POST /api/visits (public registration)', () => {
  it('creates a pending visit and returns only visitor-safe fields', async () => {
    const res = await request(app)
      .post('/api/visits')
      .send(await validBody());

    expect(res.status).toBe(201);
    const { pass } = res.body;
    expect(pass.passCode).toMatch(/^DCP-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
    expect(pass.status).toBe('pending');
    expect(pass.route).toEqual({ name: 'Coimbatore → Munnar', code: 'CBE-MNR' });
    // Nothing internal or personal leaks back to the visitor.
    expect(Object.keys(pass).sort()).toEqual(
      ['groupSize', 'leaderName', 'passCode', 'registeredAt', 'route', 'status'].sort()
    );
  });

  it('generates a different pass code for every registration', async () => {
    const body = await validBody();
    const codes = new Set();
    for (let i = 0; i < 5; i += 1) {
      const res = await request(app).post('/api/visits').send(body);
      codes.add(res.body.pass.passCode);
    }
    expect(codes.size).toBe(5);
  });

  it.each([
    ['zero', 0],
    ['negative', -2],
    ['decimal', 2.5],
    ['numeric string', '4'],
    ['too large', 51],
  ])('rejects groupSize that is %s with 400', async (_label, groupSize) => {
    const res = await request(app)
      .post('/api/visits')
      .send(await validBody({ groupSize }));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.some((d) => d.path === 'groupSize')).toBe(true);
  });

  it('rejects missing required fields with 400 and lists each one', async () => {
    const res = await request(app).post('/api/visits').send({ groupSize: 2 });

    expect(res.status).toBe(400);
    const paths = res.body.error.details.map((d) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['routeId', 'leaderName', 'phone']));
  });

  it('rejects unknown fields such as a client-supplied status', async () => {
    const res = await request(app)
      .post('/api/visits')
      .send(await validBody({ status: 'inside' }));

    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('status');
  });

  it('rejects a route that does not exist', async () => {
    const res = await request(app)
      .post('/api/visits')
      .send(await validBody({ routeId: '64b000000000000000000000' }));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ROUTE');
  });

  it('returns 400 INVALID_JSON for a malformed body', async () => {
    const res = await request(app)
      .post('/api/visits')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});
