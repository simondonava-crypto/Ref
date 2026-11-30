'use strict';
/* Creates the first admin account, or gives an existing admin a new temporary password.
   Usage: npm run create-admin -- email@company.com "Full Name"
   Works on the database in DATABASE_URL (for example Supabase), or on the PC's built-in database. */
const { q, tx, close } = require('../lib/db');
const auth = require('../lib/auth');

(async () => {
  const email = (process.argv[2] || '').trim().toLowerCase();
  const name = (process.argv[3] || 'Administrator').trim().slice(0, 100);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    say('Usage: npm run create-admin -- email@company.com "Full Name"\n');
    process.exitCode = 1;
    return;
  }
  const password = auth.tempPassword();
  const hash = await auth.hashPassword(password);
  const existing = await q('SELECT id, role FROM users WHERE email = ?').get(email);
  if (existing && existing.role !== 'admin') {
    say(`${email} already exists as a ${existing.role} account. Use another email.\n`);
    process.exitCode = 1;
    return;
  }
  await tx(async () => {
    if (existing) {
      await q('UPDATE users SET pass = ?, must_change = 1, active = 1 WHERE id = ?').run(hash, existing.id);
      await auth.endUserSessions(existing.id);
    } else {
      await q("INSERT INTO users (email, name, role, pass, created_at) VALUES (?, ?, 'admin', ?, ?)").run(email, name, hash, new Date().toISOString());
    }
  });
  say(`\n${existing ? 'New temporary password for' : 'Admin account created:'} ${email}\nTemporary password: ${password}\nYou will be asked to choose your own password at first sign-in.\n`);
})().catch(e => { say('Error: ' + (e.message || e) + '\n'); process.exitCode = 1; })
  .finally(async () => { await close().catch(() => {}); process.exit(); });
/* Written at once, so nothing is lost when the process exits right after. */
function say(s) { require('node:fs').writeSync(1, s); }
