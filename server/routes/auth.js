const express = require('express');
const { get, run } = require('../db');
const { hashPassword, verifyPassword } = require('../crypto');
const { requireAuth, sanitizeUser, normalizeContact, isValidEmail } = require('../middleware');

const router = express.Router();

// POST /api/auth/register
router.post('/register', (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const address = String(req.body.address || '').trim();
    const password = String(req.body.password || '');

    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const contactCheck = normalizeContact(req.body.contact);
    if (!contactCheck.valid) {
      return res.status(400).json({ error: contactCheck.error });
    }
    if (!address || address.length < 5) {
      return res.status(400).json({ error: 'Please enter a complete delivery address.' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const existing = get('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [email]);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = hashPassword(password);
    const info = run(
      `INSERT INTO users (name, email, contact, address, password_hash, role)
       VALUES (?, ?, ?, ?, ?, 'user')`,
      [name, email, contactCheck.value, address, passwordHash]
    );

    const newUser = get('SELECT * FROM users WHERE id = ?', [info.lastInsertRowid]);
    req.session.user = sanitizeUser(newUser);
    return res.status(201).json({
      message: 'Account created successfully! Welcome to AM.',
      user: sanitizeUser(newUser),
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

// POST /api/auth/login
router.post('/login', (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = get('SELECT * FROM users WHERE LOWER(email) = LOWER(?)', [email]);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    req.session.user = sanitizeUser(user);
    return res.json({
      message: `Welcome back, ${user.name}!`,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('am.sid');
    return res.json({ message: 'Signed out successfully.' });
  });
});

// GET /api/auth/me
router.get('/me', (req, res) => {
  if (!req.session || !req.session.user) {
    return res.json({ user: null });
  }
  const fresh = get('SELECT * FROM users WHERE id = ?', [req.session.user.id]);
  if (!fresh) {
    req.session.user = null;
    return res.json({ user: null });
  }
  req.session.user = sanitizeUser(fresh);
  return res.json({ user: req.session.user });
});

// PUT /api/auth/profile
router.put('/profile', requireAuth, (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const address = String(req.body.address || '').trim();
    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters.' });
    }
    const contactCheck = normalizeContact(req.body.contact);
    if (!contactCheck.valid) {
      return res.status(400).json({ error: contactCheck.error });
    }
    if (!address || address.length < 5) {
      return res.status(400).json({ error: 'Please provide a complete delivery address.' });
    }

    run(
      'UPDATE users SET name = ?, contact = ?, address = ? WHERE id = ?',
      [name, contactCheck.value, address, req.session.user.id]
    );
    const updated = get('SELECT * FROM users WHERE id = ?', [req.session.user.id]);
    req.session.user = sanitizeUser(updated);
    return res.json({ message: 'Profile updated successfully.', user: req.session.user });
  } catch (err) {
    console.error('Profile update error:', err);
    return res.status(500).json({ error: 'Unable to update profile.' });
  }
});

module.exports = router;
