const app = document.getElementById('app');
let user = null; // { role: 'customer' | 'staff', id }
let filter = 'all';
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = s => String(s).replace(/[&<>"']/g, m => ENTITIES[m]);
const locale = () => lang === 'fr' ? 'fr-FR' : 'en-GB';
const money = (n, cur) => new Intl.NumberFormat(locale(), { style: 'currency', currency: cur, currencyDisplay: 'code' }).format(n);
const day = d => new Date(d + 'T12:00:00').toLocaleDateString(locale(), { day: '2-digit', month: 'short', year: 'numeric' });
const when = d => new Date(d).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' });
const badge = s => `<span class="badge ${s}">${t('s_' + s)}</span>`;
const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;

let toastTimer;
function toast(msg, bad) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 4500);
}
function report(err, ok) {
  if (err) return toast(t(err), true);
  toast(storageOk ? t(ok) : t('e_storage'), !storageOk);
}
function go(h) { if (location.hash === h) render(); else location.hash = h; }

/* ---------- Screens ---------- */
const PATHS = {
  list: 'M8 6h12M8 12h12M8 18h12M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  plus: 'M12 5v14M5 12h14',
  log: 'M12 7v5l3 2M21 12a9 9 0 1 1-3-6.7M21 3v5h-5',
  out: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h9',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.2.8 3.5 2.6 3.5 5.5'
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;
const initials = n => esc(n.split(' ').slice(0, 2).map(w => w[0]).join(''));
function meter(status) {
  const at = STEPS.indexOf(status);
  return `<div class="meter" aria-hidden="true">${STEPS.map((s, k) => `<i class="${k <= at ? 'on' : ''}"></i>`).join('')}</div>`;
}
function shell(html) {
  const h = location.hash, staff = user.role === 'staff', name = personName(user.id);
  const link = (to, n, k) => `<a href="${to}"${h === to ? ' aria-current="page"' : ''}>${icon(n)}<span>${t(k)}</span></a>`;
  return `<div class="shell"><aside>
      <div class="who"><i>${initials(name)}</i><div><strong>${esc(name)}</strong><small>${t(staff ? 'staff' : 'customer')}</small></div></div>
      <nav>${link('#/home', 'list', staff ? 'allClaims' : 'myClaims')}${staff ? link('#/audit', 'log', 'audit') : link('#/new', 'plus', 'newClaim')}
      <button data-act="leave">${icon('out')}<span>${t('leave')}</span></button></nav>
    </aside><div class="page">${html}</div></div>`;
}
function home() {
  const people = (list, role) => list.map(p => `<button class="pick" data-enter="${role}:${p.id}"><i>${initials(p.name)}</i><span><small>${t('enterAs')}</small>${esc(p.name)}</span><em>&rarr;</em></button>`).join('');
  const how = [1, 2, 3].map(n => `<li><b>${n}</b><h3>${t('h' + n)}</h3><p>${t('h' + n + 'd')}</p></li>`).join('');
  const safe = [['sg1', 'shield'], ['sg2', 'people'], ['sg3', 'log']].map(([k, n]) => `<li>${icon(n)}<div><h3>${t(k)}</h3><p>${t(k + 'd')}</p></div></li>`).join('');
  return `<section class="hero"><div><p class="eyebrow">${t('eyebrow')}</p><h1>${t('homeTitle')}</h1><p>${t('homeIntro')}</p></div>
      <div class="ticket stamp" data-stamp="${t('demoTag')}"><div class="bar"><small>${t('sample')}</small>${badge('verified')}</div><strong>DEMO-0002</strong><p>Demo Electronics &middot; ${money(100000, 'XAF')}</p><ol class="line">${['received','review','verified','approved','refunded'].map((v, k) => `<li class="${k < 3 ? 'done' : ''}"><b></b>${t('s_' + v)}</li>`).join('')}</ol></div></section>
    <h2 class="sec">${t('start')}</h2>
    <div class="two"><section class="panel"><h2>${t('customer')}</h2><p>${t('customerDesc')}</p>${people(CUSTOMERS, 'customer')}</section>
      <section class="panel"><h2>${t('staff')}</h2><p>${t('staffDesc')}</p>${people(STAFF, 'staff')}</section></div>
    <h2 class="sec">${t('how')}</h2><ol class="how">${how}</ol>
    <section class="safe"><h2>${t('safe')}</h2><ul>${safe}</ul></section>
    <p class="notice">${t('noFee')}</p><p class="center"><button class="link" data-act="reset">${t('reset')}</button></p>`;
}
function table(list, staff) {
  if (!list.length) return `<p class="empty">${t(staff ? 'noMatch' : 'noClaims')}</p>`;
  const body = list.map(c => {
    const x = txOf(c);
    return `<tr><td data-l="${t('claim')}"><strong>${c.id}</strong></td>${staff ? `<td data-l="${t('client')}">${esc(personName(x.customer))}</td>` : ''}
      <td data-l="${t('merchant')}">${esc(x.label)}</td><td class="num" data-l="${t('claimed')}">${money(c.claimed, x.currency)}</td><td data-l="${t('status')}">${badge(c.status)}</td>
      <td><a class="btn small" href="#/claim/${c.id}">${t('open')}</a></td></tr>`;
  }).join('');
  return `<div class="scroll"><table><thead><tr><th>${t('claim')}</th>${staff ? `<th>${t('client')}</th>` : ''}<th>${t('merchant')}</th><th class="num">${t('claimed')}</th><th>${t('status')}</th><th></th></tr></thead><tbody>${body}</tbody></table></div>`;
}
function customerHome() {
  const mine = claimsOf(user.id);
  const cards = mine.map(c => {
    const x = txOf(c);
    return `<a class="panel claim" href="#/claim/${c.id}"><div class="bar"><small>${c.id}</small>${badge(c.status)}</div><strong>${esc(x.label)}</strong>
      <p class="sum">${money(c.claimed, x.currency)}</p>${meter(c.status)}<small>${t('r_' + c.reason)} &middot; ${day(x.date)}</small></a>`;
  }).join('');
  return `<div class="bar"><h1>${t('welcome')}, ${esc(personName(user.id))}</h1><a class="btn" href="#/new">${t('newClaim')}</a></div><p class="notice">${t('noFee')}</p>
    <h2 class="sec">${t('myClaims')}</h2>${mine.length ? `<div class="two">${cards}</div>` : `<p class="empty">${t('noClaims')}</p>`}`;
}
function newClaim() {
  const list = freeTx(user.id);
  const form = !list.length ? `<p class="empty">${t('noTx')}</p>` : `<form id="claim-form" novalidate>
    <label>${t('pickTx')}<select name="tx">${list.map(x => `<option value="${x.id}">${esc(x.label)} - ${day(x.date)} - ${money(x.amount, x.currency)}</option>`).join('')}</select></label>
    <label>${t('reason')}<select name="reason">${REASONS.map(r => `<option value="${r}">${t('r_' + r)}</option>`).join('')}</select></label>
    <label>${t('amount')} <small id="max"></small><input name="amount" type="number" min="0" step="any" inputmode="decimal"></label>
    <label>${t('details')}<textarea name="details" rows="4" maxlength="500"></textarea></label>
    <button class="btn">${t('submit')}</button></form>`;
  return `<a href="#/home">&larr; ${t('back')}</a><h1>${t('newClaim')}</h1><p class="notice">${t('noFee')}</p><section class="panel">${form}</section>`;
}
function progress(c) {
  const at = STEPS.indexOf(c.status);
  const items = STEPS.map((s, i) => {
    const done = c.events.some(e => e.status === s);
    return `<li class="${done ? 'done' : ''} ${i === at ? 'now' : ''}"${i === at ? ' aria-current="step"' : ''}><b>${i + 1}</b><span>${t('s_' + s)}</span></li>`;
  }).join('');
  return `<ol class="steps">${items}</ol>${c.status === 'rejected' ? `<p>${badge('rejected')}</p>` : ''}`;
}
function decision(c) {
  const next = nextStep(c), cur = txOf(c).currency;
  if (!next) return `<section class="panel"><h2>${t('decision')}</h2><p>${t('closed')}</p></section>`;
  return `<section class="panel"><h2>${t('decision')}</h2>
    ${next === 'verified' ? `<label>${t('setAmount')} <small>${t('max')}: ${money(c.claimed, cur)}</small><input id="amt" type="number" min="0" max="${c.claimed}" step="any" value="${c.claimed}"></label>` : ''}
    ${next === 'approved' && c.verifiedBy === user.id ? `<p class="notice">${t('e_samePerson')}</p>` : ''}
    <label>${t('comment')}<textarea id="note" rows="3" maxlength="500"></textarea></label>
    <div class="actions"><button class="btn" data-advance="${c.id}">${t('to_' + next)}</button>
    ${c.status !== 'approved' ? `<button class="btn danger" data-reject="${c.id}">${t('reject')}</button>` : ''}</div></section>`;
}
function claimPage(id) {
  const c = getClaim(id), staff = user.role === 'staff';
  if (!c || (!staff && txOf(c).customer !== user.id)) return `<p class="empty">${t('noClaims')}</p><a href="#/home">${t('back')}</a>`;
  const x = txOf(c);
  const events = c.events.map(e => `<li><time>${when(e.at)}</time><div>${badge(e.status)} ${esc(personName(e.by))}${e.note ? `<p>${esc(e.note)}</p>` : ''}</div></li>`).reverse().join('');
  return `<a href="#/home">&larr; ${t('back')}</a><div class="bar"><h1>${c.id}</h1>${badge(c.status)}</div>
    <section class="panel stamp" data-stamp="${t('demoTag')}"><h2>${t('progress')}</h2>${progress(c)}</section>
    <div class="two"><section class="panel"><dl>
      ${row(t('client'), esc(personName(x.customer)))}${row(t('merchant'), `${esc(x.label)} (${x.id})`)}${row(t('date'), day(x.date))}
      ${row(t('reason'), t('r_' + c.reason))}${row(t('paid'), money(x.amount, x.currency))}${row(t('claimed'), money(c.claimed, x.currency))}
      ${row(t('agreed'), c.agreed === null ? t('pending') : money(c.agreed, x.currency))}${row(t('destination'), t('sameAccount'))}
    </dl><p class="quote">${esc(c.details)}</p></section>
    <section class="panel"><h2>${t('history')}</h2><ul class="events">${events}</ul></section></div>
    ${staff ? decision(c) : ''}<p class="notice">${t('noFee')}</p>`;
}
function staffHome() {
  const n = f => db.claims.filter(f).length;
  const stat = (k, v) => `<div class="panel stat"><span>${t(k)}</span><b>${v}</b></div>`;
  const list = filter === 'all' ? db.claims : db.claims.filter(c => c.status === filter);
  const chips = ['all'].concat(STEPS, 'rejected').map(s => `<button data-filter="${s}" aria-pressed="${filter === s}">${s === 'all' ? t('all') : t('s_' + s)} <b>${s === 'all' ? db.claims.length : n(c => c.status === s)}</b></button>`).join('');
  return `<h1>${t('overview')}</h1>
    <div class="stats">${stat('total', db.claims.length)}${stat('openCount', n(c => !isClosed(c)))}${stat('refundedCount', n(c => c.status === 'refunded'))}${stat('rejectedCount', n(c => c.status === 'rejected'))}</div>
    <section class="panel"><h2>${t('allClaims')}</h2><input id="search" type="search" aria-label="${t('search')}" placeholder="${t('search')}"><div class="chips">${chips}</div>${table(list, true)}</section>`;
}
function auditPage() {
  const log = db.claims.flatMap(c => c.events.map(e => ({ ...e, id: c.id }))).sort((p, q) => new Date(q.at) - new Date(p.at));
  return `<h1>${t('audit')}</h1><section class="panel"><ul class="events">${log.map(e => `<li><time>${when(e.at)}</time><div><a href="#/claim/${e.id}">${e.id}</a> ${badge(e.status)} ${esc(personName(e.by))}${e.note ? `<p>${esc(e.note)}</p>` : ''}</div></li>`).join('')}</ul></section>`;
}

/* ---------- Rendering and events ---------- */
function render() {
  document.documentElement.lang = lang;
  document.getElementById('demo-bar').textContent = t('demoBar');
  document.getElementById('brand-sub').textContent = t('sub');
  document.getElementById('foot').textContent = t('foot');
  document.getElementById('foot-fee').textContent = t('noFee');
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  const h = location.hash, m = h.match(/^#\/claim\/([\w-]+)$/);
  let html;
  const pub = pageFromHash(h);
  if (pub) html = sitePage(pub);
  else if (!user || h === '' || h === '#/') { user = null; html = home(); }
  else if (m) html = claimPage(m[1]);
  else if (h === '#/new' && user.role === 'customer') html = newClaim();
  else if (h === '#/audit' && user.role === 'staff') html = auditPage();
  else html = user.role === 'staff' ? staffHome() : customerHome();
  const inside = user && !pub;
  app.className = inside ? 'in' : '';
  app.innerHTML = inside ? shell(html) : html;
  siteNav();
  showMax();
}
function showMax() {
  const f = document.getElementById('claim-form');
  if (!f) return;
  const x = TRANSACTIONS.find(v => v.id === f.elements.tx.value);
  document.getElementById('max').textContent = `${t('max')}: ${money(x.amount, x.currency)}`;
  f.elements.amount.max = x.amount;
}
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset, note = document.getElementById('note');
  if (d.lang) { setLang(d.lang); render(); }
  else if (d.enter) { const [role, id] = d.enter.split(':'); user = { role, id }; filter = 'all'; go('#/home'); }
  else if (d.act === 'leave') go('#/');
  else if (d.act === 'reset') { resetDemo(); toast(t('resetDone')); render(); }
  else if (d.filter) { filter = d.filter; render(); }
  else if (d.advance) {
    const amt = document.getElementById('amt');
    const err = advance(d.advance, user.id, note.value, amt ? parseFloat(amt.value) : undefined);
    report(err, 'saved');
    if (!err) render();
  } else if (d.reject) {
    const err = rejectClaim(d.reject, user.id, note.value);
    report(err, 'saved');
    if (!err) render();
  }
});
document.addEventListener('change', e => { if (e.target.name === 'tx') showMax(); });
document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target.elements;
  const err = createClaim(user.id, f.tx.value, f.reason.value, parseFloat(f.amount.value), f.details.value);
  report(err, 'submitted');
  if (!err) go('#/home');
});
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); app.focus({ preventScroll: true }); });
render();
document.addEventListener('input', e => {
  if (e.target.id !== 'search') return;
  const v = e.target.value.trim().toLowerCase();
  document.querySelectorAll('tbody tr').forEach(r => { r.hidden = !r.textContent.toLowerCase().includes(v); });
});
