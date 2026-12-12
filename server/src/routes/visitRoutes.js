const express = require('express');
const validate = require('../middleware/validate');
const { requireOfficer } = require('../middleware/auth');
const schemas = require('../validators/schemas');
const visits = require('../controllers/visitController');

const router = express.Router();

// Public: visitor group registration
router.post('/', validate({ body: schemas.registerVisitBody }), visits.registerVisit);

// Officer-only: auth runs before validation, so anonymous callers always get 401
router.post('/lookup', requireOfficer, validate({ body: schemas.lookupBody }), visits.lookupVisit);
router.get('/', requireOfficer, validate({ query: schemas.listVisitsQuery }), visits.listVisits);
router.patch(
  '/:id/status',
  requireOfficer,
  validate({ params: schemas.visitIdParams, body: schemas.transitionBody }),
  visits.updateVisitStatus
);

module.exports = router;
