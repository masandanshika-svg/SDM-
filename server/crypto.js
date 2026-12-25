const crypto = require('crypto');

/**
 * Hash a plaintext password using SHA-256 with a cryptographically random salt.
 * Stored as `${salt}:${sha256Hex}`.
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto
    .createHash('sha256')
    .update(`${salt}:${String(password)}`)
    .digest('hex');
  return `${salt}:${hash}`;
}

/**
 * Verify a plaintext password against a stored `${salt}:${sha256Hex}` string
 * using constant-time comparison.
 */
function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;

  const candidateHex = crypto
    .createHash('sha256')
    .update(`${salt}:${String(password)}`)
    .digest('hex');

  const a = Buffer.from(candidateHex, 'hex');
  const b = Buffer.from(originalHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Generate a clean human-friendly order number like AM-20261224-4F8A
 */
function generateOrderCode() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `AM-${datePart}-${randPart}`;
}

module.exports = {
  hashPassword,
  verifyPassword,
  generateOrderCode,
};
