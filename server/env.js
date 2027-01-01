import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let fallbackSessionSecret = null;

/**
 * Parse a lightweight .env file without mutating existing process.env keys.
 */
export function loadDotEnvFile(envFilePath = path.join(__dirname, '.env')) {
  let raw = '';
  try {
    if (!fs.existsSync(envFilePath)) {
      return {};
    }
    raw = fs.readFileSync(envFilePath, 'utf8');
  } catch (err) {
    console.error(`[env] Failed to read ${envFilePath}: ${err.message}`);
    return {};
  }

  const parsed = {};
  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }

    parsed[key] = value;
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
  return parsed;
}

function getEphemeralSecret() {
  if (!fallbackSessionSecret) {
    fallbackSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return fallbackSessionSecret;
}

/**
 * Build runtime server configuration from environment variables plus optional overrides.
 */
export function loadServerConfig(overrides = {}) {
  loadDotEnvFile();

  const merged = { ...process.env, ...overrides };

  const portNum = Number(merged.PORT ?? 4000);
  const priceNum = Number(merged.PLAN_PRICE_INR ?? 99);
  const durationNum = Number(merged.PLAN_DURATION_DAYS ?? 30);
  const ttlNum = Number(merged.SESSION_TTL_DAYS ?? 35);

  const rawDbPath = String(merged.DB_PATH || path.join('data', 'toddler.db')).trim();
  const dbPath =
    rawDbPath === ':memory:' || path.isAbsolute(rawDbPath)
      ? rawDbPath
      : path.resolve(__dirname, rawDbPath);

  const sessionSecret = String(merged.SESSION_SECRET || '').trim() || getEphemeralSecret();
  if (!String(merged.SESSION_SECRET || '').trim() && !overrides.SESSION_SECRET) {
    console.warn('[env] SESSION_SECRET is not set; using ephemeral secret (sessions reset on restart).');
  }

  return {
    host: String(merged.HOST || '127.0.0.1').trim(),
    port: Number.isFinite(portNum) && portNum > 0 ? portNum : 4000,
    dbPath,
    sessionSecret,
    adminPassword: String(merged.ADMIN_PASSWORD || '').trim(),
    devAccessCode: String(merged.DEV_ACCESS_CODE || '').trim(),
    upiId: String(merged.UPI_ID || '9027717308@kotak').trim(),
    upiPayeeName: String(
      merged.UPI_PAYEE_NAME || 'Career Sprint Labs IT Solutions Private Limited'
    ).trim(),
    planPriceInr: Number.isFinite(priceNum) && priceNum > 0 ? priceNum : 99,
    planDurationDays: Number.isFinite(durationNum) && durationNum > 0 ? durationNum : 30,
    sessionTtlDays: Number.isFinite(ttlNum) && ttlNum > 0 ? ttlNum : 35,
    cookieSecure: String(merged.COOKIE_SECURE || 'auto').trim().toLowerCase(),
  };
}
