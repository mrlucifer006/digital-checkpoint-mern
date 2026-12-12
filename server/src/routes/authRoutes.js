const express = require('express');
const validate = require('../middleware/validate');
const { loginLimiter } = require('../middleware/rateLimit');
const { loginBody } = require('../validators/schemas');
const { login } = require('../controllers/authController');

const router = express.Router();

// The limiter runs first, so malformed requests count as attempts too.
router.post('/login', loginLimiter, validate({ body: loginBody }), login);

module.exports = router;
