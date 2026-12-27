const crypto = require('crypto');

const COOKIE_NAME = 'am.sid';
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

// Use SESSION_SECRET from env so all serverless instances verify the same cookies.
// Falls back to a deterministic-per-process random secret only for local dev.
if (process.env.VERCEL && !process.env.SESSION_SECRET) {
  console.warn(
    '[AM] SESSION_SECRET is not set on Vercel. Login cookies will break across serverless instances/cold starts — add SESSION_SECRET in Vercel Project Settings -> Environment Variables.'
  );
}
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function parseCookies(header) {
  const cookies = {};
  if (!header || typeof header !== 'string') return cookies;
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  });
  return cookies;
}

function signPayload(payloadB64) {
  return crypto
    .createHmac('sha256', SECRET)
    .update(payloadB64)
    .digest('base64url');
}

function encodeSession(user) {
  const payload = {
    user,
    exp: Date.now() + MAX_AGE_SECONDS * 1000,
  };
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(b64);
  return `${b64}.${sig}`;
}

function decodeSession(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [b64, sig] = parts;
  const expectedSig = signPayload(b64);

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
    if (!payload || !payload.user || !payload.exp || Date.now() > payload.exp) {
      return null;
    }
    return payload.user;
  } catch (e) {
    return null;
  }
}

function cookieOptions() {
  const isProdHttps =
    process.env.NODE_ENV === 'production' &&
    Boolean(process.env.VERCEL || process.env.RENDER);
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProdHttps,
    path: '/',
    maxAge: MAX_AGE_SECONDS * 1000,
  };
}

function sessionMiddleware(req, res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const user = decodeSession(cookies[COOKIE_NAME]);

  let currentUser = user;
  req.session = {
    get user() {
      return currentUser;
    },
    set user(val) {
      currentUser = val || null;
      if (currentUser) {
        res.cookie(COOKIE_NAME, encodeSession(currentUser), cookieOptions());
      } else {
        res.clearCookie(COOKIE_NAME, { ...cookieOptions(), maxAge: undefined });
      }
    },
    destroy(cb) {
      currentUser = null;
      res.clearCookie(COOKIE_NAME, { ...cookieOptions(), maxAge: undefined });
      if (typeof cb === 'function') cb();
    },
  };

  next();
}

module.exports = {
  COOKIE_NAME,
  sessionMiddleware,
  encodeSession,
  decodeSession,
};
