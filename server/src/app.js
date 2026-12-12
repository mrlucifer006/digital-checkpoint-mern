// Builds the Express app without starting it, so Supertest can import it directly.
const express = require('express');
const cors = require('cors');
const config = require('./config/env');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const routeRoutes = require('./routes/routeRoutes');
const visitRoutes = require('./routes/visitRoutes');

const app = express();

app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: '10kb' })); // small limit: our payloads are tiny

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/visits', visitRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
