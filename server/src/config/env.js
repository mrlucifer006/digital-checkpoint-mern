// Loads environment variables once and exposes them as a single frozen config object.
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const isTest = process.env.NODE_ENV === 'test';

const config = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  isTest,
  port: Number(process.env.PORT) || 4000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  seedOfficer: {
    username: process.env.SEED_OFFICER_USERNAME || 'officer',
    password: process.env.SEED_OFFICER_PASSWORD || 'ChangeMe123!',
  },
});

// Fail fast: a missing secret should stop the server at startup, not at the first login.
// Tests provide their own in-memory database URI, so MONGODB_URI is only required outside tests.
function assertConfig() {
  const missing = [];
  if (!config.jwtSecret) missing.push('JWT_SECRET');
  if (!isTest && !config.mongoUri) missing.push('MONGODB_URI');
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')} (see server/.env.example)`);
  }
}

assertConfig();

module.exports = config;
