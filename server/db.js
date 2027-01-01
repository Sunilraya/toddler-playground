import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  hashDevCode,
  maskDevCode,
  hashPassword,
  verifyPassword,
  normalizeEmail,
  normalizeUtr,
  normalizeDevCode,
  safeText,
} from './security.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Compute entitlement fields from a raw users row (and optional active dev-code join).
 */
export function computeUserEntitlement(userRow) {
  if (!userRow) {
    return {
      authenticated: false,
      hasFullAccess: false,
      isDev: false,
      user: null,
    };
  }

  const now = Date.now();
  const expiresMs = userRow.expires_at ? Date.parse(userRow.expires_at) : 0;
  const isSubscriptionActive =
    userRow.plan_status === 'active' && Number.isFinite(expiresMs) && expiresMs > now;

  const devFlag = Boolean(userRow.is_dev);
  const devCodeStillActive =
    userRow.dev_code_id == null ? true : Boolean(userRow.linked_dev_code_active);
  const isDev = devFlag && devCodeStillActive;

  const hasFullAccess = isDev || isSubscriptionActive;
  const daysRemaining = isSubscriptionActive
    ? Math.max(1, Math.ceil((expiresMs - now) / DAY_MS))
    : 0;

  let effectiveStatus = userRow.plan_status || 'free';
  if (isDev && !isSubscriptionActive) {
    effectiveStatus = 'developer';
  } else if (isSubscriptionActive) {
    effectiveStatus = 'active';
  } else if (userRow.plan_status === 'active' && expiresMs > 0 && expiresMs <= now) {
    effectiveStatus = 'expired';
  }

  return {
    authenticated: true,
    hasFullAccess,
    isDev,
    user: {
      id: userRow.id,
      email: userRow.email,
      name: userRow.name || '',
      planStatus: userRow.plan_status,
      effectiveStatus,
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

/**
 * Initialize SQLite database, schema, and transactional data operations.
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
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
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
    CREATE INDEX IF NOT EXISTS idx_audit_created
      ON audit_logs(id DESC);
  `);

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
        // Ignore rollback failure when transaction is already closed.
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

  // Seed default DEV_ACCESS_CODE from env cleanly on boot (idempotent).
  if (config.devAccessCode) {
    const normalized = normalizeDevCode(config.devAccessCode);
    if (normalized) {
      const hash = hashDevCode(normalized);
      const hint = maskDevCode(normalized);
      const existing = db.prepare(`SELECT id FROM dev_codes WHERE code_hash = ?`).get(hash);
      if (!existing) {
        db.prepare(
          `INSERT INTO dev_codes (label, code_hint, code_hash, is_active, uses_count, created_at)
           VALUES (?, ?, ?, 1, 0, ?)`
        ).run('Primary Env Developer Code', hint, hash, new Date().toISOString());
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

    getDevCodeById(codeId) {
      return db
        .prepare(`SELECT id, label, code_hint, is_active, uses_count, last_used_at, created_at FROM dev_codes WHERE id = ?`)
        .get(codeId);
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

        // Apply pre-approved email entitlement immediately if admin activated it beforehand.
        const pre = db
          .prepare(`SELECT email, duration_days, note FROM preapproved_emails WHERE email = ?`)
          .get(normEmail);

        let planStatus = 'free';
        let planStartedAt = null;
        let expiresAt = null;
        if (pre) {
          const days = Number(pre.duration_days) > 0 ? Number(pre.duration_days) : config.planDurationDays;
          planStatus = 'active';
          planStartedAt = nowIso;
          expiresAt = new Date(Date.now() + days * DAY_MS).toISOString();
          db.prepare(`DELETE FROM preapproved_emails WHERE email = ?`).run(normEmail);
        }

        const info = db
          .prepare(
            `INSERT INTO users
             (email, password_hash, name, plan_status, plan_started_at, expires_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(normEmail, passwordHash, safeName, planStatus, planStartedAt, expiresAt, nowIso, nowIso);

        const userRow = getUserJoinedById(Number(info.lastInsertRowid));
        addAudit(
          `user:${userRow.id}`,
          pre ? 'register_preapproved' : 'register',
          normEmail,
          pre ? `Auto-activated for ${pre.duration_days} days` : ''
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

    redeemDevCode({ rawCode, userId = null }) {
      const normalized = normalizeDevCode(rawCode);
      if (!normalized) {
        return { error: 'Please enter a valid developer testing code.', status: 400 };
      }

      const codeHash = hashDevCode(normalized);
      return withTransaction(() => {
        const devCode = db
          .prepare(`SELECT * FROM dev_codes WHERE code_hash = ?`)
          .get(codeHash);

        if (!devCode || !devCode.is_active) {
          return { error: 'Invalid or disabled developer code.', status: 401 };
        }

        const nowIso = new Date().toISOString();
        db.prepare(
          `UPDATE dev_codes
           SET uses_count = uses_count + 1, last_used_at = ?
           WHERE id = ?`
        ).run(nowIso, devCode.id);

        if (userId) {
          db.prepare(
            `UPDATE users
             SET is_dev = 1, dev_code_id = ?, dev_code_hint = ?, updated_at = ?
             WHERE id = ?`
          ).run(devCode.id, devCode.code_hint, nowIso, userId);
        }

        addAudit(
          userId ? `user:${userId}` : 'guest',
          'redeem_dev_code',
          devCode.code_hint,
          devCode.label
        );

        return {
          devCode: {
            id: devCode.id,
            label: devCode.label,
            codeHint: devCode.code_hint,
          },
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

    activateEmailDirectly({ email, durationDays, note = '' }) {
      const normEmail = normalizeEmail(email);
      if (!normEmail) {
        return { error: 'Please enter a valid email address.', status: 400 };
      }

      const days =
        Number(durationDays) > 0 && Number(durationDays) <= 3650
          ? Number(durationDays)
          : config.planDurationDays;

      return withTransaction(() => {
        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const user = db.prepare(`SELECT * FROM users WHERE email = ?`).get(normEmail);

        if (user) {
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
          return {
            mode: 'activated_user',
            user: computeUserEntitlement(getUserJoinedById(user.id)).user,
          };
        }

        db.prepare(
          `INSERT INTO preapproved_emails (email, duration_days, note, created_at)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(email) DO UPDATE SET
             duration_days = excluded.duration_days,
             note = excluded.note,
             created_at = excluded.created_at`
        ).run(normEmail, days, safeText(note, 160), nowIso);

        addAudit('admin', 'preapprove_email', normEmail, `${days} days waiting signup`);
        return {
          mode: 'preapproved_email',
          email: normEmail,
          durationDays: days,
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
             SET plan_status = 'revoked', expires_at = NULL, is_dev = 0, dev_code_id = NULL, dev_code_hint = NULL, updated_at = ?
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

    createDevCode({ label, customCode }) {
      const cleanLabel = safeText(label, 60) || 'Developer Testing Code';
      const normalized = normalizeDevCode(customCode);
      if (!normalized) {
        return { error: 'Developer code must be 6-48 uppercase letters, digits, - or _.', status: 400 };
      }

      const codeHash = hashDevCode(normalized);
      const codeHint = maskDevCode(normalized);
      const nowIso = new Date().toISOString();

      return withTransaction(() => {
        const dup = db.prepare(`SELECT id FROM dev_codes WHERE code_hash = ?`).get(codeHash);
        if (dup) {
          return { error: 'That developer code already exists.', status: 409 };
        }

        const info = db
          .prepare(
            `INSERT INTO dev_codes (label, code_hint, code_hash, is_active, uses_count, created_at)
             VALUES (?, ?, ?, 1, 0, ?)`
          )
          .run(cleanLabel, codeHint, codeHash, nowIso);

        const row = this.getDevCodeById(Number(info.lastInsertRowid));
        addAudit('admin', 'dev_code_create', codeHint, cleanLabel);
        return { code: normalized, devCode: row };
      });
    },

    toggleDevCode({ id, isActive }) {
      const codeId = Number(id);
      if (!Number.isInteger(codeId) || codeId <= 0) {
        return { error: 'Invalid developer code ID.', status: 400 };
      }

      return withTransaction(() => {
        const row = db.prepare(`SELECT * FROM dev_codes WHERE id = ?`).get(codeId);
        if (!row) {
          return { error: 'Developer code not found.', status: 404 };
        }
        const nextVal = isActive ? 1 : 0;
        db.prepare(`UPDATE dev_codes SET is_active = ? WHERE id = ?`).run(nextVal, codeId);
        addAudit('admin', nextVal ? 'dev_code_enable' : 'dev_code_disable', row.code_hint, row.label);
        return {
          devCode: {
            id: row.id,
            label: row.label,
            codeHint: row.code_hint,
            isActive: Boolean(nextVal),
            usesCount: row.uses_count,
            lastUsedAt: row.last_used_at,
            createdAt: row.created_at,
          },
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
        .prepare(`SELECT email, duration_days AS durationDays, note, created_at AS createdAt FROM preapproved_emails ORDER BY created_at DESC`)
        .all();

      const devCodes = db
        .prepare(
          `SELECT id, label, code_hint AS codeHint, is_active AS isActive, uses_count AS usesCount, last_used_at AS lastUsedAt, created_at AS createdAt
           FROM dev_codes
           ORDER BY id DESC`
        )
        .all()
        .map((c) => ({ ...c, isActive: Boolean(c.isActive) }));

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
        activeUsers: users.filter((u) => u.effectiveStatus === 'active').length,
        pendingPayments: paymentRows.filter((p) => p.status === 'pending').length,
        totalApprovedInr: Number(approvedStats?.totalInr || 0),
        totalApprovedCount: Number(approvedStats?.countApproved || 0),
        activeDevCodes: devCodes.filter((d) => d.isActive).length,
        preapprovedCount: preapprovedEmails.length,
      };

      return {
        stats,
        payments: paymentRows.map(formatPaymentRow),
        users,
        preapprovedEmails,
        devCodes,
        auditLogs,
      };
    },
  };
}
