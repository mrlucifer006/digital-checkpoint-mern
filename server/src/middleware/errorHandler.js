// Every error response has the same shape:
// { "error": { "code": "SOME_CODE", "message": "Human readable", "details": [...]? } }
const AppError = require('../utils/AppError');

function sendError(res, status, code, message, details) {
  const body = { error: { code, message } };
  if (details) body.error.details = details;
  return res.status(status).json(body);
}

// Runs when no route matched.
function notFound(req, _res, next) {
  next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));
}

// Express recognizes an error handler by its 4 arguments.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, err.status, err.code, err.message, err.details);
  }

  // Body was not valid JSON (thrown by express.json()).
  if (err.type === 'entity.parse.failed') {
    return sendError(res, 400, 'INVALID_JSON', 'Request body is not valid JSON');
  }
  if (err.type === 'entity.too.large') {
    return sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  }

  // Mongoose could not cast a value, e.g. a malformed ObjectId.
  if (err.name === 'CastError') {
    return sendError(res, 400, 'INVALID_ID', `Invalid value for ${err.path}`);
  }

  // Schema validation failed at the database layer (a safety net behind zod).
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => ({ path: e.path, message: e.message }));
    return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid data', details);
  }

  // Unique index violation.
  if (err.code === 11000) {
    return sendError(res, 409, 'DUPLICATE', 'A record with this value already exists');
  }

  // Unknown error: log it, but never leak internals to the client.
  if (process.env.NODE_ENV !== 'test') console.error(err);
  return sendError(res, 500, 'INTERNAL_ERROR', 'Something went wrong');
}

module.exports = { notFound, errorHandler };
