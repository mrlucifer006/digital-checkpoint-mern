const express = require('express');
const { listRoutes } = require('../controllers/routeController');

const router = express.Router();

router.get('/', listRoutes);

module.exports = router;
