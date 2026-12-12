// Note: `npm test` runs Jest with --experimental-vm-modules because MongoDB driver 7
// loads some Node modules via dynamic import(), which Jest's sandbox only allows with that flag.
module.exports = {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/setupEnv.js'],
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  // Binary preparation runs before Jest. Allow time here for database startup.
  testTimeout: 60000,
};
