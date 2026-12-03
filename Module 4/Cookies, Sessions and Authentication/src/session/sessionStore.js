const crypto = require('node:crypto');

const sessions = new Map();

const SESSION_MAX_AGE_MS = Number(
  process.env.SESSION_MAX_AGE_MS || 24 * 60 * 60 * 1000
);

function create(userId) {
  const sessionId = crypto.randomBytes(32).toString('hex');

  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_MS);

  sessions.set(sessionId, {
    userId,
    expiresAt,
  });

  return {
    sessionId,
    expiresAt,
  };
}

function get(sessionId) {
  if (!sessionId || typeof sessionId !== 'string') {
    return null;
  }

  const session = sessions.get(sessionId);

  if (!session) {
    return null;
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }

  return session;
}

function destroy(sessionId) {
  if (!sessionId || typeof sessionId !== 'string') {
    return false;
  }

  return sessions.delete(sessionId);
}

module.exports = {
  create,
  get,
  destroy,
};