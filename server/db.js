import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  hashPassword,
  verifyPassword,
  normalizeEmail,
  normalizeUtr,
  normalizeCouponCode,
  safeText,
} from './security.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export const COUPON_BENEFITS = {
  lifetime: { type: 'lifetime', label: 'All-Time Lifetime Access', days: null },
  days_30: { type: 'days_30', label: '+30 Days Free Access', days: 30 },
  days_365: { type: 'days_365', label: '+1 Year Free Access', days: 365 },
};

/**
 * Compute entitlement fields from a raw users row.
 */
export function computeUserEntitlement(userRow) {
  if (!userRow) {
    return {
      authenticated: false,
      hasFullAccess: false,
      isLifetime: false,
      isDev: false,
      user: null,
    };
  }

  const now = Date.now();
  const expiresMs = userRow.expires_at ? Date.parse(userRow.expires_at) : 0;
  const isSubscriptionActive =
    userRow.plan_status === 'active' && Number.isFinite(expiresMs) && expiresMs > now;

  const isLifetime = Boolean(userRow.is_lifetime || userRow.plan_status === 'lifetime');

  const devFlag = Boolean(userRow.is_dev);
  const devCodeStillActive =
    userRow.dev_code_id == null ? true : Boolean(userRow.linked_dev_code_active);
  const isDev = devFlag && devCodeStillActive;

  const hasFullAccess = isLifetime || isDev || isSubscriptionActive;
  const daysRemaining = isLifetime
    ? null
    : isSubscriptionActive
      ? Math.max(1, Math.ceil((expiresMs - now) / DAY_MS))
      : 0;

  let effectiveStatus = userRow.plan_status || 'free';
  if (isLifetime) {
    effectiveStatus = 'lifetime';
  } else if (isDev && !isSubscriptionActive) {
    effectiveStatus = 'developer';
  } else if (isSubscriptionActive) {
    effectiveStatus = 'active';
  } else if (userRow.plan_status === 'active' && expiresMs > 0 && expiresMs <= now) {
    effectiveStatus = 'expired';
  }

  return {
    authenticated: true,
    hasFullAccess,
    isLifetime,
    isDev,
    user: {
      id: userRow.id,
      email: userRow.email,
      name: userRow.name || '',
      planStatus: userRow.plan_status,
      effectiveStatus,
      isLifetime,
      planStartedAt: userRow.plan_started_at || null,
      expiresAt: userRow.expires_at || null,
      daysRemaining,
      isDev,
      devCodeHint: isDev ? userRow.dev_code_hint || null : null,
      createdAt: userRow.created_at,
    },
  };
}

function formatPaymentRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    userEmail: row.user_email ?? undefined,
    userName: row.user_name ?? undefined,
    userExpiresAt: row.user_expires_at ?? undefined,
    amountInr: row.amount_inr,
    utr: row.utr,
    payerName: row.payer_name || '',
    payerUpi: row.payer_upi || '',
    notes: row.notes || '',
    status: row.status,
    adminNote: row.admin_note || '',
    reviewedAt: row.reviewed_at || null,
    createdAt: row.created_at,
  };
}

function formatCouponRow(row, redemptions = undefined) {
  if (!row) return null;
  const benefit = COUPON_BENEFITS[row.benefit_type] || COUPON_BENEFITS.days_30;
  return {
    id: row.id,
    code: row.code,
    label: row.label || '',
    benefitType: row.benefit_type,
    benefitLabel: benefit.label,
    grantedDays: benefit.days,
    maxUses: row.max_uses ?? null,
    usesCount: row.uses_count,
    isActive: Boolean(row.is_active),
    lastUsedAt: row.last_used_at || null,
    createdAt: row.created_at,
    ...(redemptions !== undefined ? { redemptions } : {}),
  };
}

/**
 * Initialize SQLite database, schema, migrations, and transactional data operations.
 */
