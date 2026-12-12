// Controls exactly which fields leave the server.
// Expects visit.routeId to be populated with { name, code }.

function routeSummary(route) {
  return route && route.name ? { name: route.name, code: route.code } : null;
}

// What a visitor is allowed to see: no phone, no internal id, no audit history.
function toPublicPass(visit) {
  return {
    passCode: visit.passCode,
    status: visit.status,
    leaderName: visit.leaderName,
    groupSize: visit.groupSize,
    route: routeSummary(visit.routeId),
    registeredAt: visit.createdAt,
  };
}

// What an authenticated officer sees.
function toOfficerVisit(visit) {
  return {
    id: String(visit._id),
    passCode: visit.passCode,
    status: visit.status,
    leaderName: visit.leaderName,
    phone: visit.phone,
    vehicleNumber: visit.vehicleNumber || null,
    groupSize: visit.groupSize,
    route: routeSummary(visit.routeId),
    history: visit.history.map((h) => ({
      action: h.action,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      actor: h.actor,
      timestamp: h.timestamp,
      note: h.note || null,
    })),
    createdAt: visit.createdAt,
    updatedAt: visit.updatedAt,
  };
}

module.exports = { toPublicPass, toOfficerVisit };
