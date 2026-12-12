// Protects officer-only routes. Expects "Authorization: Bearer <jwt>".
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const AppError = require('../utils/AppError');

function requireOfficer(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new AppError(401, 'UNAUTHENTICATED', 'Missing or malformed Authorization header'));
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret); // checks signature and expiry
  } catch {
    return next(new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired token'));
  }

  if (payload.role !== 'officer') {
    return next(new AppError(403, 'FORBIDDEN', 'Officer role required'));
  }

  req.user = { id: payload.sub, username: payload.username, role: payload.role };
  next();
}

module.exports = { requireOfficer };
