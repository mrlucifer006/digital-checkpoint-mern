const Route = require('../models/Route');
const Visit = require('../models/Visit');
const AppError = require('../utils/AppError');
const { generatePassCode } = require('../utils/passCode');
const { ROUTE_SUMMARY_POPULATE, toPublicPass, toOfficerVisit } = require('../utils/serializers');
const { transitionVisit } = require('../services/visitTransitionService');

const LIST_LIMIT = 50;

const MAX_PASS_CODE_ATTEMPTS = 3;

function isDuplicatePassCode(err) {
  return err && err.code === 11000 && err.keyPattern && err.keyPattern.passCode;
}

// POST /api/visits — public group registration.
async function registerVisit(req, res) {
  const { routeId, leaderName, phone, vehicleNumber, groupSize } = req.validated.body;

  const route = await Route.findOne({ _id: routeId, isActive: true }).lean();
  if (!route) {
    throw new AppError(400, 'INVALID_ROUTE', 'Selected route does not exist or is not active');
  }

  // A pass-code collision is astronomically unlikely, but the unique index makes it
  // safe to detect, so we simply retry with a fresh code.
  for (let attempt = 1; attempt <= MAX_PASS_CODE_ATTEMPTS; attempt += 1) {
    try {
      const visit = await Visit.create({
        routeId,
        leaderName,
        phone,
        vehicleNumber: vehicleNumber || undefined,
        groupSize,
        passCode: generatePassCode(),
        status: 'pending',
        history: [{ action: 'register', fromStatus: null, toStatus: 'pending', actor: 'visitor' }],
      });
      await visit.populate(ROUTE_SUMMARY_POPULATE); // include route name/code in the response
      return res.status(201).json({ pass: toPublicPass(visit) });
    } catch (err) {
      if (!isDuplicatePassCode(err) || attempt === MAX_PASS_CODE_ATTEMPTS) throw err;
    }
  }
}

// POST /api/visits/lookup — officer finds a visit by the code the visitor shows.
async function lookupVisit(req, res) {
  const { passCode } = req.validated.body;
  const visit = await Visit.findOne({ passCode }).populate(ROUTE_SUMMARY_POPULATE);
  if (!visit) {
    throw new AppError(404, 'PASS_NOT_FOUND', 'No visit found for this pass code');
  }
  res.json({ visit: toOfficerVisit(visit) });
}

// Counts per status in one aggregation, e.g. { pending: 3, inside: 5, exited: 1, rejected: 0, total: 9 }
async function getStatusCounts() {
  const counts = { pending: 0, inside: 0, exited: 0, rejected: 0, total: 0 };
  const groups = await Visit.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
  for (const g of groups) {
    counts[g._id] = g.count;
    counts.total += g.count;
  }
  return counts;
}

// GET /api/visits?status= — officer list (newest first) plus live counts.
async function listVisits(req, res) {
  const { status } = req.validated.query;
  const filter = status ? { status } : {};

  const [visits, counts] = await Promise.all([
    Visit.find(filter).sort({ createdAt: -1 }).limit(LIST_LIMIT).populate(ROUTE_SUMMARY_POPULATE),
    getStatusCounts(),
  ]);

  res.json({ visits: visits.map(toOfficerVisit), counts });
}

// PATCH /api/visits/:id/status — approve / reject / exit.
async function updateVisitStatus(req, res) {
  const { id } = req.validated.params;
  const { action, note } = req.validated.body;

  const visit = await transitionVisit({ visitId: id, action, actor: req.user.username, note });
  res.json({ visit: toOfficerVisit(visit) });
}

module.exports = { registerVisit, lookupVisit, listVisits, updateVisitStatus };
