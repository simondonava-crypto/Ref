/* Demo data and refund rules. Everything stays in this browser.
   In a real system every rule here must be enforced on the company's server. */
const STEPS = ['received', 'review', 'verified', 'approved', 'refunded'];
const REASONS = ['duplicate', 'failed', 'undelivered', 'fee', 'dispute'];
const CUSTOMERS = [{ id: 'c1', name: 'Client A (demo)' }, { id: 'c2', name: 'Client B (demo)' }];
const STAFF = [{ id: 's1', name: 'Agent 1 (demo)' }, { id: 's2', name: 'Agent 2 (demo)' }];
const TRANSACTIONS = [
  { id: 'TX-1001', customer: 'c1', label: 'Demo Supermarket', date: '2026-11-03', amount: 45000, currency: 'XAF' },
  { id: 'TX-1002', customer: 'c1', label: 'Demo Electronics', date: '2026-11-09', amount: 100000, currency: 'XAF' },
  { id: 'TX-1003', customer: 'c1', label: 'Demo Airline', date: '2026-11-12', amount: 320.5, currency: 'EUR' },
  { id: 'TX-1004', customer: 'c1', label: 'Demo Software', date: '2026-11-18', amount: 59.99, currency: 'USD' },
  { id: 'TX-2001', customer: 'c2', label: 'Demo Hotel', date: '2026-11-05', amount: 210, currency: 'USD' },
  { id: 'TX-2002', customer: 'c2', label: 'Demo Subscription', date: '2026-11-15', amount: 7500, currency: 'XAF' }
];
const KEY = 'demo-claims-v2';
let storageOk = true;

function seed() {
  const ev = (status, by, at, note) => ({ status, by, at, note: note || '' });
  return { next: 4, claims: [
    { id: 'DEMO-0001', tx: 'TX-1001', reason: 'duplicate', details: 'Demo: paid once, charged twice.', claimed: 45000, agreed: null, status: 'received', verifiedBy: null,
      events: [ev('received', 'c1', '2026-11-19T09:00:00')] },
    { id: 'DEMO-0002', tx: 'TX-1002', reason: 'undelivered', details: 'Demo: parcel never arrived.', claimed: 100000, agreed: 100000, status: 'verified', verifiedBy: 's1',
      events: [ev('received', 'c1', '2026-11-10T10:00:00'), ev('review', 's1', '2026-11-11T08:30:00'), ev('verified', 's1', '2026-11-12T14:00:00', 'Demo: carrier record checked.')] },
    { id: 'DEMO-0003', tx: 'TX-2001', reason: 'dispute', details: 'Demo: booking cancelled.', claimed: 210, agreed: 180, status: 'refunded', verifiedBy: 's1',
      events: [ev('received', 'c2', '2026-11-06T09:00:00'), ev('review', 's1', '2026-11-07T09:00:00'), ev('verified', 's1', '2026-11-08T09:00:00', 'Demo: partial refund.'), ev('approved', 's2', '2026-11-09T09:00:00'), ev('refunded', 's2', '2026-11-10T09:00:00')] }
  ] };
}
let db = (function () {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.claims)) return d; } catch (e) {}
  return seed();
})();
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { storageOk = false; } }
function resetDemo() { db = seed(); save(); }

const txOf = c => TRANSACTIONS.find(x => x.id === c.tx);
const getClaim = id => db.claims.find(c => c.id === id);
const isClosed = c => c.status === 'refunded' || c.status === 'rejected';
const nextStep = c => isClosed(c) ? null : STEPS[STEPS.indexOf(c.status) + 1];
const claimsOf = cid => db.claims.filter(c => txOf(c).customer === cid);
const freeTx = cid => TRANSACTIONS.filter(x => x.customer === cid && !db.claims.some(c => c.tx === x.id));
const personName = id => (CUSTOMERS.concat(STAFF).find(p => p.id === id) || {}).name || id;
const validAmount = (n, max) => Number.isFinite(n) && n > 0 && n <= max;

/* Each action returns an error key, or null on success. */
function createClaim(cid, txId, reason, amount, details) {
  const tx = freeTx(cid).find(x => x.id === txId);
  if (!tx) return 'e_tx';
  if (!REASONS.includes(reason)) return 'e_reason';
  if (!validAmount(amount, tx.amount)) return 'e_amount';
  if (!details.trim()) return 'e_details';
  db.claims.unshift({ id: 'DEMO-' + String(db.next++).padStart(4, '0'), tx: txId, reason, details: details.trim(), claimed: amount, agreed: null, status: 'received', verifiedBy: null,
    events: [{ status: 'received', by: cid, at: new Date().toISOString(), note: '' }] });
  save();
  return null;
}
function advance(id, staffId, note, amount) {
  const c = getClaim(id), next = c && nextStep(c);
  if (!next || !STAFF.some(s => s.id === staffId)) return 'e_state';
  if (next === 'approved' && c.verifiedBy === staffId) return 'e_samePerson';
  if (next === 'verified') {
    /* Never above the claim, which is never above the original transaction. */
    if (!validAmount(amount, c.claimed)) return 'e_amount';
    c.agreed = amount;
    c.verifiedBy = staffId;
  }
  c.status = next;
  c.events.push({ status: next, by: staffId, at: new Date().toISOString(), note: (note || '').trim() });
  save();
  return null;
}
function rejectClaim(id, staffId, note) {
  const c = getClaim(id);
  if (!c || isClosed(c) || c.status === 'approved' || !STAFF.some(s => s.id === staffId)) return 'e_state';
  if (!(note || '').trim()) return 'e_comment';
  c.status = 'rejected';
  c.agreed = null;
  c.events.push({ status: 'rejected', by: staffId, at: new Date().toISOString(), note: note.trim() });
  save();
  return null;
}
