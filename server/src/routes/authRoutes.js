const express = require('express');
const validate = require('../middleware/validate');
const { loginBody } = require('../validators/schemas');
const { login } = require('../controllers/authController');

const router = express.Router();

router.post('/login', validate({ body: loginBody }), login);

module.exports = router;
