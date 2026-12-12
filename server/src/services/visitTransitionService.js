// The visit state machine and the single place where status changes are written.
//
//   pending --approve--> inside --exit--> exited
//   pending --reject---> rejected
//
// The client only sends an action; the server decides which status the visit
// must currently be in. That expected status is part of the update filter, so the
// check and the write happen in ONE atomic MongoDB operation.
const Visit = require('../models/Visit');
const AppError = require('../utils/AppError');
const { ROUTE_SUMMARY_POPULATE } = require('../utils/serializers');

const TRANSITIONS = Object.freeze({
  approve: { from: 'pending', to: 'inside' },
  reject: { from: 'pending', to: 'rejected' },
  exit: { from: 'inside', to: 'exited' },
});

async function transitionVisit({ visitId, action, actor, note }) {
  const transition = TRANSITIONS[action];
  if (!transition) {
    throw new AppError(400, 'INVALID_ACTION', `Unknown action "${action}"`);
  }

  const auditEntry = {
    action,
    fromStatus: transition.from,
    toStatus: transition.to,
    actor,
    timestamp: new Date(),
    note,
  };

  // Matches only if the visit is STILL in the expected status. If two officers approve
  // at the same moment, MongoDB applies one update; the other finds no match.
  const updated = await Visit.findOneAndUpdate(
    { _id: visitId, status: transition.from },
    { $set: { status: transition.to }, $push: { history: auditEntry } },
    { returnDocument: 'after', runValidators: true }
  ).populate(ROUTE_SUMMARY_POPULATE);

  if (updated) return updated;

  // No match: either the visit doesn't exist (404) or it is in the wrong status (409).
  const current = await Visit.findById(visitId).select('status').lean();
  if (!current) {
    throw new AppError(404, 'VISIT_NOT_FOUND', 'Visit not found');
  }
  throw new AppError(
    409,
    'INVALID_TRANSITION',
    `Cannot ${action}: visit is "${current.status}", expected "${transition.from}"`,
    [{ path: 'status', message: `current status is ${current.status}` }]
  );
}

module.exports = { transitionVisit, TRANSITIONS };
