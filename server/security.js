import crypto from 'node:crypto';

/**
 * Hash a user password with a random 16-byte salt using scrypt.
 */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

/**
 * Verify a candidate password against a stored scrypt `${salt}:${hash}` string.
 */
export function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false;
  }
  const [salt, hexHash] = storedHash.split(':');
  if (!salt || !hexHash) {
    return false;
  }
  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(hexHash, 'hex');
    if (derived.length !== expected.length) {
      return false;
    }
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Compare two secrets in constant time without leaking length.
 */
export function safeCompareStrings(a, b) {
  const bufA = crypto.createHash('sha256').update(String(a || '')).digest();
  const bufB = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Deterministic domain-separated SHA-256 hash for developer access codes.
 */
export function hashDevCode(rawCode) {
  const normalized = normalizeDevCode(rawCode) || '';
  return crypto
    .createHash('sha256')
    .update(`toddler-playground:dev-code:${normalized}`)
    .digest('hex');
}

/**
 * Produce a masked hint such as "KIDS-****-8F2A" for display in the admin table.
 */
export function maskDevCode(rawCode) {
  const clean = String(rawCode || '').trim().toUpperCase();
  if (clean.length <= 6) {
    return `${clean.slice(0, 2)}****`;
  }
  return `${clean.slice(0, 4)}-****-${clean.slice(-4)}`;
}

/**
 * Sign a JSON payload into an HMAC-SHA256 bearer/cookie token with expiry.
 */
export function signToken(payload, secret, ttlMs) {
  const body = {
    ...payload,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

/**
 * Verify and decode an HMAC-SHA256 signed token. Returns null if invalid or expired.
 */
export function verifyToken(token, secret) {
  if (typeof token !== 'string' || !token.includes('.')) {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return null;
  }
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Parse Cookie HTTP header into a plain key-value map.
 */
export function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') {
    return cookies;
  }
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

/**
 * Format a Set-Cookie header string with strict security attributes.
 */
export function serializeCookie(name, value, options = {}) {
  const {
    httpOnly = true,
    sameSite = 'Lax',
    path = '/',
    maxAgeSeconds,
    secure = false,
  } = options;

  const segments = [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, `SameSite=${sameSite}`];
  if (typeof maxAgeSeconds === 'number') {
    segments.push(`Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`);
  }
  if (httpOnly) segments.push('HttpOnly');
  if (secure) segments.push('Secure');
  return segments.join('; ');
}

export function shouldUseSecureCookie(req, cookieSecureMode) {
  if (cookieSecureMode === 'true') return true;
  if (cookieSecureMode === 'false') return false;
  return Boolean(req.socket?.encrypted || req.headers['x-forwarded-proto'] === 'https');
}

export function normalizeEmail(raw) {
  const email = String(raw || '').trim().toLowerCase();
  if (!email || email.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return null;
  return email;
}

export function normalizeUtr(raw) {
  const clean = String(raw || '').trim().replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z0-9_-]{6,40}$/.test(clean)) return null;
  return clean;
}

export function normalizeDevCode(raw) {
  const clean = String(raw || '').trim().replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z0-9_-]{4,48}$/.test(clean)) return null;
  return clean;
}

export function normalizeCouponCode(raw) {
  const clean = String(raw || '').trim().replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z0-9_-]{4,40}$/.test(clean)) return null;
  return clean;
}

export function validatePassword(raw) {
  return typeof raw === 'string' && raw.length >= 6 && raw.length <= 128;
}

export function safeText(raw, maxLen = 120) {
  return String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Resolve caller IP cleanly, honoring forwarded headers only from loopback reverse proxies.
 */
export function getClientIp(req) {
  const remote = req.socket?.remoteAddress || 'unknown';
  const isLoopback =
    remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
  if (isLoopback) {
    const xReal = req.headers['x-real-ip'];
    if (typeof xReal === 'string' && xReal.trim()) {
      return xReal.trim().slice(0, 64);
    }
    const xFwd = req.headers['x-forwarded-for'];
    if (typeof xFwd === 'string' && xFwd.trim()) {
      return xFwd.split(',')[0].trim().slice(0, 64);
    }
  }
  return remote;
}

/**
 * Bounded in-memory sliding-window rate limiter.
 */
export function createRateLimiter({ windowMs, maxAttempts }) {
  const store = new Map();

  function prune(now) {
    if (store.size < 500) return;
    for (const [key, entries] of store.entries()) {
      const fresh = entries.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) {
        store.delete(key);
      } else {
        store.set(key, fresh);
      }
    }
  }

  return {
    consume(key) {
      const now = Date.now();
      prune(now);
      const list = (store.get(key) || []).filter((ts) => now - ts < windowMs);
      if (list.length >= maxAttempts) {
        const retryAfterSec = Math.ceil((list[0] + windowMs - now) / 1000);
        store.set(key, list);
        return { allowed: false, retryAfterSec: Math.max(1, retryAfterSec) };
      }
      list.push(now);
      store.set(key, list);
      return { allowed: true, remaining: maxAttempts - list.length };
    },
  };
}
