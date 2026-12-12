const Route = require('../models/Route');

// GET /api/routes — public list of active routes for the registration form.
async function listRoutes(_req, res) {
  const routes = await Route.find({ isActive: true }).sort({ name: 1 }).lean();
  res.json({
    routes: routes.map((r) => ({ id: String(r._id), name: r.name, code: r.code })),
  });
}

module.exports = { listRoutes };
