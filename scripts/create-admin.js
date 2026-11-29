'use strict';
/* Creates the first admin account, or gives an existing admin a new temporary password.
   Usage: npm run create-admin -- email@company.com "Full Name" */
const { q, tx } = require('../lib/db');
const auth = require('../lib/auth');

(async () => {
  const email = (process.argv[2] || '').trim().toLowerCase();
  const name = (process.argv[3] || 'Administrator').trim().slice(0, 100);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Usage: npm run create-admin -- email@company.com "Full Name"');
    process.exit(1);
  }
  const password = auth.tempPassword();
  const hash = await auth.hashPassword(password);
  const existing = q('SELECT id, role FROM users WHERE email = ?').get(email);
  if (existing && existing.role !== 'admin') {
    console.error(`${email} already exists as a ${existing.role} account. Use another email.`);
    process.exit(1);
  }
  tx(() => {
    if (existing) {
      q('UPDATE users SET pass = ?, must_change = 1, active = 1 WHERE id = ?').run(hash, existing.id);
      auth.endUserSessions(existing.id);
    } else {
      q("INSERT INTO users (email, name, role, pass, created_at) VALUES (?, ?, 'admin', ?, ?)").run(email, name, hash, new Date().toISOString());
    }
  });
  console.log(`\n${existing ? 'New temporary password for' : 'Admin account created:'} ${email}`);
  console.log(`Temporary password: ${password}`);
  console.log('You will be asked to choose your own password at first sign-in.\n');
})();
