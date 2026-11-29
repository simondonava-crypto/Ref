'use strict';
/* Passwords (scrypt), sessions and login throttling. */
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

const sha = t => crypto.createHash('sha256').update(t).digest('hex');
function createSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  q('INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)').run(sha(token), userId, Date.now() + SESSION_HOURS * 3600e3);
  return token;
}
function sessionUser(token) {
  if (!token) return null;
  return q(`SELECT u.id, u.email, u.name, u.role, u.ref, u.must_change, s.token AS session
            FROM sessions s JOIN users u ON u.id = s.user_id
            WHERE s.token = ? AND s.expires > ? AND u.active = 1`).get(sha(token), Date.now()) || null;
}
function endSession(token) { if (token) q('DELETE FROM sessions WHERE token = ?').run(sha(token)); }
/* Signs a user out everywhere, except optionally the session they are using now (already hashed). */
function endUserSessions(userId, keepHashed) {
  q('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(userId, keepHashed || '');
}
function purgeExpired() { q('DELETE FROM sessions WHERE expires <= ?').run(Date.now()); }

/* At most 5 failed logins per account and IP, and 30 per IP, in 15 minutes. */
const WINDOW = 15 * 60e3;
const fails = new Map();
function hits(key) {
  const f = fails.get(key);
  if (!f || f.until < Date.now()) return 0;
  return f.count;
}
const locked = (ip, email) => hits(ip + '|' + email) >= 5 || hits(ip) >= 30;
function failed(ip, email) {
  for (const key of [ip + '|' + email, ip]) {
    const f = fails.get(key);
    if (!f || f.until < Date.now()) fails.set(key, { count: 1, until: Date.now() + WINDOW });
    else f.count++;
  }
}
function succeeded(ip, email) { fails.delete(ip + '|' + email); }
setInterval(() => { for (const [k, f] of fails) if (f.until < Date.now()) fails.delete(k); }, WINDOW).unref();

module.exports = { hashPassword, verifyPassword, dummyHash, tempPassword, createSession, sessionUser, endSession, endUserSessions, purgeExpired, locked, failed, succeeded, SESSION_HOURS };
