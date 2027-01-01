import http from 'node:http';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { loadServerConfig } from './env.js';
import { createDatabase, computeUserEntitlement } from './db.js';
import {
  createRateLimiter,
  getClientIp,
  parseCookies,
  safeCompareStrings,
  serializeCookie,
  shouldUseSecureCookie,
  signToken,
  validatePassword,
  verifyToken,
} from './security.js';

const USER_COOKIE = 'kids_session';
const LEGACY_DEV_COOKIE = 'kids_dev_session';
const ADMIN_COOKIE = 'kids_admin_session';

const MAX_BODY_BYTES = 32 * 1024;

function sendJson(res, statusCode, payload, cookies = []) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
  if (cookies.length > 0) {
    headers['Set-Cookie'] = cookies;
  }
  res.writeHead(statusCode, headers);
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        const err = new Error('Request payload too large');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          const err = new Error('JSON body must be an object');
          err.statusCode = 400;
          reject(err);
          return;
        }
        resolve(parsed);
      } catch {
        const err = new Error('Invalid JSON payload');
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on('error', (err) => reject(err));
  });
}

function buildPublicConfig(config) {
  const note = encodeURIComponent(`Kids Playground ${config.planDurationDays} Days`);
  const pn = encodeURIComponent(config.upiPayeeName);
  const pa = encodeURIComponent(config.upiId);
  return {
    upiId: config.upiId,
    upiPayeeName: config.upiPayeeName,
    planPriceInr: config.planPriceInr,
    planDurationDays: config.planDurationDays,
    upiDeepLink: `upi://pay?pa=${pa}&pn=${pn}&am=${config.planPriceInr}&cu=INR&tn=${note}`,
  };
}

function generateReadableCouponCode(benefitType) {
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  if (benefitType === 'lifetime') return `CSL-LIFE-${suffix}`;
  if (benefitType === 'days_365') return `CSL-1YR-${suffix}`;
  return `CSL-30D-${suffix}`;
}

/**
 * Create the Node HTTP server instance wired to SQLite and security helpers.
 */
