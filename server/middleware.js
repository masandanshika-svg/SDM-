function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: 'Admin sign-in required.' });
  }
  if (req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied. Administrator privileges required.' });
  }
  return next();
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    contact: row.contact,
    address: row.address,
    role: row.role,
    created_at: row.created_at,
  };
}

function normalizeContact(input) {
  const digits = String(input || '').replace(/\D/g, '');
  if (digits.length === 0) {
    return { valid: false, error: 'Contact number is required.' };
  }
  if (digits.length > 10) {
    return { valid: false, error: 'Contact number must be a maximum of 10 digits.' };
  }
  return { valid: true, value: digits };
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

module.exports = {
  requireAuth,
  requireAdmin,
  sanitizeUser,
  normalizeContact,
  isValidEmail,
};
