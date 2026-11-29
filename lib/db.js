'use strict';
/* SQLite database (built into Node.js 22.5+). One file per installation: data/clairsuivi.db */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, 'clairsuivi.db'));

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('customer', 'staff', 'admin')),
    pass TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    must_change INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    expires INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY,
    ref TEXT NOT NULL UNIQUE,
    customer_id INTEGER NOT NULL REFERENCES users(id),
    label TEXT NOT NULL,
    date TEXT NOT NULL,
    amount INTEGER NOT NULL CHECK (amount > 0),
    currency TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS claims (
    id INTEGER PRIMARY KEY,
    tx_id INTEGER NOT NULL UNIQUE REFERENCES transactions(id),
    reason TEXT NOT NULL,
    details TEXT NOT NULL,
    claimed INTEGER NOT NULL CHECK (claimed > 0),
    agreed INTEGER,
    status TEXT NOT NULL,
    verified_by INTEGER REFERENCES users(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY,
    claim_id INTEGER REFERENCES claims(id),
    actor INTEGER NOT NULL REFERENCES users(id),
    action TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS events_claim ON events(claim_id);
  CREATE INDEX IF NOT EXISTS tx_customer ON transactions(customer_id);
`);

/* ---------- Upgrades for databases created by earlier versions ---------- */
const columns = table => db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
if (!columns('users').includes('phone')) db.exec('ALTER TABLE users ADD COLUMN phone TEXT');
if (!columns('claims').includes('code')) db.exec('ALTER TABLE claims ADD COLUMN code TEXT');
/* approved = 0: a customer who signed up alone, waiting for an admin to check and approve the account. */
if (!columns('users').includes('approved')) db.exec('ALTER TABLE users ADD COLUMN approved INTEGER NOT NULL DEFAULT 1');
/* Country of the customer: CM (Cameroon) or FR (France), chosen at sign-up or taken from the phone prefix. */
if (!columns('users').includes('country')) db.exec('ALTER TABLE users ADD COLUMN country TEXT');
db.exec(`UPDATE users SET country = CASE WHEN phone LIKE '+237%' THEN 'CM' WHEN phone LIKE '+33%' THEN 'FR' END
         WHERE country IS NULL AND phone IS NOT NULL`);
/* How the refund was paid (chosen by the person who marks it refunded) and the payment system's reference. */
if (!columns('claims').includes('payout_method')) db.exec('ALTER TABLE claims ADD COLUMN payout_method TEXT');
if (!columns('claims').includes('payout_ref')) db.exec('ALTER TABLE claims ADD COLUMN payout_ref TEXT');
/* How the customer paid (cash, MTN MoMo...) and when the entry was last corrected (old values are in the log). */
if (!columns('transactions').includes('method')) db.exec('ALTER TABLE transactions ADD COLUMN method TEXT');
/* What the money received was: a payment, or a deposit the customer left with the company. */
if (!columns('transactions').includes('kind')) db.exec("ALTER TABLE transactions ADD COLUMN kind TEXT NOT NULL DEFAULT 'payment'");
if (!columns('transactions').includes('corrected_at')) db.exec('ALTER TABLE transactions ADD COLUMN corrected_at TEXT');
/* Customer number given by the admin with the account: CLI-000001. */
if (!columns('users').includes('ref')) db.exec('ALTER TABLE users ADD COLUMN ref TEXT');
db.exec(`UPDATE users SET ref = 'CLI-' || substr('000000' || id, -6) WHERE role = 'customer' AND ref IS NULL`);
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS users_ref ON users(ref)');
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS claims_code ON claims(code)');
/* The 5 old steps become the 4 current stages. */
for (const [from, to] of [['received', 'pending'], ['review', 'processing'], ['verified', 'verification'], ['approved', 'verification']]) {
  db.prepare('UPDATE claims SET status = ? WHERE status = ?').run(to, from);
  db.prepare('UPDATE events SET action = ? WHERE action = ? AND claim_id IS NOT NULL').run(to, from);
}

/* Tracking code such as K7M4-Q9XT: 8 characters without look-alikes (0/O, 1/I/L). */
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function newCode() {
  for (;;) {
    let s = '';
    for (let i = 0; i < 8; i++) s += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
    const code = s.slice(0, 4) + '-' + s.slice(4);
    if (!db.prepare('SELECT 1 FROM claims WHERE code = ?').get(code)) return code;
  }
}
/* "k7m4 q9xt", "K7M4Q9XT" -> "K7M4-Q9XT", or '' if it cannot be a code. */
function normalizeCode(v) {
  const s = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length === 8 ? s.slice(0, 4) + '-' + s.slice(4) : '';
}
for (const { id } of db.prepare('SELECT id FROM claims WHERE code IS NULL').all()) {
  db.prepare('UPDATE claims SET code = ? WHERE id = ?').run(newCode(), id);
}

const cache = new Map();
/* Cached prepared statement. Always pass user values as parameters, never inside the SQL text. */
function q(sql) {
  if (!cache.has(sql)) cache.set(sql, db.prepare(sql));
  return cache.get(sql);
}
/* Runs fn inside one database transaction: everything is saved, or nothing. */
function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

module.exports = { db, q, tx, newCode, normalizeCode };
