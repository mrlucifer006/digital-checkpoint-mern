// Brute-force protection for officer login: 5 attempts per 15 minutes per IP.
// Every attempt counts, successful or not. When the limit is hit the request is
// answered by the central error handler, so the 429 has the same shape as every
// other error: { error: { code: 'TOO_MANY_REQUESTS', message } }.
const { rateLimit } = require('express-rate-limit');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const { errorHandler } = require('./errorHandler');

function createLoginLimiter(overrides = {}) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // Call the error handler directly rather than next(err), so the shape is the
    // same wherever this limiter is mounted.
    handler: (req, res, next) =>
      errorHandler(
        new AppError(429, 'TOO_MANY_REQUESTS', 'Too many login attempts, please try again later'),
        req,
        res,
        next
      ),
    ...overrides,
  });
}

// The app's instance is off under NODE_ENV=test: the suite logs in many times from
// one IP, and the in-memory counter would carry over between tests.
// tests/auth.test.js checks the real limit with its own instance.
const loginLimiter = createLoginLimiter({ skip: () => config.isTest });

module.exports = { createLoginLimiter, loginLimiter };
