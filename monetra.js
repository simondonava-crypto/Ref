'use strict';
/* Monetra server: the JSON API under /api (and, on a PC or a classic host, the site from public/).
   Every rule (who may see or change what, amount limits, two-person approval) is checked here.
   - `npm start` runs it as a normal server. (Not named server.js: Vercel would treat that name as a whole web server.)
   - On Vercel, api/index.js hands each API request to `handler` below; Vercel serves public/ itself. */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { q, tx, ready, newCode, normalizeCode } = require('./lib/db');
const auth = require('./lib/auth');
const money = require('./lib/money');
const { parseCsv } = require('./lib/csv');

/* On a hosting platform (Vercel, Render, Railway, Fly.io, Heroku, Koyeb, Google Cloud Run, or HOSTED=1) the site sits
   behind the platform's HTTPS proxy: listen on every interface, send secure cookies and trust the proxy's
   address header. On a PC it only listens to that PC. Each variable can still be set by hand. */
const env = process.env;
const ON_HOST = env.HOSTED === '1' || !!(env.VERCEL || env.RENDER || env.RAILWAY_ENVIRONMENT || env.FLY_APP_NAME || env.DYNO || env.KOYEB_APP_NAME || env.K_SERVICE);
const flag = (v, dflt) => (v === undefined || v === '' ? dflt : v === '1');
const PORT = Number(env.PORT) || 3000;
const HOST = env.HOST || (ON_HOST ? '0.0.0.0' : '127.0.0.1');
const SECURE = flag(env.COOKIE_SECURE, ON_HOST);
const TRUST_PROXY = flag(env.TRUST_PROXY, ON_HOST);
const PUBLIC = path.join(__dirname, 'public');

/* The 4 stages of a claim. A claim can also be rejected before it is refunded. */
const STEPS = ['pending', 'processing', 'verification', 'refunded'];
const DECIDERS = ['staff', 'admin'];
const REASONS = ['duplicate', 'failed', 'undelivered', 'fee', 'dispute'];
const ROLES = ['customer', 'staff', 'admin'];
const MAX_BODY = 2 * 1024 * 1024;
const now = () => new Date().toISOString();

class Fail extends Error {
  constructor(status, key, extra) { super(key); this.status = status; this.key = key; this.extra = extra; }
}
const fail = (status, key, extra) => { throw new Fail(status, key, extra); };
const text = (v, max) => (typeof v === 'string' ? v.trim() : '').slice(0, max);
const validEmail = e => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
/* Cameroon (+237, 9 digits starting with 2 or 6) or France (+33, 9 digits after the 0). Returns +237... / +33... or null. */
function normalizePhone(v) {
  const d = String(v || '').replace(/[\s.\-()]/g, '');
  let m = /^(?:(?:\+|00)237)?([26]\d{8})$/.exec(d);
  if (m) return '+237' + m[1];
  m = /^(?:(?:\+|00)33|0)([1-9]\d{8})$/.exec(d);
  return m ? '+33' + m[1] : null;
}
const countryOf = phone => (!phone ? null : phone.startsWith('+237') ? 'CM' : phone.startsWith('+33') ? 'FR' : null);
/* Ways a refund can be paid. The person who marks the claim refunded picks one and gives the reference. */
const PAYOUT_METHODS = ['mtn_momo', 'orange_money', 'bank', 'card', 'cash'];
const log = (actor, action, note, claimId) =>
  q('INSERT INTO events (claim_id, actor, action, note, at) VALUES (?, ?, ?, ?, ?)').run(claimId || null, actor, action, note || '', now());
const customerRef = id => 'CLI-' + String(id).padStart(6, '0');

/* Settings (company, contact, currencies), read in one query. */
const CURRENCY_CHOICES = ['XAF', 'EUR'];
async function loadSettings() {
  const s = {};
  for (const r of await q('SELECT key, value FROM settings').all()) s[r.key] = r.value;
  return s;
}
/* Currencies the admin can choose from. Settings decide which are in use and which is the default. */
const currencies = s => {
  const list = String(s.currencies || '').split(',').filter(c => CURRENCY_CHOICES.includes(c));
  return list.length ? list : CURRENCY_CHOICES.slice();
};
const defaultCurrency = s => { const list = currencies(s); return list.includes(s.currency) ? s.currency : list[0]; };

