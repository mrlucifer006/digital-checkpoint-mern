const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');

// When the username doesn't exist we still run bcrypt.compare against this hash,
// so response time doesn't reveal which usernames exist. Computed once at startup.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

// POST /api/auth/login
async function login(req, res) {
  const { username, password } = req.validated.body;

  const user = await User.findOne({ username: username.toLowerCase() });
  const passwordOk = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  // Same message for "no such user" and "wrong password".
  if (!user || !passwordOk) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid username or password');
  }

  const token = jwt.sign({ username: user.username, role: user.role }, config.jwtSecret, {
    subject: String(user._id),
    expiresIn: config.jwtExpiresIn,
  });

  res.json({ token, user: { username: user.username, role: user.role } });
}

module.exports = { login };
