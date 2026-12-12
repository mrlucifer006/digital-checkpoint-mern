const { seed } = require('../src/seed');
const Route = require('../src/models/Route');
const User = require('../src/models/User');
const db = require('./helpers/testDb');

beforeAll(db.startDb);
afterAll(db.stopDb);
beforeEach(async () => {
  await Promise.all([Route.deleteMany({}), User.deleteMany({})]);
});

describe('seed()', () => {
  it('requires an explicit officer password before writing any records', async () => {
    await expect(seed({ officerUsername: 'officer' })).rejects.toThrow('SEED_OFFICER_PASSWORD');
    expect(await Route.countDocuments()).toBe(0);
    expect(await User.countDocuments()).toBe(0);
  });
  it('is idempotent: running it twice leaves 2 routes and 1 officer', async () => {
    const opts = { officerUsername: 'officer', officerPassword: 'Test@1234' };

    const first = await seed(opts);
    const second = await seed(opts);

    expect(first).toEqual({ routesCreated: 2, officerCreated: true });
    expect(second).toEqual({ routesCreated: 0, officerCreated: false });
    expect(await Route.countDocuments()).toBe(2);
    expect(await User.countDocuments()).toBe(1);
  });

  it('stores a bcrypt hash, never the plain password', async () => {
    await seed({ officerUsername: 'officer', officerPassword: 'Test@1234' });
    const user = await User.findOne({ username: 'officer' });
    expect(user.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(user.passwordHash).not.toContain('Test@1234');
  });
});