/* Money received from a customer is either a payment or a deposit. Both are real money handed over in cash, MoMo or at the bank. */
const TX_KINDS = ['payment', 'deposit'];
/* What checking transactions needs from the database, fetched once (a CSV can have thousands of lines). */
async function txContext(refs, emails) {
  const s = await loadSettings();
  const customers = new Map((await q("SELECT id, email FROM users WHERE role = 'customer' AND email = ANY(?)").all(emails)).map(r => [r.email, r.id]));
  const taken = new Set((await q('SELECT ref FROM transactions WHERE ref = ANY(?)').all(refs)).map(r => r.ref));
  return { customers, taken, seen: new Set(), curs: currencies(s), def: defaultCurrency(s) };
}
const cleanEmail = e => String(e || '').trim().toLowerCase();
/* Checks one transaction (from the form or a CSV line). Returns [error key, row values]. */
function checkTx({ ref, email, label, date, amount, currency, method, kind }, ctx) {
  ref = String(ref || '').trim(); label = String(label || '').trim(); date = String(date || '').trim();
  const cur = String(currency || '').trim().toUpperCase() || ctx.def;
  const how = String(method || '').trim().toLowerCase() || null;   // optional: cash, mtn_momo, orange_money, bank, card
  const type = String(kind || '').trim().toLowerCase() || 'payment';
  const custId = ctx.customers.get(cleanEmail(email));
  const minor = money.toMinor(amount, cur);
  const err = !ref || ref.length > 100 ? 'e_ref'
    : ctx.seen.has(ref) || ctx.taken.has(ref) ? 'e_dupRef'
    : !custId ? 'e_noCustomer'
    : !label || label.length > 200 ? 'e_label'
    : !/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date)) || date > now().slice(0, 10) ? 'e_date'
    : !ctx.curs.includes(cur) ? 'e_currency'
    : !minor ? 'e_amount'
    : how && !PAYOUT_METHODS.includes(how) ? 'e_txMethod'
    : !TX_KINDS.includes(type) ? 'e_txKind' : null;
  ctx.seen.add(ref);
  return [err, err ? null : [ref, custId, label, date, minor, cur, how, type]];
}
const TX_COLS = '(ref, customer_id, label, date, amount, currency, method, kind, created_at)';
/* Receipt number for a payment typed in without a reference (for example cash at the counter): REC-000042. */
async function receiptRef() {
  for (let n = (await q('SELECT COALESCE(MAX(id), 0) + 1 AS n FROM transactions').get()).n; ; n++) {
    const ref = 'REC-' + String(n).padStart(6, '0');
    if (!(await q('SELECT 1 FROM transactions WHERE ref = ?').get(ref))) return ref;
  }
}
const showAmount = (minor, cur) => { const d = money.decimals(cur); return (minor / 10 ** d).toFixed(d) + ' ' + cur; };

/* ---------- Claims ---------- */
const claimRef = id => 'CLM-' + String(id).padStart(6, '0');
const claimId = ref => { const m = /^CLM-(\d{1,9})$/.exec(ref); return m ? Number(m[1]) : 0; };
const isClosed = s => s === 'refunded' || s === 'rejected';
const nextStep = s => (isClosed(s) ? null : STEPS[STEPS.indexOf(s) + 1]);
const CLAIMS = `SELECT c.*, t.ref AS tx_ref, t.label, t.date, t.amount, t.currency, t.customer_id, u.name AS customer_name, u.phone AS customer_phone
                FROM claims c JOIN transactions t ON t.id = c.tx_id JOIN users u ON u.id = t.customer_id`;
function shapeClaim(r) {
  return {
    ref: claimRef(r.id), code: r.code, status: r.status, reason: r.reason, details: r.details, claimed: r.claimed, agreed: r.agreed,
    createdAt: r.created_at, updatedAt: r.updated_at, customer: r.customer_name, customerHasPhone: !!r.customer_phone,
    payout: r.payout_method ? { method: r.payout_method, ref: r.payout_ref } : null,
    tx: { ref: r.tx_ref, label: r.label, date: r.date, amount: r.amount, currency: r.currency }
  };
}
/* Customers only ever reach their own claims. */
async function findClaim(user, ref) {
  const r = await q(CLAIMS + ' WHERE c.id = ?').get(claimId(ref));
  if (!r || (user.role === 'customer' && r.customer_id !== user.id)) fail(404, 'e_notFound');
  return r;
}
const shapeEvent = e => ({ at: e.at, action: e.action, note: e.note, by: e.actor_name, claim: e.claim_id ? claimRef(e.claim_id) : null });

