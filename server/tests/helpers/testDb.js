// Each test file gets its own throwaway in-memory MongoDB, so tests never touch Atlas.
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { connectDB, disconnectDB } = require('../../src/config/db');
const { seed } = require('../../src/seed');
const Route = require('../../src/models/Route');
const User = require('../../src/models/User');
const Visit = require('../../src/models/Visit');

const TEST_OFFICER = { username: 'officer', password: 'Test@1234' };

let mongod;

async function startDb() {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  // Build unique indexes up front (passCode, username, route code).
  await Promise.all([Route.init(), User.init(), Visit.init()]);
}

async function stopDb() {
  await disconnectDB();
  if (mongod) await mongod.stop();
}

// Empty every collection (indexes are kept) and re-seed routes + officer.
async function resetDb() {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((c) => c.deleteMany({})));
  await seed({ officerUsername: TEST_OFFICER.username, officerPassword: TEST_OFFICER.password });
}

async function getOfficerToken(app) {
  const res = await request(app).post('/api/auth/login').send(TEST_OFFICER);
  return res.body.token;
}

async function getRouteId(code = 'CBE-MNR') {
  const route = await Route.findOne({ code });
  return String(route._id);
}

// Registers a visit through the public API and returns { passCode, id }.
async function createVisit(app, overrides = {}) {
  const routeId = await getRouteId();
  const res = await request(app)
    .post('/api/visits')
    .send({ routeId, leaderName: 'Test Leader', phone: '9876543210', groupSize: 4, ...overrides });
  const visit = await Visit.findOne({ passCode: res.body.pass.passCode });
  return { passCode: visit.passCode, id: String(visit._id) };
}

module.exports = {
  TEST_OFFICER,
  startDb,
  stopDb,
  resetDb,
  getOfficerToken,
  getRouteId,
  createVisit,
};