export function createAppServer(configOverrides = {}) {
  const config = loadServerConfig(configOverrides);
  const db = createDatabase(config);

  const authLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, maxAttempts: 25 });
  const couponLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, maxAttempts: 15 });
  const paymentLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, maxAttempts: 10 });
  const adminLoginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxAttempts: 10 });

  const userSessionTtlMs = config.sessionTtlDays * 24 * 60 * 60 * 1000;
  const adminSessionTtlMs = 12 * 60 * 60 * 1000;

  function resolveSessions(req) {
    const cookies = parseCookies(req.headers.cookie);

    let userRow = null;
    if (cookies[USER_COOKIE]) {
      const payload = verifyToken(cookies[USER_COOKIE], config.sessionSecret);
      if (payload?.uid) {
        userRow = db.getUserById(payload.uid) || null;
      }
    }

    let isAdmin = false;
    if (cookies[ADMIN_COOKIE]) {
      const adminPayload = verifyToken(cookies[ADMIN_COOKIE], config.sessionSecret);
      if (adminPayload?.role === 'admin') {
        isAdmin = true;
      }
    }

    return { userRow, isAdmin };
  }

  function buildUserPayload(userRow) {
    const entitlement = computeUserEntitlement(userRow);
    const payments = userRow ? db.getUserPayments(userRow.id, 10) : [];
    const redeemedCoupons = userRow ? db.getUserRedeemedCoupons(userRow.id, 20) : [];

    return {
      ...entitlement,
      latestPayment: payments[0] || null,
      payments,
      redeemedCoupons,
    };
  }

  function makeUserCookieHeader(req, userId) {
    const token = signToken({ uid: userId }, config.sessionSecret, userSessionTtlMs);
    return serializeCookie(USER_COOKIE, token, {
      httpOnly: true,
      sameSite: 'Lax',
      maxAgeSeconds: Math.floor(userSessionTtlMs / 1000),
      secure: shouldUseSecureCookie(req, config.cookieSecure),
    });
  }

  function clearCookieHeader(req, name) {
    return serializeCookie(name, '', {
      httpOnly: true,
      sameSite: 'Lax',
      maxAgeSeconds: 0,
      secure: shouldUseSecureCookie(req, config.cookieSecure),
    });
  }

  const server = http.createServer(async (req, res) => {
    try {
      const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const pathname = parsedUrl.pathname;
      const method = req.method || 'GET';
      const ip = getClientIp(req);

      if (method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, { ok: true, time: new Date().toISOString() });
      }

      if (method === 'GET' && pathname === '/api/config') {
        return sendJson(res, 200, buildPublicConfig(config));
      }

      if (method === 'GET' && pathname === '/api/me') {
        const { userRow } = resolveSessions(req);
        return sendJson(res, 200, buildUserPayload(userRow));
      }

      if (method === 'POST' && pathname === '/api/auth/register') {
        const limit = authLimiter.consume(`reg:${ip}`);
        if (!limit.allowed) {
          return sendJson(res, 429, {
            error: `Too many attempts. Please wait ${limit.retryAfterSec}s.`,
          });
        }
        const body = await readJsonBody(req);
        if (!validatePassword(body.password)) {
          return sendJson(res, 400, { error: 'Password must be at least 6 characters.' });
        }

        const result = db.registerUser({
          email: body.email,
          password: body.password,
          name: body.name || '',
        });
        if (result.error) {
          return sendJson(res, result.status || 400, { error: result.error });
        }

        return sendJson(
          res,
          201,
          buildUserPayload(result.userRow),
          [makeUserCookieHeader(req, result.userRow.id)]
        );
      }

      if (method === 'POST' && pathname === '/api/auth/login') {
        const limit = authLimiter.consume(`login:${ip}`);
        if (!limit.allowed) {
          return sendJson(res, 429, {
            error: `Too many sign-in attempts. Please wait ${limit.retryAfterSec}s.`,
          });
        }
        const body = await readJsonBody(req);
        if (!validatePassword(body.password)) {
          return sendJson(res, 401, { error: 'Invalid email or password.' });
        }

        const result = db.authenticateUser({
          email: body.email,
          password: body.password,
        });
        if (result.error) {
          return sendJson(res, result.status || 401, { error: result.error });
        }

        return sendJson(
          res,
          200,
          buildUserPayload(result.userRow),
          [makeUserCookieHeader(req, result.userRow.id)]
        );
      }

      if (method === 'POST' && pathname === '/api/auth/logout') {
        return sendJson(
          res,
          200,
          { ok: true },
          [clearCookieHeader(req, USER_COOKIE), clearCookieHeader(req, LEGACY_DEV_COOKIE)]
        );
      }

      if (method === 'POST' && pathname === '/api/coupons/redeem') {
        const limit = couponLimiter.consume(`coupon:${ip}`);
        if (!limit.allowed) {
          return sendJson(res, 429, {
            error: `Too many coupon attempts. Please wait ${limit.retryAfterSec}s.`,
          });
        }

        const { userRow } = resolveSessions(req);
        if (!userRow) {
          return sendJson(res, 401, {
            error: 'Please sign in or create an account first so this coupon saves to your email.',
          });
        }

        const body = await readJsonBody(req);
        const result = db.redeemCoupon({
          userId: userRow.id,
          rawCode: body.code,
        });
        if (result.error) {
          return sendJson(res, result.status || 400, { error: result.error });
        }

        return sendJson(res, 200, {
          ...buildUserPayload(result.userRow),
          message: result.message,
          coupon: result.coupon,
        });
      }

      if (method === 'POST' && pathname === '/api/payments/submit') {
        const limit = paymentLimiter.consume(`pay:${ip}`);
        if (!limit.allowed) {
          return sendJson(res, 429, {
            error: `Too many payment submissions. Please wait ${limit.retryAfterSec}s.`,
          });
        }
        const { userRow } = resolveSessions(req);
        if (!userRow) {
          return sendJson(res, 401, {
            error: 'Please sign in or create an account before submitting payment details.',
          });
        }

        const body = await readJsonBody(req);
        const result = db.submitPaymentRequest({
          userId: userRow.id,
          utr: body.utr,
          payerName: body.payerName || userRow.name || '',
          payerUpi: body.payerUpi || '',
          notes: body.notes || '',
        });
        if (result.error) {
          return sendJson(res, result.status || 400, { error: result.error });
        }

        const payments = db.getUserPayments(userRow.id, 10);
        return sendJson(res, 201, {
          payment: result.payment,
          latestPayment: payments[0] || result.payment,
          payments,
        });
      }

      // ---- Admin endpoints ----
      if (method === 'GET' && pathname === '/api/admin/session') {
        const { isAdmin } = resolveSessions(req);
        return sendJson(res, 200, { isAdmin, configured: Boolean(config.adminPassword) });
      }

      if (method === 'POST' && pathname === '/api/admin/login') {
        if (!config.adminPassword) {
          return sendJson(res, 503, { error: 'Admin password is not configured on the server.' });
        }
        const limit = adminLoginLimiter.consume(`admin:${ip}`);
        if (!limit.allowed) {
          return sendJson(res, 429, {
            error: `Too many admin sign-in attempts. Wait ${limit.retryAfterSec}s.`,
          });
        }

        const body = await readJsonBody(req);
        if (!body.password || !safeCompareStrings(body.password, config.adminPassword)) {
          return sendJson(res, 401, { error: 'Invalid admin password.' });
        }

        const adminToken = signToken({ role: 'admin' }, config.sessionSecret, adminSessionTtlMs);
        const adminCookie = serializeCookie(ADMIN_COOKIE, adminToken, {
          httpOnly: true,
          sameSite: 'Lax',
          maxAgeSeconds: Math.floor(adminSessionTtlMs / 1000),
          secure: shouldUseSecureCookie(req, config.cookieSecure),
        });
        return sendJson(res, 200, { isAdmin: true }, [adminCookie]);
      }

      if (method === 'POST' && pathname === '/api/admin/logout') {
        return sendJson(res, 200, { isAdmin: false }, [clearCookieHeader(req, ADMIN_COOKIE)]);
      }

      if (pathname.startsWith('/api/admin/')) {
        const { isAdmin } = resolveSessions(req);
        if (!isAdmin) {
          return sendJson(res, 401, { error: 'Admin authentication required.' });
        }

        if (method === 'GET' && pathname === '/api/admin/overview') {
          return sendJson(res, 200, db.getAdminOverview());
        }

        if (method === 'POST' && pathname === '/api/admin/payments/approve') {
          const body = await readJsonBody(req);
          const result = db.approvePaymentRequest({
            paymentId: body.paymentId,
            durationDays: body.durationDays,
            adminNote: body.adminNote || '',
          });
          if (result.error) {
            return sendJson(res, result.status || 400, { error: result.error });
          }
          return sendJson(res, 200, result);
        }

        if (method === 'POST' && pathname === '/api/admin/payments/reject') {
          const body = await readJsonBody(req);
          const result = db.rejectPaymentRequest({
            paymentId: body.paymentId,
            adminNote: body.adminNote || '',
          });
          if (result.error) {
            return sendJson(res, result.status || 400, { error: result.error });
          }
          return sendJson(res, 200, result);
        }

        if (method === 'POST' && pathname === '/api/admin/users/activate') {
          const body = await readJsonBody(req);
          const result = db.activateEmailDirectly({
            email: body.email,
            durationDays: body.durationDays,
            isLifetime: Boolean(body.isLifetime),
            note: body.note || '',
          });
          if (result.error) {
            return sendJson(res, result.status || 400, { error: result.error });
          }
          return sendJson(res, 200, result);
        }

        if (method === 'POST' && pathname === '/api/admin/users/deactivate') {
          const body = await readJsonBody(req);
          const result = db.deactivateEmail({ email: body.email });
          if (result.error) {
            return sendJson(res, result.status || 400, { error: result.error });
          }
          return sendJson(res, 200, result);
        }

        if (method === 'POST' && pathname === '/api/admin/coupons/create') {
          const body = await readJsonBody(req);
          const benefitType = body.benefitType || 'days_30';
          const generatedCode =
            (body.customCode && String(body.customCode).trim()) ||
            generateReadableCouponCode(benefitType);

          const result = db.createCoupon({
            customCode: generatedCode,
            label: body.label || '',
            benefitType,
            maxUses: body.maxUses,
          });
          if (result.error) {
            return sendJson(res, result.status || 400, { error: result.error });
          }
          return sendJson(res, 201, result);
        }

        if (method === 'POST' && pathname === '/api/admin/coupons/toggle') {
          const body = await readJsonBody(req);
          const result = db.toggleCoupon({
            id: body.id,
            isActive: Boolean(body.isActive),
          });
          if (result.error) {
            return sendJson(res, result.status || 400, { error: result.error });
          }
          return sendJson(res, 200, result);
        }
      }

      return sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      const status = err?.statusCode || 500;
      if (status >= 500) {
        console.error('[server] Unhandled error:', err);
      }
      return sendJson(res, status, {
        error: status >= 500 ? 'Internal server error' : err.message,
      });
    }
  });

  server.on('close', () => {
    try {
      db.close();
    } catch {
      // Ignore double-close.
    }
  });

  return { server, config, db };
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const { server, config } = createAppServer();
  server.listen(config.port, config.host, () => {
    console.log(
      `[kids-api] Listening on http://${config.host}:${config.port} | admin=${Boolean(
        config.adminPassword
      )} | seedCoupon=${Boolean(config.devAccessCode)} | db=${config.dbPath}`
    );
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