/* ---------- Routes: [method, path pattern, roles allowed (null = public), handler] ---------- */
const routes = [
  ['GET', /^\/api\/me$/, null, async ({ user }) => {
    const s = await loadSettings();
    return {
      user: user && { name: user.name, email: user.email, role: user.role, ref: user.ref || null, mustChange: !!user.must_change },
      settings: { company: s.company || '', contact: s.contact || '', currencies: currencies(s), currency: defaultCurrency(s), choices: CURRENCY_CHOICES }
    };
  }],

  ['POST', /^\/api\/login$/, null, async ({ body, ip, res }) => {
    const email = text(body.email, 254).toLowerCase();
    const pw = typeof body.password === 'string' ? body.password.slice(0, 200) : '';
    if (await auth.locked(ip, email)) fail(429, 'e_locked');
    const u = await q('SELECT * FROM users WHERE email = ?').get(email);
    const ok = await auth.verifyPassword(pw, u ? u.pass : await auth.dummyHash());
    if (!u || !ok) { await auth.failed(ip, email); fail(401, 'e_login'); }
    if (!u.approved) fail(403, 'e_pending');   // only said to someone who knows the password
    if (!u.active) { await auth.failed(ip, email); fail(401, 'e_login'); }
    await auth.succeeded(ip, email);
    await auth.purgeExpired();
    setCookie(res, await auth.createSession(u.id), auth.SESSION_HOURS * 3600);
    return { ok: true };
  }],

  ['POST', /^\/api\/logout$/, null, async ({ token, res }) => {
    await auth.endSession(token);
    setCookie(res, '', 0);
    return { ok: true };
  }],

  ['POST', /^\/api\/password$/, ROLES, async ({ user, body }) => {
    const cur = typeof body.current === 'string' ? body.current : '';
    const next = typeof body.next === 'string' ? body.next : '';
    const row = await q('SELECT pass FROM users WHERE id = ?').get(user.id);
    if (!(await auth.verifyPassword(cur, row.pass))) fail(400, 'e_pwWrong');
    if (next.length < 10 || next.length > 200) fail(400, 'e_pwShort');
    if (next === cur) fail(400, 'e_pwSame');
    const hash = await auth.hashPassword(next);
    await tx(async () => {
      await q('UPDATE users SET pass = ?, must_change = 0 WHERE id = ?').run(hash, user.id);
      await auth.endUserSessions(user.id, user.session);
      await log(user.id, 'password_changed');
    });
    return { ok: true };
  }],

  ['GET', /^\/api\/claims$/, ROLES, async ({ user }) => {
    const rows = user.role === 'customer'
      ? await q(CLAIMS + ' WHERE t.customer_id = ? ORDER BY c.id DESC').all(user.id)
      : await q(CLAIMS + ' ORDER BY c.id DESC').all();
    return { claims: rows.map(shapeClaim) };
  }],

  ['GET', /^\/api\/claims\/([\w-]+)$/, ROLES, async ({ user, params }) => {
    const r = await findClaim(user, params[0]);
    const events = (await q(`SELECT e.*, u.name AS actor_name FROM events e JOIN users u ON u.id = e.actor
                             WHERE e.claim_id = ? ORDER BY e.id`).all(r.id)).map(shapeEvent);
    return { claim: { ...shapeClaim(r), events, verifiedByMe: r.verified_by === user.id } };
  }],

  /* Payments that do not have a claim yet: a customer sees their own, the team sees everyone's. */
  ['GET', /^\/api\/open-transactions$/, ROLES, async ({ user }) => ({
    transactions: await q(`SELECT t.ref, t.label, t.date, t.amount, t.currency, u.name AS customer FROM transactions t JOIN users u ON u.id = t.customer_id
                           WHERE NOT EXISTS (SELECT 1 FROM claims c WHERE c.tx_id = t.id) AND u.active = 1
                           ${user.role === 'customer' ? 'AND t.customer_id = ?' : ''} ORDER BY t.date DESC`).all(...(user.role === 'customer' ? [user.id] : []))
  })],

  /* A customer files a claim for one of their payments, or the team files it on the customer's behalf.
     Either way the amount is capped at the recorded payment, and a tracking code is generated. */
  ['POST', /^\/api\/claims$/, ROLES, async ({ user, body }) => {
    const t = user.role === 'customer'
      ? await q('SELECT * FROM transactions WHERE ref = ? AND customer_id = ?').get(text(body.tx, 100), user.id)
      : await q('SELECT * FROM transactions WHERE ref = ?').get(text(body.tx, 100));
    if (!t || await q('SELECT 1 FROM claims WHERE tx_id = ?').get(t.id)) fail(400, 'e_tx');
    if (!REASONS.includes(body.reason)) fail(400, 'e_reason');
    const amount = money.toMinor(body.amount, t.currency);
    if (!amount || amount > t.amount) fail(400, 'e_amount');
    const details = text(body.details, 2000);
    if (!details) fail(400, 'e_details');
    const code = await newCode();
    const id = await tx(async () => {
      const at = now();
      const r = await q(`INSERT INTO claims (tx_id, reason, details, claimed, status, code, created_at, updated_at)
                         VALUES (?, ?, ?, ?, 'pending', ?, ?, ?) RETURNING id`).get(t.id, body.reason, details, amount, code, at, at);
      await log(user.id, 'pending', '', r.id);
      return r.id;
    });
    return { ref: claimRef(id), code };
  }],

  /* Moves a claim to the next stage. At "verification" the refund amount is fixed (never above the claim).
     The person who verified cannot also mark the claim as refunded. */
  ['POST', /^\/api\/claims\/([\w-]+)\/advance$/, DECIDERS, async ({ user, body, params }) => {
    const c = await findClaim(user, params[0]);
    const next = nextStep(c.status);
    if (!next) fail(409, 'e_state');
    if (next === 'refunded' && c.verified_by === user.id) fail(409, 'e_samePerson');
    let agreed = c.agreed, verifiedBy = c.verified_by, method = c.payout_method, payRef = c.payout_ref;
    if (next === 'verification') {
      agreed = money.toMinor(body.amount, c.currency);
      if (!agreed || agreed > c.claimed) fail(400, 'e_amount');
      verifiedBy = user.id;
    }
    if (next === 'refunded') {
      /* Recorded after the money was sent by the company's payment system: how, and its reference. */
      method = PAYOUT_METHODS.includes(body.method) ? body.method : null;
      payRef = text(body.payoutRef, 100);
      if (!method) fail(400, 'e_method');
      if (payRef.length < 3) fail(400, 'e_payoutRef');
    }
    await tx(async () => {
      const r = await q(`UPDATE claims SET status = ?, agreed = ?, verified_by = ?, payout_method = ?, payout_ref = ?, updated_at = ? WHERE id = ? AND status = ?`)
        .run(next, agreed, verifiedBy, method, payRef, now(), c.id, c.status);
      if (r.changes !== 1) fail(409, 'e_state');
      await log(user.id, next, text(body.note, 1000), c.id);
    });
    return { ok: true };
  }],

  ['POST', /^\/api\/claims\/([\w-]+)\/reject$/, DECIDERS, async ({ user, body, params }) => {
    const c = await findClaim(user, params[0]);
    if (isClosed(c.status)) fail(409, 'e_state');
    const note = text(body.note, 1000);
    if (!note) fail(400, 'e_comment');
    await tx(async () => {
      const r = await q(`UPDATE claims SET status = 'rejected', agreed = NULL, updated_at = ? WHERE id = ? AND status = ?`).run(now(), c.id, c.status);
      if (r.changes !== 1) fail(409, 'e_state');
      await log(user.id, 'rejected', note, c.id);
    });
    return { ok: true };
  }],

  /* Public: follow a claim with its tracking code and the last 4 digits of the customer's phone.
     Shows only the stage, amounts and dates: no staff names, no internal comments. */
  ['POST', /^\/api\/track$/, null, async ({ body, ip }) => {
    const code = normalizeCode(body.code);
    const last4 = String(body.phone || '').replace(/\D/g, '');
    if (await auth.locked(ip, 'track')) fail(429, 'e_locked');
    const r = code && /^\d{4}$/.test(last4) ? await q(CLAIMS + ' WHERE c.code = ?').get(code) : null;
    if (!r || !r.customer_phone || !r.customer_phone.endsWith(last4)) { await auth.failed(ip, 'track'); fail(404, 'e_track'); }
    await auth.succeeded(ip, 'track');
    const events = await q('SELECT action, at FROM events WHERE claim_id = ? ORDER BY id').all(r.id);
    return { claim: {
      ref: claimRef(r.id), status: r.status, reason: r.reason, claimed: r.claimed, agreed: r.agreed,
      createdAt: r.created_at, updatedAt: r.updated_at, firstName: r.customer_name.split(' ')[0],
      payout: r.payout_method ? { method: r.payout_method, ref: r.payout_ref } : null,
      tx: { label: r.label, date: r.date, amount: r.amount, currency: r.currency }, events
    } };
  }],

  /* Staff see claim decisions. Admins also see account and data changes. */
  ['GET', /^\/api\/audit$/, ['staff', 'admin'], async ({ user }) => ({
    events: (await q(`SELECT e.*, u.name AS actor_name FROM events e JOIN users u ON u.id = e.actor
                      ${user.role === 'staff' ? 'WHERE e.claim_id IS NOT NULL' : ''} ORDER BY e.id DESC LIMIT 1000`).all()).map(shapeEvent)
  })],

  /* ---------- Admin ---------- */
  ['GET', /^\/api\/users$/, ['admin'], async () => ({
    users: await q(`SELECT id, ref, email, name, role, phone, country, active, approved, must_change AS "mustChange", created_at AS "createdAt"
                    FROM users ORDER BY approved, role, name`).all()
  })],

  ['POST', /^\/api\/users$/, ['admin'], async ({ user, body }) => {
    const name = text(body.name, 100), email = text(body.email, 254).toLowerCase();
    if (!name) fail(400, 'e_name');
    if (!validEmail(email)) fail(400, 'e_email');
    if (!ROLES.includes(body.role)) fail(400, 'e_role');
    /* A phone number is required for customers (it protects code tracking), optional for the team. */
    const phone = text(body.phone, 30) ? normalizePhone(body.phone) : null;
    if ((body.role === 'customer' && !phone) || (text(body.phone, 30) && !phone)) fail(400, 'e_phone');
    if (await q('SELECT 1 FROM users WHERE email = ?').get(email)) fail(409, 'e_exists');
    const password = auth.tempPassword();
    const hash = await auth.hashPassword(password);
    let ref = null;
    await tx(async () => {
      const { id } = await q('INSERT INTO users (email, name, role, phone, country, pass, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id')
        .get(email, name, body.role, phone, countryOf(phone), hash, now());
      if (body.role === 'customer') await q('UPDATE users SET ref = ? WHERE id = ?').run(ref = customerRef(id), id);
      await log(user.id, 'user_created', `${email} (${body.role})${ref ? ' ' + ref : ''}`);
    });
    return { email, password, name, ref };
  }],

  ['POST', /^\/api\/users\/(\d+)\/(activate|deactivate|reset)$/, ['admin'], async ({ user, params }) => {
    const id = Number(params[0]), act = params[1];
    if (id === user.id) fail(400, 'e_self');
    const target = await q('SELECT id, email, name, ref, approved FROM users WHERE id = ?').get(id);
    if (!target) fail(404, 'e_notFound');
    if (act === 'reset') {
      const password = auth.tempPassword();
      const hash = await auth.hashPassword(password);
      await tx(async () => {
        await q('UPDATE users SET pass = ?, must_change = 1 WHERE id = ?').run(hash, id);
        await auth.endUserSessions(id);
        await log(user.id, 'password_reset', target.email);
      });
      return { email: target.email, password, name: target.name, ref: target.ref };
    }
    await tx(async () => {
      /* For an account waiting for approval, enabling approves it and disabling refuses it. */
      await q('UPDATE users SET active = ?, approved = 1 WHERE id = ?').run(act === 'activate' ? 1 : 0, id);
      if (act === 'deactivate') await auth.endUserSessions(id);
      await log(user.id, target.approved ? 'user_' + act + 'd' : act === 'activate' ? 'user_approved' : 'user_refused', target.email);
    });
    return { ok: true };
  }],

  /* Permanently delete an account. Allowed only when it carries no financial or claim history,
     so transactions, claims and the decision log are never silently destroyed. Otherwise disable it. */
  ['POST', /^\/api\/users\/(\d+)\/delete$/, ['admin'], async ({ user, params }) => {
    const id = Number(params[0]);
    if (id === user.id) fail(400, 'e_self');
    const target = await q('SELECT id, email, role FROM users WHERE id = ?').get(id);
    if (!target) fail(404, 'e_notFound');
    if (target.role === 'admin') fail(400, 'e_cantDeleteAdmin');
    const hasTx = await q('SELECT 1 FROM transactions WHERE customer_id = ?').get(id);
    const decided = await q('SELECT 1 FROM claims WHERE verified_by = ?').get(id);
    const claimEvent = await q('SELECT 1 FROM events WHERE actor = ? AND claim_id IS NOT NULL').get(id);
    if (hasTx || decided || claimEvent) fail(409, 'e_hasData');
    await tx(async () => {
      await q('DELETE FROM events WHERE actor = ?').run(id);   // only this account's own password events
      await q('DELETE FROM sessions WHERE user_id = ?').run(id);
      await q('DELETE FROM users WHERE id = ?').run(id);
      await log(user.id, 'user_deleted', `${target.email} (${target.role})`);
    });
    return { ok: true };
  }],

  ['POST', /^\/api\/users\/(\d+)\/phone$/, ['admin'], async ({ user, body, params }) => {
    const target = await q('SELECT id, email, role FROM users WHERE id = ?').get(Number(params[0]));
    if (!target) fail(404, 'e_notFound');
    const phone = text(body.phone, 30) ? normalizePhone(body.phone) : null;
    if (!phone && (target.role === 'customer' || text(body.phone, 30))) fail(400, 'e_phone');
    await tx(async () => {
      await q('UPDATE users SET phone = ?, country = ? WHERE id = ?').run(phone, countryOf(phone), target.id);
      await log(user.id, 'phone_changed', target.email);
    });
    return { phone };
  }],

  ['GET', /^\/api\/transactions$/, ['admin'], async () => ({
    transactions: (await q(`SELECT t.id, t.ref, t.label, t.date, t.amount, t.currency, t.method, t.kind, t.corrected_at AS "correctedAt",
                                   u.name AS customer, u.email, c.id AS claim_id
                            FROM transactions t JOIN users u ON u.id = t.customer_id LEFT JOIN claims c ON c.tx_id = t.id
                            ORDER BY t.date DESC, t.id DESC`).all())
      .map(({ claim_id, ...t }) => ({ ...t, claim: claim_id ? claimRef(claim_id) : null }))
  })],

  ['POST', /^\/api\/transactions\/import$/, ['admin'], async ({ user, body }) => {
    const rows = parseCsv(typeof body.csv === 'string' ? body.csv : '');
    /* The currency, method and type columns are optional. */
    const COLS = ['reference', 'customer_email', 'description', 'date', 'amount'];
    if (!rows.length) fail(400, 'e_csvEmpty');
    const head = rows.shift().cells.map(c => c.trim().toLowerCase());
    const at = COLS.map(c => head.indexOf(c)).concat(head.indexOf('currency'), head.indexOf('method'), head.indexOf('type'));
    if (at.slice(0, 5).includes(-1)) fail(400, 'e_csvHeader');
    if (!rows.length) fail(400, 'e_csvEmpty');
    if (rows.length > 5000) fail(400, 'e_csvBig');
    const lines = rows.map(({ line, cells }) => {
      const [ref, email, label, date, amount, currency, method, kind] = at.map(i => (i < 0 ? '' : cells[i] || ''));
      return { line, row: { ref, email, label, date, amount, currency, method, kind } };
    });
    const ctx = await txContext(lines.map(l => String(l.row.ref).trim()), lines.map(l => cleanEmail(l.row.email)));
    const errors = [], good = [];
    for (const { line, row } of lines) {
      const [err, values] = checkTx(row, ctx);
      if (err) errors.push({ line, error: err });
      else good.push(values);
    }
    /* All or nothing, so a file is never half imported. */
    if (errors.length) fail(400, 'e_csv', { lines: errors.slice(0, 20), more: Math.max(0, errors.length - 20) });
    await tx(async () => {
      const at2 = now();
      for (let i = 0; i < good.length; i += 500) {   // 500 lines per statement
        const part = good.slice(i, i + 500);
        await q(`INSERT INTO transactions ${TX_COLS} VALUES ${part.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ')}`).run(...part.flatMap(g => [...g, at2]));
      }
      await log(user.id, 'tx_imported', String(good.length));
    });
    return { count: good.length };
  }],

  ['POST', /^\/api\/transactions$/, ['admin'], async ({ user, body }) => {
    /* An empty reference gets the next receipt number. */
    const row = { ...body, ref: text(body.ref, 200) || await receiptRef() };
    const [err, values] = checkTx(row, await txContext([String(row.ref).trim()], [cleanEmail(body.email)]));
    if (err) fail(400, err);
    const id = await tx(async () => {
      const r = await q(`INSERT INTO transactions ${TX_COLS} VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`).get(...values, now());
      await log(user.id, 'tx_added', `${values[0]} (${values[7]}): ${showAmount(values[4], values[5])}${values[6] ? ' (' + values[6] + ')' : ''}`);
      return r.id;
    });
    return { id, ref: values[0] };
  }],

  /* One payment, for its printable receipt. */
  ['GET', /^\/api\/transactions\/(\d+)$/, ['admin'], async ({ params }) => {
    const r = await q(`SELECT t.id, t.ref, t.label, t.date, t.amount, t.currency, t.method, t.kind, t.created_at AS "createdAt", t.corrected_at AS "correctedAt",
                              u.name AS customer, u.ref AS "customerRef", u.email, u.phone, c.id AS claim_id
                       FROM transactions t JOIN users u ON u.id = t.customer_id LEFT JOIN claims c ON c.tx_id = t.id WHERE t.id = ?`).get(Number(params[0]));
    if (!r) fail(404, 'e_notFound');
    const { claim_id, ...t } = r;
    return { transaction: { ...t, claim: claim_id ? claimRef(claim_id) : null } };
  }],

  /* Fixes a typing mistake on a payment. The currency stays; a payment with a claim cannot change,
     because the claim's amounts are based on it. The old and new values and the reason go into the log. */
  ['POST', /^\/api\/transactions\/(\d+)\/correct$/, ['admin'], async ({ user, params, body }) => {
    const t = await q('SELECT * FROM transactions WHERE id = ?').get(Number(params[0]));
    if (!t) fail(404, 'e_notFound');
    if (await q('SELECT 1 FROM claims WHERE tx_id = ?').get(t.id)) fail(409, 'e_hasClaimFix');
    const reason = text(body.reason, 300), label = text(body.label, 300), date = text(body.date, 20);
    const amount = money.toMinor(body.amount, t.currency), method = text(body.method, 30) || null, kind = text(body.kind, 20) || t.kind;
    if (!label || label.length > 200) fail(400, 'e_label');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date)) || date > now().slice(0, 10)) fail(400, 'e_date');
    if (!amount) fail(400, 'e_txAmount');
    if (method && !PAYOUT_METHODS.includes(method)) fail(400, 'e_txMethod');
    if (!TX_KINDS.includes(kind)) fail(400, 'e_txKind');
    if (reason.length < 3) fail(400, 'e_fixReason');
    const changes = [];
    if (amount !== t.amount) changes.push(`${showAmount(t.amount, t.currency)} → ${showAmount(amount, t.currency)}`);
    if (date !== t.date) changes.push(`${t.date} → ${date}`);
    if (label !== t.label) changes.push(`"${t.label}" → "${label}"`);
    if (method !== t.method) changes.push(`${t.method || '-'} → ${method || '-'}`);
    if (kind !== t.kind) changes.push(`${t.kind} → ${kind}`);
    if (!changes.length) fail(400, 'e_noChange');
    await tx(async () => {
      await q('UPDATE transactions SET amount = ?, date = ?, label = ?, method = ?, kind = ?, corrected_at = ? WHERE id = ?').run(amount, date, label, method, kind, now(), t.id);
      await log(user.id, 'tx_corrected', `${t.ref}: ${changes.join('; ')}. ${reason}`);
    });
    return { ok: true };
  }],

  ['POST', /^\/api\/transactions\/(\d+)\/delete$/, ['admin'], async ({ user, params }) => {
    const t = await q('SELECT id, ref FROM transactions WHERE id = ?').get(Number(params[0]));
    if (!t) fail(404, 'e_notFound');
    if (await q('SELECT 1 FROM claims WHERE tx_id = ?').get(t.id)) fail(409, 'e_hasClaim');
    await tx(async () => {
      await q('DELETE FROM transactions WHERE id = ?').run(t.id);
      await log(user.id, 'tx_deleted', t.ref);
    });
    return { ok: true };
  }],

  ['POST', /^\/api\/settings$/, ['admin'], async ({ user, body }) => {
    const company = text(body.company, 100), contact = text(body.contact, 200);
    if (!company) fail(400, 'e_company');
    const list = CURRENCY_CHOICES.filter(c => Array.isArray(body.currencies) && body.currencies.includes(c));
    if (!list.length) fail(400, 'e_noCurrency');
    if (!list.includes(body.currency)) fail(400, 'e_defaultCurrency');
    await tx(async () => {
      const set = q('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value');
      await set.run('company', company);
      await set.run('contact', contact);
      await set.run('currencies', list.join(','));
      await set.run('currency', body.currency);
      await log(user.id, 'settings_changed');
    });
    return { ok: true };
  }]
];

