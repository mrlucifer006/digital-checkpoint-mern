// Idempotent seed: running it any number of times leaves exactly 2 routes and 1 officer.
const bcrypt = require('bcryptjs');
const Route = require('./models/Route');
const User = require('./models/User');

const SEED_ROUTES = [
  { code: 'CBE-MNR', name: 'Coimbatore → Munnar' },
  { code: 'MYS-OTY', name: 'Mysore → Ooty' },
];

async function seed({ officerUsername, officerPassword }) {
  if (!officerPassword?.trim()) {
    throw new Error('Set SEED_OFFICER_PASSWORD before running the seed command.');
  }
  const summary = { routesCreated: 0, officerCreated: false };

  for (const route of SEED_ROUTES) {
    // $setOnInsert only writes when the upsert inserts; existing routes are left untouched.
    const result = await Route.updateOne(
      { code: route.code },
      { $setOnInsert: { ...route, isActive: true } },
      { upsert: true }
    );
    summary.routesCreated += result.upsertedCount;
  }

  const username = officerUsername.toLowerCase();
  const existing = await User.exists({ username });
  if (!existing) {
    const passwordHash = await bcrypt.hash(officerPassword, 10);
    await User.create({ username, passwordHash, role: 'officer' });
    summary.officerCreated = true;
  }

  return summary;
}

// Run directly: `npm run seed`
if (require.main === module) {
  const config = require('./config/env');
  const { connectDB, disconnectDB } = require('./config/db');

  (async () => {
    try {
      await connectDB(config.mongoUri);
      await Promise.all([Route.init(), User.init()]); // make sure unique indexes exist
      const summary = await seed({
        officerUsername: config.seedOfficer.username,
        officerPassword: config.seedOfficer.password,
      });
      console.log(
        `Seed complete: ${summary.routesCreated} route(s) created, ` +
          `officer ${summary.officerCreated ? 'created' : 'already present'} ` +
          `(username: ${config.seedOfficer.username}).`
      );
    } catch (err) {
      console.error('Seed failed:', err.message);
      process.exitCode = 1;
    } finally {
      await disconnectDB();
    }
  })();
}

module.exports = { seed, SEED_ROUTES };
