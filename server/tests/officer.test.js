const request = require('supertest');
const app = require('../src/app');
const db = require('./helpers/testDb');

let token;

beforeAll(db.startDb);
afterAll(db.stopDb);
beforeEach(async () => {
  await db.resetDb();
  token = await db.getOfficerToken(app);
});

const auth = () => ({ Authorization: `Bearer ${token}` });

describe('POST /api/visits/lookup', () => {
  it('returns 404 PASS_NOT_FOUND for an unknown pass code', async () => {
    const res = await request(app)
      .post('/api/visits/lookup')
      .set(auth())
      .send({ passCode: 'DCP-ZZZZ-ZZZZ' });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { code: 'PASS_NOT_FOUND', message: 'No visit found for this pass code' },
    });
  });

  it('finds a visit even when the code is typed in lowercase with spaces', async () => {
    const { passCode } = await db.createVisit(app);

    const res = await request(app)
      .post('/api/visits/lookup')
      .set(auth())
      .send({ passCode: `  ${passCode.toLowerCase()} ` });

    expect(res.status).toBe(200);
    expect(res.body.visit.passCode).toBe(passCode);
    expect(res.body.visit.phone).toBe('9876543210'); // officers see contact details
    expect(res.body.visit.history).toHaveLength(1);
  });
});

describe('GET /api/visits', () => {
  it('returns visits with correct status counts and supports ?status=', async () => {
    const a = await db.createVisit(app);
    const b = await db.createVisit(app);
    await db.createVisit(app);
    await request(app).patch(`/api/visits/${a.id}/status`).set(auth()).send({ action: 'approve' });
    await request(app).patch(`/api/visits/${b.id}/status`).set(auth()).send({ action: 'reject' });

    const all = await request(app).get('/api/visits').set(auth());
    expect(all.status).toBe(200);
    expect(all.body.visits).toHaveLength(3);
    expect(all.body.counts).toEqual({ pending: 1, inside: 1, exited: 0, rejected: 1, total: 3 });

    const inside = await request(app).get('/api/visits?status=inside').set(auth());
    expect(inside.body.visits).toHaveLength(1);
    expect(inside.body.visits[0].id).toBe(a.id);
  });

  it('rejects an unknown status filter with 400', async () => {
    const res = await request(app).get('/api/visits?status=flying').set(auth());
    expect(res.status).toBe(400);
  });
});