/* ---------- HTTP plumbing ---------- */
const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  ...(SECURE ? { 'Strict-Transport-Security': 'max-age=31536000' } : {})
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon' };

function setCookie(res, value, maxAge) {
  res.setHeader('Set-Cookie', `sid=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${SECURE ? '; Secure' : ''}`);
}
function readCookie(req) {
  const m = /(?:^|;\s*)sid=([\w-]+)/.exec(req.headers.cookie || '');
  return m ? m[1] : '';
}
function clientIp(req) {
  if (TRUST_PROXY && req.headers['x-forwarded-for']) return String(req.headers['x-forwarded-for']).split(',')[0].trim();
  return (req.socket && req.socket.remoteAddress) || '';
}
function send(res, status, body, type) {
  res.writeHead(status, { ...HEADERS, 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(type ? body : JSON.stringify(body));
}
const asObject = v => (v && typeof v === 'object' && !Array.isArray(v) && !Buffer.isBuffer(v) ? v : {});
function readBody(req) {
  /* On Vercel the platform may already have read the body. */
  let pre;
  try { pre = req.body; } catch { throw new Fail(400, 'e_bad'); }
  if (pre !== undefined) {
    if (Buffer.isBuffer(pre) || typeof pre === 'string') {
      const s = pre.toString('utf8');
      if (!s) return {};
      try { return asObject(JSON.parse(s)); } catch { throw new Fail(400, 'e_bad'); }
    }
    return asObject(pre);
  }
  return new Promise((ok, bad) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { bad(new Fail(413, 'e_tooBig')); req.destroy(); } else chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return ok({});
      try { ok(asObject(JSON.parse(Buffer.concat(chunks).toString('utf8')))); }
      catch { bad(new Fail(400, 'e_bad')); }
    });
    req.on('error', bad);
  });
}

