'use strict';
/* Passwords (scrypt), sessions and login throttling. Everything is kept in the database,
   so it works the same when several copies of the server run at once (Vercel). */
const crypto = require('node:crypto');
const { q } = require('./db');

const SESSION_HOURS = 12;
const N = 16384, R = 8, P = 1, KEYLEN = 64;

function scrypt(pw, salt) {
  return new Promise((ok, bad) => crypto.scrypt(pw, salt, KEYLEN, { N, r: R, p: P }, (e, k) => (e ? bad(e) : ok(k))));
}
async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(pw, salt);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}
async function verifyPassword(pw, stored) {
  const [kind, salt, hash] = String(stored).split('$');
  if (kind !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const key = await scrypt(String(pw), Buffer.from(salt, 'base64'));
  return key.length === expected.length && crypto.timingSafeEqual(key, expected);
}
/* Used when the email is unknown, so a login takes the same time either way. */
let dummy = null;
async function dummyHash() { return dummy || (dummy = await hashPassword(crypto.randomBytes(12).toString('hex'))); }

/* Readable temporary password: no 0/O, 1/l/I. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
function tempPassword(len = 14) {
  let s = '';
  for (let i = 0; i < len; i++) s += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return s;
}

/* Only a hash of the session token is stored: a copy of the database does not let anyone sign in. */
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await q('INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)').run(sha(token), userId, Date.now() + SESSION_HOURS * 3600e3);
  return token;
}
async function sessionUser(token) {
  if (!token) return null;
  return (await q(`SELECT u.id, u.email, u.name, u.role, u.ref, u.must_change, s.token AS session
                   FROM sessions s JOIN users u ON u.id = s.user_id
                   WHERE s.token = ? AND s.expires > ? AND u.active = 1`).get(sha(token), Date.now())) || null;
}
async function endSession(token) { if (token) await q('DELETE FROM sessions WHERE token = ?').run(sha(token)); }
/* Signs a user out everywhere, except optionally the session they are using now (already hashed). */
async function endUserSessions(userId, keepHashed) {
  await q('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(userId, keepHashed || '');
}
/* Clears expired sessions and attempt counters. Called now and then (at sign-in). */
async function purgeExpired() {
  await q('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
  await q('DELETE FROM attempts WHERE until < ?').run(Date.now());
}

/* At most 5 failed logins per account and IP, and 30 per IP, in 15 minutes. */
const WINDOW = 15 * 60e3;
async function hits(key) {
  const f = await q('SELECT hits, until FROM attempts WHERE key = ?').get(key);
  return !f || f.until < Date.now() ? 0 : f.hits;
}
async function locked(ip, email) { return (await hits(ip + '|' + email)) >= 5 || (await hits(ip)) >= 30; }
async function failed(ip, email) {
  const t = Date.now();
  for (const key of [ip + '|' + email, ip]) {
    await q(`INSERT INTO attempts (key, hits, until) VALUES (?, 1, ?)
             ON CONFLICT (key) DO UPDATE SET
               hits = CASE WHEN attempts.until < ? THEN 1 ELSE attempts.hits + 1 END,
               until = CASE WHEN attempts.until < ? THEN excluded.until ELSE attempts.until END`).run(key, t + WINDOW, t, t);
  }
}
async function succeeded(ip, email) { await q('DELETE FROM attempts WHERE key = ?').run(ip + '|' + email); }

module.exports = { hashPassword, verifyPassword, dummyHash, tempPassword, createSession, sessionUser, endSession, endUserSessions, purgeExpired, locked, failed, succeeded, SESSION_HOURS, sha };
