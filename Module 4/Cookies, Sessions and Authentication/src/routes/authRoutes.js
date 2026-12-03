const express = require('express');
const bcrypt = require('bcryptjs');

const prisma = require('../db/prisma');
const sessionStore = require('../session/sessionStore');
const requireSession = require('../middleware/requireSession');

const router = express.Router();

const COOKIE_NAME = 'sid';

const SESSION_MAX_AGE_MS = Number(
  process.env.SESSION_MAX_AGE_MS || 24 * 60 * 60 * 1000
);

const cookieOptions = {
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === 'true',
  sameSite: 'lax',
  path: '/',
  maxAge: SESSION_MAX_AGE_MS,
  signed: true,
};

function unauthorized(res) {
  return res.status(401).json({
    error: {
      code: 'UNAUTHORIZED',
      message: 'Invalid email or password',
    },
  });
}

// POST /auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        error: {
          code: 'INVALID_INPUT',
          message: 'Email and password are required',
        },
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: {
        email: normalizedEmail,
      },
    });

    if (!user) {
      return unauthorized(res);
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordMatches) {
      return unauthorized(res);
    }

    const { sessionId } = sessionStore.create(user.id);

    res.cookie(COOKIE_NAME, sessionId, cookieOptions);

    return res.status(200).json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    next(error);
  }
});

// GET /auth/me
router.get('/me', requireSession, (req, res) => {
  return res.status(200).json({
    user: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
    },
  });
});

// POST /auth/logout
router.post('/logout', (req, res) => {
  try {
    const sessionId = req.signedCookies?.sid;

    if (sessionId && typeof sessionId === 'string') {
      sessionStore.destroy(sessionId);
    }

    const { maxAge, ...clearCookieOptions } = cookieOptions;

    res.clearCookie(COOKIE_NAME, clearCookieOptions);

    return res.status(204).end();
  } catch (error) {
    return res.status(204).end();
  }
});

module.exports = router;