async function handleApi(req, res, pathname) {
  if (req.method === 'POST') {
    /* Blocks other websites from sending requests with the user's cookie. */
    const origin = req.headers.origin;
    if (origin) {
      let host = '';
      try { host = new URL(origin).host; } catch { /* "null" or malformed origin */ }
      if (host !== req.headers.host && host !== req.headers['x-forwarded-host']) fail(403, 'e_forbidden');
    }
    if (!/^application\/json\b/.test(req.headers['content-type'] || '')) fail(415, 'e_bad');
  }
  let params, route;
  for (const r of routes) {
    if (r[0] !== req.method) continue;
    const m = r[1].exec(pathname);
    if (m) { route = r; params = m.slice(1); break; }
  }
  if (!route) fail(404, 'e_notFound');
  try { await startup(); }
  catch (e) {
    /* The database cannot be used: say which kind of problem (never the details), and log the full reason. */
    const m = String((e && e.message) || e), code = e && e.code;
    console.error('Database unavailable:', m);
    const reason = /DATABASE_URL is not set/.test(m) ? 'config'
      : code === '28P01' || /password authentication|Tenant or user not found/i.test(m) ? 'password'
      : /ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|timeout|getaddrinfo/i.test(m) ? 'network' : 'other';
    fail(503, 'e_db', { reason });
  }
  const token = readCookie(req);
  const user = await auth.sessionUser(token);
  const roles = route[2];
  if (roles) {
    if (!user) fail(401, 'e_session');
    if (!roles.includes(user.role)) fail(403, 'e_forbidden');
    /* A temporary password must be replaced before anything else. */
    if (user.must_change && pathname !== '/api/password') fail(403, 'e_mustChange');
  }
  const body = req.method === 'POST' ? await readBody(req) : {};
  return route[3]({ req, res, user, token, body, params, ip: clientIp(req) });
}

