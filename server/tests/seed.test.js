const { seed } = require('../src/seed');
const Route = require('../src/models/Route');
const User = require('../src/models/User');
const db = require('./helpers/testDb');

beforeAll(db.startDb);
afterAll(db.stopDb);

describe('seed()', () => {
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
    const user = await User.findOne({ username: 'officer' });
    expect(user.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(user.passwordHash).not.toContain('Test@1234');
  });
});
