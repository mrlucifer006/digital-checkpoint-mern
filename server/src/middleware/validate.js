// Generic request validator. Usage: validate({ body: schema, params: schema, query: schema })
// Parsed (trimmed / normalized) values are placed on req.validated.
// We don't overwrite req.query because it is a read-only getter in Express 5.
const AppError = require('../utils/AppError');

function formatIssues(issues) {
  return issues.map((issue) => ({
    // Unknown-key errors have an empty path, so report the offending keys instead.
    path: issue.path.length ? issue.path.join('.') : (issue.keys || []).join(', '),
    message: issue.message,
  }));
}

function validate(schemas) {
  return (req, _res, next) => {
    req.validated = {};
    const details = [];

    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (result.success) {
        req.validated[part] = result.data;
      } else {
        details.push(...formatIssues(result.error.issues));
      }
    }

    if (details.length) {
      return next(new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', details));
    }
    next();
  };
}

module.exports = validate;