export function createDatabase(config) {
  if (config.dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
  }

  const db = new DatabaseSync(config.dbPath);

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS dev_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL,
      code_hint TEXT NOT NULL,
      code_hash TEXT NOT NULL UNIQUE,
      is_active INTEGER NOT NULL DEFAULT 1,
      uses_count INTEGER NOT NULL DEFAULT 0,
      last_used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL DEFAULT '',
      plan_status TEXT NOT NULL DEFAULT 'free',
      plan_started_at TEXT,
      expires_at TEXT,
      is_lifetime INTEGER NOT NULL DEFAULT 0,
      is_dev INTEGER NOT NULL DEFAULT 0,
      dev_code_id INTEGER REFERENCES dev_codes(id) ON DELETE SET NULL,
      dev_code_hint TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount_inr INTEGER NOT NULL DEFAULT 99,
      utr TEXT NOT NULL UNIQUE,
      payer_name TEXT NOT NULL DEFAULT '',
      payer_upi TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      admin_note TEXT NOT NULL DEFAULT '',
      reviewed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS preapproved_emails (
      email TEXT PRIMARY KEY,
      duration_days INTEGER NOT NULL DEFAULT 30,
      is_lifetime INTEGER NOT NULL DEFAULT 0,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL DEFAULT '',
      benefit_type TEXT NOT NULL,
      max_uses INTEGER,
      uses_count INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      last_used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS coupon_redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      coupon_id INTEGER NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      benefit_type TEXT NOT NULL,
      granted_days INTEGER,
      redeemed_at TEXT NOT NULL,
      UNIQUE(coupon_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_payment_status_created
      ON payment_requests(status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_payment_user_created
      ON payment_requests(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_user
      ON coupon_redemptions(user_id, redeemed_at DESC);
    CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon
      ON coupon_redemptions(coupon_id, redeemed_at DESC);
    CREATE INDEX IF NOT EXISTS idx_audit_created
      ON audit_logs(id DESC);
  `);

  // Non-destructive column migrations for existing databases.
  const userCols = db.prepare(`PRAGMA table_info(users)`).all();
  if (!userCols.some((c) => c.name === 'is_lifetime')) {
    db.exec(`ALTER TABLE users ADD COLUMN is_lifetime INTEGER NOT NULL DEFAULT 0`);
  }
  const preCols = db.prepare(`PRAGMA table_info(preapproved_emails)`).all();
  if (!preCols.some((c) => c.name === 'is_lifetime')) {
    db.exec(`ALTER TABLE preapproved_emails ADD COLUMN is_lifetime INTEGER NOT NULL DEFAULT 0`);
  }

  function withTransaction(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure when already closed.
      }
      throw err;
    }
  }

  function addAudit(actor, action, target, details = '') {
    db.prepare(
      `INSERT INTO audit_logs (actor, action, target, details, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(actor, action, target, safeText(details, 300), new Date().toISOString());
  }

  function getUserJoinedById(userId) {
    return db
      .prepare(
        `SELECT u.*, dc.is_active AS linked_dev_code_active
         FROM users u
         LEFT JOIN dev_codes dc ON dc.id = u.dev_code_id
         WHERE u.id = ?`
      )
      .get(userId);
  }

  function getUserJoinedByEmail(email) {
    return db
      .prepare(
        `SELECT u.*, dc.is_active AS linked_dev_code_active
         FROM users u
         LEFT JOIN dev_codes dc ON dc.id = u.dev_code_id
         WHERE u.email = ?`
      )
      .get(email);
  }

  // Optional bootstrap lifetime coupon from DEV_ACCESS_CODE env (idempotent; won't re-enable if disabled).
  if (config.devAccessCode) {
    const normalized = normalizeCouponCode(config.devAccessCode);
    if (normalized) {
      const existing = db.prepare(`SELECT id FROM coupons WHERE code = ?`).get(normalized);
      if (!existing) {
        db.prepare(
          `INSERT INTO coupons (code, label, benefit_type, max_uses, uses_count, is_active, created_at)
           VALUES (?, ?, 'lifetime', NULL, 0, 1, ?)`
        ).run(normalized, 'Env Bootstrap Lifetime Coupon', new Date().toISOString());
      }
    }
  }

  return {
    close() {
      db.close();
    },

    getUserById(userId) {
      return getUserJoinedById(userId);
    },

    getUserPayments(userId, limit = 10) {
      const rows = db
        .prepare(
          `SELECT * FROM payment_requests
           WHERE user_id = ?
           ORDER BY id DESC
           LIMIT ?`
        )
        .all(userId, limit);
      return rows.map(formatPaymentRow);
    },

    getUserRedeemedCoupons(userId, limit = 20) {
      const rows = db
        .prepare(
          `SELECT r.id, r.benefit_type, r.granted_days, r.redeemed_at, c.code, c.label
           FROM coupon_redemptions r
           JOIN coupons c ON c.id = r.coupon_id
           WHERE r.user_id = ?
           ORDER BY r.id DESC
           LIMIT ?`
        )
        .all(userId, limit);
      return rows.map((row) => ({
        id: row.id,
        code: row.code,
        label: row.label || '',
        benefitType: row.benefit_type,
        benefitLabel: (COUPON_BENEFITS[row.benefit_type] || COUPON_BENEFITS.days_30).label,
        grantedDays: row.granted_days ?? null,
        redeemedAt: row.redeemed_at,
      }));
    },

    registerUser({ email, password, name }) {
      const normEmail = normalizeEmail(email);
      if (!normEmail) {
        return { error: 'Please enter a valid email address.', status: 400 };
      }

      return withTransaction(() => {
        const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(normEmail);
        if (existing) {
          return { error: 'An account with this email already exists. Please sign in.', status: 409 };
        }

        const nowIso = new Date().toISOString();
        const passwordHash = hashPassword(password);
        const safeName = safeText(name, 60);

        const pre = db
          .prepare(`SELECT email, duration_days, is_lifetime, note FROM preapproved_emails WHERE email = ?`)
          .get(normEmail);

        let planStatus = 'free';
        let planStartedAt = null;
        let expiresAt = null;
        let isLifetime = 0;

        if (pre) {
          planStartedAt = nowIso;
          if (pre.is_lifetime) {
            isLifetime = 1;
            planStatus = 'lifetime';
          } else {
            const days =
              Number(pre.duration_days) > 0 ? Number(pre.duration_days) : config.planDurationDays;
            planStatus = 'active';
            expiresAt = new Date(Date.now() + days * DAY_MS).toISOString();
          }
          db.prepare(`DELETE FROM preapproved_emails WHERE email = ?`).run(normEmail);
        }

        const info = db
          .prepare(
            `INSERT INTO users
             (email, password_hash, name, plan_status, plan_started_at, expires_at, is_lifetime, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            normEmail,
            passwordHash,
            safeName,
            planStatus,
            planStartedAt,
            expiresAt,
            isLifetime,
            nowIso,
            nowIso
          );

        const userRow = getUserJoinedById(Number(info.lastInsertRowid));
        addAudit(
          `user:${userRow.id}`,
          pre ? 'register_preapproved' : 'register',
          normEmail,
          pre ? (pre.is_lifetime ? 'Lifetime pre-approved' : `Auto-activated ${pre.duration_days} days`) : ''
        );

        return { userRow };
      });
    },

    authenticateUser({ email, password }) {
      const normEmail = normalizeEmail(email);
      if (!normEmail) {
        return { error: 'Please enter a valid email address.', status: 400 };
      }
      const userRow = getUserJoinedByEmail(normEmail);
      if (!userRow || !verifyPassword(password, userRow.password_hash)) {
        return { error: 'Invalid email or password.', status: 401 };
      }
      return { userRow };
    },

    submitPaymentRequest({ userId, utr, payerName, payerUpi, notes }) {
      const normUtr = normalizeUtr(utr);
      if (!normUtr) {
        return {
          error: 'Please enter a valid 6-40 character UPI Transaction / UTR ID.',
          status: 400,
        };
      }

      return withTransaction(() => {
        const user = getUserJoinedById(userId);
        if (!user) {
          return { error: 'User account not found.', status: 404 };
        }

        const pendingRow = db
          .prepare(`SELECT id, utr FROM payment_requests WHERE user_id = ? AND status = 'pending' LIMIT 1`)
          .get(userId);
        if (pendingRow) {
          return {
            error: `You already have a pending verification (UTR: ${pendingRow.utr}). Please wait for approval.`,
            status: 409,
          };
        }

        const dupUtr = db.prepare(`SELECT id FROM payment_requests WHERE utr = ?`).get(normUtr);
        if (dupUtr) {
          return {
            error: 'This UTR / Transaction ID has already been submitted.',
            status: 409,
          };
        }

        const nowIso = new Date().toISOString();
        const info = db
          .prepare(
            `INSERT INTO payment_requests
             (user_id, amount_inr, utr, payer_name, payer_upi, notes, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`
          )
          .run(
            userId,
            config.planPriceInr,
            normUtr,
            safeText(payerName, 80),
            safeText(payerUpi, 80),
            safeText(notes, 200),
            nowIso
          );

        const inserted = db
          .prepare(`SELECT * FROM payment_requests WHERE id = ?`)
          .get(Number(info.lastInsertRowid));
        addAudit(`user:${userId}`, 'payment_submit', normUtr, `INR ${config.planPriceInr}`);
        return { payment: formatPaymentRow(inserted) };
      });
    },

    redeemCoupon({ userId, rawCode }) {
      const normalized = normalizeCouponCode(rawCode);
      if (!normalized) {
        return { error: 'Please enter a valid coupon code (letters/numbers).', status: 400 };
      }

      return withTransaction(() => {
        const user = getUserJoinedById(userId);
        if (!user) {
          return { error: 'Please sign in first to apply a coupon code.', status: 401 };
        }
        if (user.is_lifetime || user.plan_status === 'lifetime') {
          return { error: 'Your account already has Lifetime All-Time Access!', status: 409 };
        }

        const coupon = db.prepare(`SELECT * FROM coupons WHERE code = ?`).get(normalized);
        if (!coupon || !coupon.is_active) {
          return { error: 'Invalid or disabled coupon code.', status: 400 };
        }

        if (coupon.max_uses != null && coupon.uses_count >= coupon.max_uses) {
          return { error: 'This coupon has reached its maximum redemption limit.', status: 409 };
        }

        const priorUse = db
          .prepare(`SELECT id FROM coupon_redemptions WHERE coupon_id = ? AND user_id = ?`)
          .get(coupon.id, userId);
        if (priorUse) {
          return { error: 'You have already redeemed this coupon on your account.', status: 409 };
        }

        const benefit = COUPON_BENEFITS[coupon.benefit_type];
        if (!benefit) {
          return { error: 'Invalid coupon configuration.', status: 500 };
        }

        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        let message = '';

        if (benefit.type === 'lifetime') {
          db.prepare(
            `UPDATE users
             SET is_lifetime = 1,
                 plan_status = 'lifetime',
                 plan_started_at = COALESCE(plan_started_at, ?),
                 updated_at = ?
             WHERE id = ?`
          ).run(nowIso, nowIso, userId);
          message = 'Coupon applied! Lifetime All-Time Access is now unlocked on your account.';
        } else {
          const existingExpiryMs = user.expires_at ? Date.parse(user.expires_at) : 0;
          const baseMs =
            user.plan_status === 'active' && Number.isFinite(existingExpiryMs) && existingExpiryMs > nowMs
              ? existingExpiryMs
              : nowMs;
          const newExpiresIso = new Date(baseMs + benefit.days * DAY_MS).toISOString();
          const startedIso =
            user.plan_status === 'active' && Number.isFinite(existingExpiryMs) && existingExpiryMs > nowMs
              ? user.plan_started_at || nowIso
              : nowIso;

          db.prepare(
            `UPDATE users
             SET plan_status = 'active', plan_started_at = ?, expires_at = ?, updated_at = ?
             WHERE id = ?`
          ).run(startedIso, newExpiresIso, nowIso, userId);
          message = `Coupon applied! +${benefit.days} free days added to your account.`;
        }

        db.prepare(
          `UPDATE coupons SET uses_count = uses_count + 1, last_used_at = ? WHERE id = ?`
        ).run(nowIso, coupon.id);

        db.prepare(
          `INSERT INTO coupon_redemptions (coupon_id, user_id, benefit_type, granted_days, redeemed_at)
           VALUES (?, ?, ?, ?, ?)`
        ).run(coupon.id, userId, benefit.type, benefit.days, nowIso);

        addAudit(
          `user:${userId}`,
          'coupon_redeem',
          coupon.code,
          `${user.email} -> ${benefit.label}`
        );

        return {
          message,
          coupon: formatCouponRow(db.prepare(`SELECT * FROM coupons WHERE id = ?`).get(coupon.id)),
          userRow: getUserJoinedById(userId),
        };
      });
    },

    approvePaymentRequest({ paymentId, durationDays, adminNote = '' }) {
      const id = Number(paymentId);
      if (!Number.isInteger(id) || id <= 0) {
        return { error: 'Invalid payment ID.', status: 400 };
      }

      const days =
        Number(durationDays) > 0 && Number(durationDays) <= 3650
          ? Number(durationDays)
          : config.planDurationDays;

      return withTransaction(() => {
        const payment = db.prepare(`SELECT * FROM payment_requests WHERE id = ?`).get(id);
        if (!payment) {
          return { error: 'Payment request not found.', status: 404 };
        }
        if (payment.status !== 'pending') {
          return {
            error: `Payment #${id} is already marked ${payment.status}.`,
            status: 409,
          };
        }

        const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(payment.user_id);
        if (!user) {
          return { error: 'Associated user not found.', status: 404 };
        }

        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const existingExpiryMs = user.expires_at ? Date.parse(user.expires_at) : 0;
        const baseMs =
          user.plan_status === 'active' && Number.isFinite(existingExpiryMs) && existingExpiryMs > nowMs
            ? existingExpiryMs
            : nowMs;

        const newExpiresIso = new Date(baseMs + days * DAY_MS).toISOString();
        const startedIso =
          user.plan_status === 'active' && Number.isFinite(existingExpiryMs) && existingExpiryMs > nowMs
            ? user.plan_started_at || nowIso
            : nowIso;

        db.prepare(
          `UPDATE payment_requests
           SET status = 'approved', admin_note = ?, reviewed_at = ?
           WHERE id = ?`
        ).run(safeText(adminNote, 200), nowIso, id);

        db.prepare(
          `UPDATE users
           SET plan_status = 'active', plan_started_at = ?, expires_at = ?, updated_at = ?
           WHERE id = ?`
        ).run(startedIso, newExpiresIso, nowIso, user.id);

        addAudit(
          'admin',
          'payment_approve',
          user.email,
          `Payment #${id} UTR=${payment.utr}, +${days} days until ${newExpiresIso}`
        );

        return {
          payment: formatPaymentRow(
            db.prepare(`SELECT * FROM payment_requests WHERE id = ?`).get(id)
          ),
          user: computeUserEntitlement(getUserJoinedById(user.id)).user,
        };
      });
    },

    rejectPaymentRequest({ paymentId, adminNote = '' }) {
      const id = Number(paymentId);
      if (!Number.isInteger(id) || id <= 0) {
        return { error: 'Invalid payment ID.', status: 400 };
      }

      return withTransaction(() => {
        const payment = db.prepare(`SELECT * FROM payment_requests WHERE id = ?`).get(id);
        if (!payment) {
          return { error: 'Payment request not found.', status: 404 };
        }
        if (payment.status !== 'pending') {
          return {
            error: `Payment #${id} is already marked ${payment.status}.`,
            status: 409,
          };
        }

        const nowIso = new Date().toISOString();
        db.prepare(
          `UPDATE payment_requests
           SET status = 'rejected', admin_note = ?, reviewed_at = ?
           WHERE id = ?`
        ).run(safeText(adminNote, 200) || 'Payment could not be matched to bank statement.', nowIso, id);

        const user = db.prepare(`SELECT email FROM users WHERE id = ?`).get(payment.user_id);
        addAudit('admin', 'payment_reject', user?.email || String(payment.user_id), `UTR=${payment.utr}`);

        return {
          payment: formatPaymentRow(
            db.prepare(`SELECT * FROM payment_requests WHERE id = ?`).get(id)
          ),
        };
      });
    },

    activateEmailDirectly({ email, durationDays, isLifetime = false, note = '' }) {
      const normEmail = normalizeEmail(email);
      if (!normEmail) {
        return { error: 'Please enter a valid email address.', status: 400 };
      }

      const lifetimeFlag = Boolean(isLifetime);
      const days =
        Number(durationDays) > 0 && Number(durationDays) <= 3650
          ? Number(durationDays)
          : config.planDurationDays;

      return withTransaction(() => {
        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const user = db.prepare(`SELECT * FROM users WHERE email = ?`).get(normEmail);

        if (user) {
          if (lifetimeFlag) {
            db.prepare(
              `UPDATE users
               SET is_lifetime = 1, plan_status = 'lifetime', plan_started_at = COALESCE(plan_started_at, ?), updated_at = ?
               WHERE id = ?`
            ).run(nowIso, nowIso, user.id);
            addAudit('admin', 'activate_lifetime', normEmail, safeText(note, 100));
          } else {
            const existingExpiryMs = user.expires_at ? Date.parse(user.expires_at) : 0;
            const baseMs =
              user.plan_status === 'active' &&
              Number.isFinite(existingExpiryMs) &&
              existingExpiryMs > nowMs
                ? existingExpiryMs
                : nowMs;
            const newExpiresIso = new Date(baseMs + days * DAY_MS).toISOString();
            const startedIso =
              user.plan_status === 'active' &&
              Number.isFinite(existingExpiryMs) &&
              existingExpiryMs > nowMs
                ? user.plan_started_at || nowIso
                : nowIso;

            db.prepare(
              `UPDATE users
               SET plan_status = 'active', plan_started_at = ?, expires_at = ?, updated_at = ?
               WHERE id = ?`
            ).run(startedIso, newExpiresIso, nowIso, user.id);

            addAudit('admin', 'activate_email', normEmail, `+${days} days (${safeText(note, 100)})`);
          }

          return {
            mode: 'activated_user',
            user: computeUserEntitlement(getUserJoinedById(user.id)).user,
          };
        }

        db.prepare(
          `INSERT INTO preapproved_emails (email, duration_days, is_lifetime, note, created_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(email) DO UPDATE SET
             duration_days = excluded.duration_days,
             is_lifetime = excluded.is_lifetime,
             note = excluded.note,
             created_at = excluded.created_at`
        ).run(normEmail, days, lifetimeFlag ? 1 : 0, safeText(note, 160), nowIso);

        addAudit(
          'admin',
          'preapprove_email',
          normEmail,
          lifetimeFlag ? 'Lifetime waiting signup' : `${days} days waiting signup`
        );
        return {
          mode: 'preapproved_email',
          email: normEmail,
          durationDays: lifetimeFlag ? null : days,
          isLifetime: lifetimeFlag,
        };
      });
    },

    deactivateEmail({ email }) {
      const normEmail = normalizeEmail(email);
      if (!normEmail) {
        return { error: 'Please enter a valid email address.', status: 400 };
      }

      return withTransaction(() => {
        const user = db.prepare(`SELECT * FROM users WHERE email = ?`).get(normEmail);
        const nowIso = new Date().toISOString();
        let changed = false;

        if (user) {
          db.prepare(
            `UPDATE users
             SET plan_status = 'revoked', expires_at = NULL, is_lifetime = 0, is_dev = 0, dev_code_id = NULL, dev_code_hint = NULL, updated_at = ?
             WHERE id = ?`
          ).run(nowIso, user.id);
          changed = true;
        }

        const preDel = db.prepare(`DELETE FROM preapproved_emails WHERE email = ?`).run(normEmail);
        if (preDel.changes > 0) changed = true;

        if (!changed) {
          return { error: 'Email not found in users or pre-approved list.', status: 404 };
        }

        addAudit('admin', 'deactivate_email', normEmail, 'Access revoked');
        return { revoked: true, email: normEmail };
      });
    },

    createCoupon({ customCode, label, benefitType, maxUses }) {
      const benefit = COUPON_BENEFITS[benefitType];
      if (!benefit) {
        return { error: 'Benefit type must be lifetime, days_30, or days_365.', status: 400 };
      }

      const normalized = normalizeCouponCode(customCode);
      if (!normalized) {
        return {
          error: 'Coupon code must be 4-40 uppercase letters, numbers, - or _.',
          status: 400,
        };
      }

      let parsedMaxUses = null;
      if (maxUses !== undefined && maxUses !== null && String(maxUses).trim() !== '') {
        const n = Number(maxUses);
        if (!Number.isInteger(n) || n <= 0 || n > 1000000) {
          return { error: 'Max uses must be a positive whole number or blank for unlimited.', status: 400 };
        }
        parsedMaxUses = n;
      }

      const cleanLabel = safeText(label, 60) || benefit.label;
      const nowIso = new Date().toISOString();

      return withTransaction(() => {
        const dup = db.prepare(`SELECT id FROM coupons WHERE code = ?`).get(normalized);
        if (dup) {
          return { error: `Coupon "${normalized}" already exists.`, status: 409 };
        }

        const info = db
          .prepare(
            `INSERT INTO coupons (code, label, benefit_type, max_uses, uses_count, is_active, created_at)
             VALUES (?, ?, ?, ?, 0, 1, ?)`
          )
          .run(normalized, cleanLabel, benefit.type, parsedMaxUses, nowIso);

        const row = db.prepare(`SELECT * FROM coupons WHERE id = ?`).get(Number(info.lastInsertRowid));
        addAudit(
          'admin',
          'coupon_create',
          normalized,
          `${benefit.label}${parsedMaxUses ? ` (max ${parsedMaxUses} uses)` : ' (unlimited)'}`
        );
        return { coupon: formatCouponRow(row, []) };
      });
    },

    toggleCoupon({ id, isActive }) {
      const couponId = Number(id);
      if (!Number.isInteger(couponId) || couponId <= 0) {
        return { error: 'Invalid coupon ID.', status: 400 };
      }

      return withTransaction(() => {
        const row = db.prepare(`SELECT * FROM coupons WHERE id = ?`).get(couponId);
        if (!row) {
          return { error: 'Coupon not found.', status: 404 };
        }
        const nextVal = isActive ? 1 : 0;
        db.prepare(`UPDATE coupons SET is_active = ? WHERE id = ?`).run(nextVal, couponId);
        addAudit('admin', nextVal ? 'coupon_enable' : 'coupon_disable', row.code, row.label);
        return {
          coupon: formatCouponRow(db.prepare(`SELECT * FROM coupons WHERE id = ?`).get(couponId)),
        };
      });
    },

    getAdminOverview() {
      const usersRows = db
        .prepare(
          `SELECT u.*, dc.is_active AS linked_dev_code_active
           FROM users u
           LEFT JOIN dev_codes dc ON dc.id = u.dev_code_id
           ORDER BY u.id DESC
           LIMIT 300`
        )
        .all();

      const users = usersRows.map((row) => computeUserEntitlement(row).user);

      const paymentRows = db
        .prepare(
          `SELECT p.*, u.email AS user_email, u.name AS user_name, u.expires_at AS user_expires_at
           FROM payment_requests p
           JOIN users u ON u.id = p.user_id
           ORDER BY CASE WHEN p.status = 'pending' THEN 0 ELSE 1 END, p.id DESC
           LIMIT 300`
        )
        .all();

      const preapprovedEmails = db
        .prepare(
          `SELECT email, duration_days AS durationDays, is_lifetime AS isLifetime, note, created_at AS createdAt
           FROM preapproved_emails
           ORDER BY created_at DESC`
        )
        .all()
        .map((r) => ({ ...r, isLifetime: Boolean(r.isLifetime) }));

      const couponRows = db.prepare(`SELECT * FROM coupons ORDER BY id DESC`).all();
      const redemptionRows = db
        .prepare(
          `SELECT r.coupon_id, r.redeemed_at, r.benefit_type, r.granted_days, u.email AS user_email, u.name AS user_name
           FROM coupon_redemptions r
           JOIN users u ON u.id = r.user_id
           ORDER BY r.id DESC
           LIMIT 1000`
        )
        .all();

      const redemptionsByCoupon = new Map();
      for (const r of redemptionRows) {
        if (!redemptionsByCoupon.has(r.coupon_id)) {
          redemptionsByCoupon.set(r.coupon_id, []);
        }
        redemptionsByCoupon.get(r.coupon_id).push({
          userEmail: r.user_email,
          userName: r.user_name || '',
          redeemedAt: r.redeemed_at,
        });
      }

      const coupons = couponRows.map((c) =>
        formatCouponRow(c, redemptionsByCoupon.get(c.id) || [])
      );

      const auditLogs = db
        .prepare(
          `SELECT id, actor, action, target, details, created_at AS createdAt
           FROM audit_logs
           ORDER BY id DESC
           LIMIT 60`
        )
        .all();

      const approvedStats = db
        .prepare(
          `SELECT COALESCE(SUM(amount_inr), 0) AS totalInr, COUNT(*) AS countApproved
           FROM payment_requests
           WHERE status = 'approved'`
        )
        .get();

      const stats = {
        totalUsers: users.length,
        activeUsers: users.filter(
          (u) => u.effectiveStatus === 'active' || u.effectiveStatus === 'lifetime'
        ).length,
        lifetimeUsers: users.filter((u) => u.effectiveStatus === 'lifetime').length,
        pendingPayments: paymentRows.filter((p) => p.status === 'pending').length,
        totalApprovedInr: Number(approvedStats?.totalInr || 0),
        totalApprovedCount: Number(approvedStats?.countApproved || 0),
        activeCoupons: coupons.filter((c) => c.isActive).length,
        totalCouponRedemptions: redemptionRows.length,
        preapprovedCount: preapprovedEmails.length,
      };

      return {
        stats,
        payments: paymentRows.map(formatPaymentRow),
        users,
        preapprovedEmails,
        coupons,
        auditLogs,
      };
    },
  };
}