function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'e_bad' });
  /* Short address for the team: /admin opens the staff sign-in page. */
  if (/^\/admin\/?$/i.test(pathname)) { res.writeHead(302, { ...HEADERS, Location: '/#/admin' }); return res.end(); }
  let file;
  try { file = path.normalize(path.join(PUBLIC, decodeURIComponent(pathname === '/' ? '/index.html' : pathname))); }
  catch { return send(res, 400, 'Bad request', 'text/plain'); }
  if (!file.startsWith(PUBLIC + path.sep)) return send(res, 404, 'Not found', 'text/plain');
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, 'Not found', 'text/plain; charset=utf-8');
    res.writeHead(200, { ...HEADERS, 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

/* A value that already exists (two clicks at once, or two people typing the same reference). */
function conflictKey(e) {
  const c = String(e.constraint || e.message || '');
  return /users_email/.test(c) ? 'e_exists' : /transactions_ref/.test(c) ? 'e_dupRef' : /claims_tx_id/.test(c) ? 'e_tx' : 'e_state';
}

/* Every request: the API, or a page/file. Used by the local server and by Vercel (api/index.js). */
async function handler(req, res) {
  const url = new URL(req.url, 'http://local');
  let pathname = url.pathname;
  /* On Vercel, /api/... is rewritten to /api/index?__path=... (see vercel.json). */
  const p = url.searchParams.get('__path');
  if (p !== null && /^\/api\/index\/?$/.test(pathname)) pathname = '/api/' + p.replace(/^\/+/, '');
  if (!pathname.startsWith('/api/')) return serveStatic(req, res, pathname);
  try {
    send(res, 200, await handleApi(req, res, pathname));
  } catch (e) {
    if (e instanceof Fail) return send(res, e.status, { error: e.key, ...(e.extra || {}) });
    if (e && e.code === '23505') return send(res, 409, { error: conflictKey(e) });
    console.error(new Date().toISOString(), req.method, pathname, e);
    send(res, 500, { error: 'e_server' });
  }
}

/* First start without a terminal (Vercel, hosts): ADMIN_EMAIL creates the first admin if there is none.
   ADMIN_PASSWORD (10+ characters) sets its temporary password; otherwise one is generated and printed in the logs.
   Either way it must be changed at first sign-in. Ignored as soon as an admin exists. */
async function firstAdmin() {
  if ((await q("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").get()).n) return;
  const email = cleanEmail(env.ADMIN_EMAIL);
  if (!validEmail(email)) {
    console.log('No admin account yet. Set ADMIN_EMAIL (and ADMIN_PASSWORD) and restart, or run:  npm run create-admin -- you@example.com "Your Name"');
    return;
  }
  const given = String(env.ADMIN_PASSWORD || '');
  const password = given.length >= 10 ? given : auth.tempPassword();
  const hash = await auth.hashPassword(password);
  try {
    await q("INSERT INTO users (email, name, role, pass, created_at) VALUES (?, ?, 'admin', ?, ?)")
      .run(email, String(env.ADMIN_NAME || 'Administrateur').trim().slice(0, 100) || 'Administrateur', hash, now());
  } catch (e) {
    if (e && e.code === '23505') return console.log(`ADMIN_EMAIL ${email} is already used by an account.`);
    throw e;
  }
  console.log(`Admin account created: ${email}`);
  if (given.length < 10) console.log(`Temporary password: ${password}  (shown once; choose your own at first sign-in)`);
}
/* Connects to the database, creates the tables and the first admin. Once per server (or Vercel instance). */
let started = null;
function startup() {
  if (!started) started = ready().then(firstAdmin).catch(e => { started = null; throw e; });
  return started;
}

module.exports = { handler };

if (require.main === module) {
  startup().then(() => {
    http.createServer(handler).listen(PORT, HOST, () => {
      console.log(`Monetra is running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}${ON_HOST ? ' (hosted mode: HTTPS cookies, behind proxy)' : ''}`);
      console.log(process.env.DATABASE_URL ? 'Database: DATABASE_URL (PostgreSQL)' : 'Database: built-in PostgreSQL in data/pg');
    });
    setInterval(() => auth.purgeExpired().catch(() => {}), 3600e3).unref();
  }).catch(e => { console.error('Could not start the database:', e.message || e); process.exit(1); });
}
