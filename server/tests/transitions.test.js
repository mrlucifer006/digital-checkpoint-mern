const request = require('supertest');
const app = require('../src/app');
const Visit = require('../src/models/Visit');
const db = require('./helpers/testDb');

let token;

beforeAll(db.startDb);
afterAll(db.stopDb);
beforeEach(async () => {
  await db.resetDb();
  token = await db.getOfficerToken(app);
});

function patchStatus(id, body) {
  return request(app)
    .patch(`/api/visits/${id}/status`)
    .set('Authorization', `Bearer ${token}`)
    .send(body);
}

describe('PATCH /api/visits/:id/status — state machine', () => {
  it('walks the happy path pending → inside → exited and records audit history', async () => {
    const { id } = await db.createVisit(app);

    const approve = await patchStatus(id, { action: 'approve' });
    expect(approve.status).toBe(200);
    expect(approve.body.visit.status).toBe('inside');

    const exit = await patchStatus(id, { action: 'exit', note: 'Left via north gate' });
    expect(exit.status).toBe(200);
    expect(exit.body.visit.status).toBe('exited');

    const history = exit.body.visit.history;
    expect(history.map((h) => [h.action, h.fromStatus, h.toStatus])).toEqual([
      ['register', null, 'pending'],
      ['approve', 'pending', 'inside'],
      ['exit', 'inside', 'exited'],
    ]);
    expect(history[2]).toMatchObject({ actor: 'officer', note: 'Left via north gate' });
  });

  it('returns 409 when recording exit before entry', async () => {
    const { id } = await db.createVisit(app);

    const res = await patchStatus(id, { action: 'exit' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_TRANSITION');
    // The failed attempt must not change anything.
    const visit = await Visit.findById(id);
    expect(visit.status).toBe('pending');
    expect(visit.history).toHaveLength(1);
  });

  it('returns 409 when approving a rejected visit', async () => {
    const { id } = await db.createVisit(app);
    await patchStatus(id, { action: 'reject' });

    const res = await patchStatus(id, { action: 'approve' });
    expect(res.status).toBe(409);
  });

  it('returns 409 when rejecting a visit that is already inside', async () => {
    const { id } = await db.createVisit(app);
    await patchStatus(id, { action: 'approve' });

    const res = await patchStatus(id, { action: 'reject' });
    expect(res.status).toBe(409);
  });

  it('returns 409 when exiting twice', async () => {
    const { id } = await db.createVisit(app);
    await patchStatus(id, { action: 'approve' });
    await patchStatus(id, { action: 'exit' });

    const res = await patchStatus(id, { action: 'exit' });
    expect(res.status).toBe(409);
  });

  it('returns 404 for a well-formed id that does not exist', async () => {
    const res = await patchStatus('64b000000000000000000000', { action: 'approve' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('VISIT_NOT_FOUND');
  });

  it('returns 400 for a malformed id or an unknown action', async () => {
    const { id } = await db.createVisit(app);

    expect((await patchStatus('not-an-id', { action: 'approve' })).status).toBe(400);
    expect((await patchStatus(id, { action: 'teleport' })).status).toBe(400);
  });

  it('lets exactly one of two concurrent approvals win (200 + 409)', async () => {
    const { id } = await db.createVisit(app);

    const [first, second] = await Promise.all([
      patchStatus(id, { action: 'approve' }),
      patchStatus(id, { action: 'approve' }),
    ]);

    expect([first.status, second.status].sort()).toEqual([200, 409]);

    const visit = await Visit.findById(id);
    expect(visit.status).toBe('inside');
    expect(visit.history.filter((h) => h.action === 'approve')).toHaveLength(1);
  });
});
