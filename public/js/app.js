/* Monetra browser app. All data comes from the server API; the server enforces every rule. */
const app = document.getElementById('app');
const STEPS = ['pending', 'processing', 'verification', 'refunded'];
const REASONS = ['duplicate', 'failed', 'undelivered', 'fee', 'dispute'];
let me = null;                       // { name, email, role, mustChange }
let settings = { company: '', contact: '', currencies: ['XAF', 'EUR'], currency: 'XAF', choices: ['XAF', 'EUR'] };
let filter = 'all';
let freeTx = [];                     // customer's transactions without a claim (new claim form)
let secret = null;                   // temporary password shown once to the admin
let wantTrack = false;               // after the next render, put the cursor in the tracking form
let txCur = 'all';                   // transactions page: currency filter
let fixTx = null;                    // transactions page: id of the payment being corrected
let tracked = null;                  // claim found with a tracking code
const PAYOUT_METHODS = ['mtn_momo', 'orange_money', 'bank', 'card', 'cash'];
const PAY_IN = ['cash', 'mtn_momo', 'orange_money', 'bank', 'card'];   // how a customer paid
const methodOpts = cur => `<option value=""${cur ? '' : ' selected'}>-</option>` + PAY_IN.map(m => `<option value="${m}"${m === cur ? ' selected' : ''}>${t('pm_' + m)}</option>`).join('');
let seq = 0;                         // ignores out-of-date renders

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ENTITIES[m]);
const locale = () => (lang === 'fr' ? 'fr-FR' : 'en-GB');
const decimals = cur => new Intl.NumberFormat('en', { style: 'currency', currency: cur }).resolvedOptions().maximumFractionDigits;
const major = (minor, cur) => minor / 10 ** decimals(cur);
const money = (minor, cur) => new Intl.NumberFormat(locale(), { style: 'currency', currency: cur, currencyDisplay: 'code' }).format(major(minor, cur));
const day = d => new Date(d + 'T12:00:00').toLocaleDateString(locale(), { day: '2-digit', month: 'short', year: 'numeric' });
const when = d => new Date(d).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' });
const badge = s => `<span class="badge ${esc(s)}">${t('s_' + s)}</span>`;
const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
const isClosed = s => s === 'refunded' || s === 'rejected';
/* ---------- Server calls ---------- */
class ApiError extends Error { constructor(key, data) { super(key); this.key = key; this.data = data || {}; } }
async function api(method, url, body) {
  let res;
  try {
    res = await fetch(url, {
      method, credentials: 'same-origin',
      headers: method === 'POST' ? { 'Content-Type': 'application/json' } : {},
      body: method === 'POST' ? JSON.stringify(body || {}) : undefined
    });
  } catch (e) { throw new ApiError('e_network'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || 'e_server', data);
  return data;
}
async function loadMe() {
  const d = await api('GET', '/api/me');
  me = d.user; settings = d.settings;
}

let toastTimer;
function toast(msg, bad) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 5000);
}
/* Shows an error; signs out locally if the session ended. Returns nothing. */
async function oops(e) {
  const key = e instanceof ApiError ? e.key : 'e_server';
  if (key === 'e_session') { me = null; go('#/'); }
  if (key === 'e_mustChange') { await loadMe(); render(); }
  if (key === 'e_state') render();
  toast(t(key), true);
}
function go(h) { if (location.hash === h) render(); else location.hash = h; }

/* ---------- Building blocks ---------- */
const PATHS = {
  list: 'M8 6h12M8 12h12M8 18h12M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  plus: 'M12 5v14M5 12h14',
  log: 'M12 7v5l3 2M21 12a9 9 0 1 1-3-6.7M21 3v5h-5',
  out: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h9',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.2.8 3.5 2.6 3.5 5.5',
  check: 'M5 12.5l4.5 4.5L19 7',
  phone: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2',
  key: 'M14.5 9.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0zM13.2 12.7L20 19.5M17 16.5l2-2M15 14.5l2-2',
  card: 'M3 6h18v12H3zM3 10h18M7 15h4',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.8-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.1 14H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.8 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 20.9 10H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;
const initials = n => esc(String(n).split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase());
function meter(status) {
  const at = STEPS.indexOf(status);
  return `<div class="meter" aria-hidden="true">${STEPS.map((s, k) => `<i class="${k <= at ? 'on' : ''}"></i>`).join('')}</div>`;
}
function shell(html) {
  const h = location.hash, role = me.role;
  const link = (to, n, k) => `<a href="${to}"${h === to || (to === '#/home' && !h.startsWith('#/', 0)) ? ' aria-current="page"' : ''}>${icon(n)}<span>${t(k)}</span></a>`;
  const nav = me.mustChange ? '' : role === 'customer' ? link('#/home', 'list', 'myClaims') + link('#/new', 'plus', 'newClaim')
    : role === 'staff' ? link('#/home', 'list', 'allClaims') + link('#/new', 'plus', 'newClaim') + link('#/audit', 'log', 'audit')
    : link('#/home', 'list', 'allClaims') + link('#/new', 'plus', 'newClaim') + link('#/users', 'people', 'users') + link('#/transactions', 'card', 'transactions') + link('#/settings', 'gear', 'settings') + link('#/audit', 'log', 'audit');
  return `<div class="shell"><aside>
      <div class="who"><i>${initials(me.name)}</i><div><strong>${esc(me.name)}</strong><small>${t(role)}</small></div></div>
      <nav>${nav}${me.mustChange ? '' : link('#/account', 'key', 'account')}
      <button type="button" data-act="logout">${icon('out')}<span>${t('signOut')}</span></button></nav>
    </aside><div class="page">${html}</div></div>`;
}

/* ---------- Public home with sign-in ---------- */
function home() {
  const ticks = ['p1', 'p2', 'p3'].map(k => `<li>${icon('check')}<span>${t('hero_' + k)}</span></li>`).join('');
  const trust = [['t_fee', 'shield'], ['sg1', 'card'], ['sg2', 'people'], ['sg3', 'log']]
    .map(([k, n]) => `<li>${icon(n)}<div><h3>${t(k)}</h3><p>${t(k + 'd')}</p></div></li>`).join('');
  const card = (n, img) => `<figure class="lp-card"><img src="img/${img}" alt="${t('alt' + n)}" width="1600" height="900" loading="lazy">
      <figcaption><span class="step">${t('step')} ${n}</span><h3>${t('c' + n)}</h3><p>${t('c' + n + 'd')}</p></figcaption></figure>`;
  const biz = ['b1', 'b2', 'b3', 'b4', 'b5'].map(k => `<li>${icon('check')}<span>${t(k)}</span></li>`).join('');
  const stages = STEPS.map((s, k) => `<li><b>${k + 1}</b><h3>${t('s_' + s)}</h3><p>${t('st_' + s)}</p></li>`).join('');
  const faq = [1, 2, 3, 4, 5, 6, 7].map(n => `<details><summary>${t('faq' + n + 'q')}</summary><p>${t('faq' + n + 'a')}</p></details>`).join('');
  const help = settings.contact ? t('helpCompany', { company: esc(settings.company || 'Monetra'), contact: esc(settings.contact) }) : t('helpGeneric');
  return `<section class="lp-hero">
      <div><p class="eyebrow">${settings.company ? esc(settings.company) + ' &middot; ' : ''}${t('eyebrow')}</p>
        <h1>${t('homeTitle')}</h1><p class="lead">${t('homeIntro')}</p><ul class="ticks">${ticks}</ul>
        ${homeBox()}</div>
      <figure class="lp-photo"><img src="img/hero-phone.jpg" alt="${t('altHero')}" width="1600" height="1068">
        <figcaption>${icon('phone')}<span>${t('heroChip')}<small>${t('heroChipd')}</small></span></figcaption></figure>
    </section>
    <ul class="trust">${trust}</ul>
    ${tracked ? trackView(tracked) : ''}
    <header class="lp-head"><p class="eyebrow dark">${t('how')}</p><h2>${t('howTitle')}</h2><p>${t('howIntro')}</p></header>
    <div class="lp-cards">${card(1, 'claim-laptop.jpg')}${card(2, 'team-review.jpg')}${card(3, 'refund-card.jpg')}</div>
    <section class="lp-stages"><header class="lp-head"><p class="eyebrow">${t('stEyebrow')}</p><h2>${t('stTitle')}</h2><p>${t('stIntro')}</p></header>
      <ol>${stages}</ol></section>
    <section class="lp-split"><figure><img src="img/team-desk.jpg" alt="${t('altBiz')}" width="1600" height="900" loading="lazy"><figcaption>${t('bizCaption')}</figcaption></figure>
      <div><p class="eyebrow dark">${t('bizEyebrow')}</p><h2 class="lp-h2">${t('bizTitle')}</h2><p class="lead">${t('bizText')}</p><ul class="checks">${biz}</ul>
        <a class="btn" href="#/services">${t('bizCta')}</a></div></section>
    <section class="lp-faq"><header class="lp-head"><p class="eyebrow dark">${t('faqEyebrow')}</p><h2>${t('faqTitle')}</h2></header><div>${faq}</div></section>
    <section class="lp-safe">${icon('shield')}<div><h2>${t('safeTitle')}</h2><p>${t('noFee')}</p></div></section>
    <section class="lp-help"><div><h2>${t('helpTitle')}</h2><p>${help}</p></div>
      <div class="actions"><button type="button" class="btn" data-tab="track">${t('tabTrack')}</button><a class="btn ghost" href="#/login">${t('tabLogin')}</a></div></section>
    <p class="credit">${t('credit')}</p>`;
}

/* Front page box: tracking with a code. Signing in and creating an account have their own page. */
function homeBox() {
  return `<form class="login" id="track-form" novalidate><h2>${t('trackTitle')}</h2><p class="hint intro">${t('trackIntro')}</p>
      <label>${t('code')}<input name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX" maxlength="12" required></label>
      <label>${t('phone4')}<input name="phone" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="1234" required></label>
      <button class="btn full">${t('track')}</button><p class="hint">${t('noFeeShort')}</p>
      <p class="login-foot"><a href="#/login">${t('signIn')}</a></p></form>`;
}

/* ---------- Sign-in pages (customers and team). Only the administrator creates accounts. ---------- */
const pwField = (name, label, auto, help) => `<label>${label}${help ? ` <small>${help}</small>` : ''}<span class="pw-in">
    <input name="${name}" type="password" autocomplete="${auto}" minlength="${auto === 'new-password' ? 10 : 1}" maxlength="200" required>
    <button type="button" class="peek" data-act="peek" aria-pressed="false">${t('show')}</button></span></label>`;
function authPage(mode) {
  const admin = mode === 'admin';
  const points = (admin ? ['adminP1', 'adminP2', 'adminP3'] : ['authP1', 'authP2', 'authP3']).map(k => `<li>${icon('check')}<span>${t(k)}</span></li>`).join('');
  const side = `<div class="auth-side${admin ? ' staff' : ''}"><div>
      <p class="eyebrow">${settings.company ? esc(settings.company) + ' &middot; ' : ''}${t(admin ? 'adminEyebrow' : 'eyebrow')}</p>
      <h1>${t(admin ? 'adminTitle' : 'authLoginTitle')}</h1>
      <p class="lead">${t(admin ? 'adminIntro' : 'authLoginIntro')}</p>
      <ul class="ticks">${points}</ul></div>
      <p class="auth-safe">${icon(admin ? 'key' : 'shield')}<span>${t(admin ? 'adminSafe' : 'noFeeShort')}</span></p></div>`;
  let form;
  if (admin) {
    form = `<form id="login-form" data-staff="1" novalidate>
      <span class="staff-tag">${icon('gear')}${t('adminTag')}</span>
      <h2>${t('adminLoginTitle')}</h2><p class="hint intro">${t('adminSub')}</p>
      <p class="form-error" role="alert" hidden></p>
      <label>${t('email')}<input name="email" type="email" autocomplete="username" required></label>
      ${pwField('password', t('password'), 'current-password')}
      <button class="btn full">${t('signIn')}</button>
      <p class="auth-alt"><a href="#/login">${icon('people')}<span>${t('customerSpace')}</span></a></p></form>`;
  } else {
    form = `<form id="login-form" novalidate>
      <h2>${t('signInTitle')}</h2><p class="hint intro">${t('loginSub')}</p>
      <p class="form-error" role="alert" hidden></p>
      <label>${t('email')}<input name="email" type="email" autocomplete="username" required></label>
      ${pwField('password', t('password'), 'current-password')}
      <button class="btn full">${t('signIn')}</button>
      <p class="auth-switch">${t('noAccount')}</p>
      <p class="auth-alt"><a href="#/" data-tab-link="track">${icon('log')}<span>${t('trackNoAccount')}</span></a></p></form>`;
  }
  return `<div class="auth"><div class="auth-card">${side}<div class="auth-form">${form}</div></div></div>`;
}
/* What a customer sees after entering their code: stage, amounts and dates only. */
function trackView(c) {
  const cur = c.tx.currency;
  return `<section class="panel track-result" id="track-result" tabindex="-1" aria-live="polite">
    <div class="bar"><div><p class="eyebrow dark">${t('trackResult')}</p><h2>${esc(c.ref)} &middot; ${t('welcome')} ${esc(c.firstName)}</h2></div>${badge(c.status)}</div>
    ${progress(c)}
    <dl class="cols">${row(t('merchant'), `${esc(c.tx.label)} &middot; ${day(c.tx.date)}`)}${row(t('reason'), t('r_' + c.reason))}
      ${row(t('paid'), money(c.tx.amount, cur))}${row(t('claimed'), money(c.claimed, cur))}
      ${row(t('agreed'), c.agreed === null ? t('pending') : money(c.agreed, cur))}${row(t('destination'), payoutText(c))}
      ${row(t('lastUpdate'), when(c.updatedAt))}</dl>
    <p class="notice">${t('noFee')}</p>
    <div class="bar"><p class="hint">${t('trackMore')}</p><button type="button" class="btn small alt" data-act="clear-track">${t('newSearch')}</button></div></section>`;
}

/* ---------- Claims ---------- */
function table(list, staff) {
  if (!list.length) return `<p class="empty">${t(staff ? 'noMatch' : 'noClaims')}</p>`;
  const body = list.map(c => `<tr><td data-l="${t('claim')}"><strong>${esc(c.ref)}</strong></td>${staff ? `<td data-l="${t('client')}">${esc(c.customer)}</td>` : ''}
      <td data-l="${t('merchant')}">${esc(c.tx.label)} <small class="empty">${esc(c.tx.ref)}</small></td><td class="num" data-l="${t('claimed')}">${money(c.claimed, c.tx.currency)}</td><td data-l="${t('status')}">${badge(c.status)}</td>
      <td><a class="btn small" href="#/claim/${esc(c.ref)}">${t('open')}</a></td></tr>`).join('');
  return `<div class="scroll"><table><thead><tr><th>${t('claim')}</th>${staff ? `<th>${t('client')}</th>` : ''}<th>${t('merchant')}</th><th class="num">${t('claimed')}</th><th>${t('status')}</th><th></th></tr></thead><tbody>${body}</tbody></table></div>`;
}
async function customerHome() {
  const { claims } = await api('GET', '/api/claims');
  const cards = claims.map(c => `<a class="panel claim" href="#/claim/${esc(c.ref)}"><div class="bar"><small>${esc(c.ref)}</small>${badge(c.status)}</div><strong>${esc(c.tx.label)}</strong>
      <p class="sum">${money(c.claimed, c.tx.currency)}</p>${meter(c.status)}<small>${t('r_' + c.reason)} &middot; ${day(c.tx.date)}</small></a>`).join('');
  return `<div class="bar"><div><h1>${t('welcome')}, ${esc(me.name)}</h1>${me.ref ? `<p class="my-no">${t('customerNo')} <code>${esc(me.ref)}</code></p>` : ''}</div><a class="btn" href="#/new">${t('newClaim')}</a></div><p class="notice">${t('noFee')}</p>
    <h2 class="sec">${t('myClaims')}</h2>${claims.length ? `<div class="two">${cards}</div>` : `<p class="empty">${t('noClaims')}</p>`}`;
}
async function newClaim() {
  freeTx = (await api('GET', '/api/open-transactions')).transactions;
  const team = me.role !== 'customer';
  const form = !freeTx.length ? `<p class="empty">${t(team ? 'noTxTeam' : 'noTx')}</p>` : `<form id="claim-form" novalidate>
    <label>${t('pickTx')}<select name="tx">${freeTx.map(x => `<option value="${esc(x.ref)}">${team ? esc(x.customer) + ' - ' : ''}${esc(x.label)} - ${day(x.date)} - ${money(x.amount, x.currency)}</option>`).join('')}</select></label>
    <label>${t('reason')}<select name="reason">${REASONS.map(r => `<option value="${r}">${t('r_' + r)}</option>`).join('')}</select></label>
    <label>${t('amount')} <small id="max"></small><input name="amount" type="number" min="0" step="any" inputmode="decimal" required></label>
    <label>${t('details')}<textarea name="details" rows="4" maxlength="2000" required></textarea></label>
    <button class="btn">${t('submit')}</button></form>`;
  return `<a href="#/home">&larr; ${t('back')}</a><h1>${t('newClaim')}</h1><p class="notice">${t(team ? 'newClaimTeam' : 'noFee')}</p><section class="panel">${form}</section>`;
}
function showMax() {
  const f = document.getElementById('claim-form');
  if (!f) return;
  const x = freeTx.find(v => v.ref === f.elements.tx.value);
  document.getElementById('max').textContent = `${t('max')}: ${money(x.amount, x.currency)}`;
  f.elements.amount.max = major(x.amount, x.currency);
  f.elements.amount.step = 1 / 10 ** decimals(x.currency);
}
function progress(c) {
  const at = STEPS.indexOf(c.status);
  const items = STEPS.map((s, i) => {
    const done = c.events.some(e => e.action === s);
    return `<li class="${done ? 'done' : ''} ${i === at ? 'now' : ''}"${i === at ? ' aria-current="step"' : ''}><b>${i + 1}</b><span>${t('s_' + s)}</span></li>`;
  }).join('');
  return `<ol class="steps">${items}</ol>${c.status === 'rejected' ? `<p>${badge('rejected')}</p>` : ''}`;
}
/* "MTN MoMo · REF123" once refunded; before that the method is not decided yet. */
const payoutText = c => (c.payout ? `${t('pm_' + c.payout.method)} &middot; <code>${esc(c.payout.ref)}</code>` : t('pending'));
function decision(c) {
  const next = isClosed(c.status) ? null : STEPS[STEPS.indexOf(c.status) + 1], cur = c.tx.currency;
  if (!next) return `<section class="panel"><h2>${t('decision')}</h2><p>${t('closed')}</p></section>`;
  const payout = `<p class="hint">${t('payoutHelp', { amount: money(c.agreed, cur) })}</p>
    <div class="methods" role="radiogroup" aria-label="${t('payoutMethod')}">${PAYOUT_METHODS.map((m, k) => `<label class="opt"><input type="radio" name="method" value="${m}"${k === 0 ? ' checked' : ''}>
      <span class="opt-box"><i class="pm ${m}" aria-hidden="true"></i><span>${t('pm_' + m)}</span></span></label>`).join('')}</div>
    <label>${t('payoutRef')} <small>${t('payoutRefHelp')}</small><input id="payref" maxlength="100" autocomplete="off" spellcheck="false"></label>`;
  return `<section class="panel"><h2>${t('decision')}</h2>
    ${next === 'verification' ? `<label>${t('setAmount')} <small>${t('max')}: ${money(c.claimed, cur)}</small><input id="amt" type="number" min="0" max="${major(c.claimed, cur)}" step="${1 / 10 ** decimals(cur)}" value="${major(c.claimed, cur)}"></label>` : ''}
    ${next === 'refunded' && c.verifiedByMe ? `<p class="notice">${t('e_samePerson')}</p>` : ''}
    ${next === 'refunded' ? `<p class="notice">${t('refundNote')}</p>${c.verifiedByMe ? '' : payout}` : ''}
    <label>${t('comment')}<textarea id="note" rows="3" maxlength="1000"></textarea></label>
    <div class="actions"><button type="button" class="btn" data-advance="${esc(c.ref)}"${next === 'refunded' && c.verifiedByMe ? ' disabled' : ''}>${t('to_' + next)}</button>
    <button type="button" class="btn danger" data-reject="${esc(c.ref)}">${t('reject')}</button></div></section>`;
}
function eventText(e) {
  return STEPS.includes(e.action) || e.action === 'rejected' ? badge(e.action) : `<strong>${t('a_' + e.action)}</strong>`;
}
async function claimPage(ref) {
  let c;
  try { c = (await api('GET', '/api/claims/' + encodeURIComponent(ref))).claim; }
  catch (e) { if (e.key !== 'e_notFound') throw e; return `<p class="empty">${t('e_notFound')}</p><a href="#/home">${t('back')}</a>`; }
  const x = c.tx, staff = me.role !== 'customer';
  const events = c.events.map(e => `<li><time>${when(e.at)}</time><div>${eventText(e)} ${esc(e.by)}${e.note ? `<p>${esc(e.note)}</p>` : ''}</div></li>`).reverse().join('');
  const codeBox = `<section class="panel code-box"><div><h2>${t('codeTitle')}</h2><p class="hint">${t(staff ? 'codeHelp' : 'codeHelpCustomer')}</p>
      ${staff && !c.customerHasPhone ? `<p class="notice bad">${t('noPhone')}</p>` : ''}</div>
      <div class="code-line"><code class="pw">${esc(c.code)}</code><button type="button" class="btn small alt" data-copy="${esc(c.code)}">${t('copy')}</button></div></section>`;
  return `<a href="#/home">&larr; ${t('back')}</a><div class="bar"><h1>${esc(c.ref)}</h1>${badge(c.status)}</div>
    ${codeBox}<section class="panel"><h2>${t('progress')}</h2>${progress(c)}</section>
    <div class="two"><section class="panel"><dl>
      ${row(t('client'), esc(c.customer))}${row(t('merchant'), `${esc(x.label)} (${esc(x.ref)})`)}${row(t('date'), day(x.date))}
      ${row(t('reason'), t('r_' + c.reason))}${row(t('paid'), money(x.amount, x.currency))}${row(t('claimed'), money(c.claimed, x.currency))}
      ${row(t('agreed'), c.agreed === null ? t('pending') : money(c.agreed, x.currency))}${row(t('destination'), payoutText(c))}
    </dl><p class="quote">${esc(c.details)}</p></section>
    <section class="panel"><h2>${t('history')}</h2><ul class="events">${events}</ul></section></div>
    ${staff ? decision(c) : ''}<p class="notice">${t('noFee')}</p>`;
}
async function teamHome() {
  const { claims } = await api('GET', '/api/claims');
  const n = f => claims.filter(f).length;
  const stat = (k, v) => `<div class="panel stat"><span>${t(k)}</span><b>${v}</b></div>`;
  const list = filter === 'all' ? claims : claims.filter(c => c.status === filter);
  const chips = ['all'].concat(STEPS, 'rejected').map(s => `<button type="button" data-filter="${s}" aria-pressed="${filter === s}">${s === 'all' ? t('all') : t('s_' + s)} <b>${s === 'all' ? claims.length : n(c => c.status === s)}</b></button>`).join('');
  const setup = me.role === 'admin' && !settings.company ? `<p class="notice">${t('setupNeeded')}</p>` : '';
  return `<h1>${t('overview')}</h1>${setup}
    <div class="stats">${stat('total', claims.length)}${stat('openCount', n(c => !isClosed(c.status)))}${stat('refundedCount', n(c => c.status === 'refunded'))}${stat('rejectedCount', n(c => c.status === 'rejected'))}</div>
    <section class="panel"><h2>${t('allClaims')}</h2><input id="search" type="search" aria-label="${t('search')}" placeholder="${t('search')}"><div class="chips">${chips}</div>${table(list, true)}</section>`;
}
async function auditPage() {
  const { events } = await api('GET', '/api/audit');
  const items = events.map(e => `<li><time>${when(e.at)}</time><div>${e.claim ? `<a href="#/claim/${esc(e.claim)}">${esc(e.claim)}</a> ` : ''}${eventText(e)} ${esc(e.by)}${e.note ? `<p>${esc(e.note)}</p>` : ''}</div></li>`).join('');
  return `<h1>${t('audit')}</h1><section class="panel"><ul class="events">${items || `<li>${t('noClaims')}</li>`}</ul></section>`;
}

/* ---------- Account ---------- */
function passwordPage() {
  return `<h1>${t('changePw')}</h1>${me.mustChange ? `<p class="notice">${t('mustChange')}</p>` : ''}
    <section class="panel narrow"><form id="pw-form" novalidate>
      <label>${t('currentPw')}<input name="current" type="password" autocomplete="current-password" required></label>
      <label>${t('newPw')} <small>${t('pwRule')}</small><input name="next" type="password" autocomplete="new-password" minlength="10" required></label>
      <label>${t('newPw2')}<input name="next2" type="password" autocomplete="new-password" minlength="10" required></label>
      <button class="btn">${t('save')}</button></form></section>`;
}

/* ---------- Admin ---------- */
function secretBox() {
  if (!secret) return '';
  const s = secret; secret = null;
  /* Everything the person needs to sign in, ready to copy into a private message or print. */
  const all = [s.name && `${t('name')}: ${s.name}`, s.ref && `${t('customerNo')}: ${s.ref}`, `${t('email')}: ${s.email}`,
    `${t('tempPw')}: ${s.password}`, `${t('signInAt')}: ${location.origin}/#/login`].filter(Boolean).join('\n');
  return `<section class="panel secret" role="alert"><h2>${s.ref ? t('handTitle', { name: esc(s.name) }) : t('secretTitle', { email: esc(s.email) })}</h2>
    <dl class="hand">${s.ref ? row(t('customerNo'), `<code>${esc(s.ref)}</code>`) : ''}${row(t('email'), esc(s.email))}${row(t('tempPw'), `<code class="pw">${esc(s.password)}</code>`)}</dl>
    <p><button type="button" class="btn small" data-copy="${esc(all)}">${t('copyAll')}</button> <button type="button" class="btn small alt" data-copy="${esc(s.password)}">${t('copy')}</button></p>
    <p>${t('secretHelp')}</p></section>`;
}
async function usersPage() {
  const { users } = await api('GET', '/api/users');
  const waiting = users.filter(u => !u.approved).length;
  const rows = users.map(u => {
    const self = u.email === me.email;
    const state = !u.approved ? `<span class="badge waiting">${t('awaiting')}</span>` : !u.active ? `<span class="badge rejected">${t('inactive')}</span>` : u.mustChange ? `<span class="badge approved">${t('tempPending')}</span>` : `<span class="badge refunded">${t('active')}</span>`;
    const phoneBtn = `<button type="button" class="btn small alt" data-phone-edit="${u.id}" data-cur="${esc(u.phone || '')}">${t('editPhone')}</button> `;
    const delBtn = !self && u.role !== 'admin' ? ` <button type="button" class="btn small danger" data-deluser="${u.id}" data-email="${esc(u.email)}">${t('del')}</button>` : '';
    const acts = (!u.approved ? `<button type="button" class="btn small" data-activate="${u.id}">${t('approve')}</button>
      <button type="button" class="btn small danger" data-refuse="${u.id}" data-email="${esc(u.email)}">${t('refuse')}</button>`
      : phoneBtn + (self ? `<small class="empty">(${t('you')})</small>` : `<button type="button" class="btn small alt" data-reset="${u.id}" data-email="${esc(u.email)}">${t('resetPw')}</button>
      <button type="button" class="btn small ${u.active ? 'danger' : ''}" data-${u.active ? 'deactivate' : 'activate'}="${u.id}" data-email="${esc(u.email)}">${t(u.active ? 'deactivate' : 'activate')}</button>`)) + delBtn;
    return `<tr><td data-l="${t('name')}"><strong>${esc(u.name)}</strong>${u.ref ? `<br><small class="empty">${esc(u.ref)}</small>` : ''}</td><td data-l="${t('email')}">${esc(u.email)}</td><td data-l="${t('phone')}">${u.phone ? esc(u.phone) : '<small class="empty">-</small>'}</td><td data-l="${t('country')}">${u.country ? `<span class="country"><i class="flag ${esc(u.country.toLowerCase())}" aria-hidden="true"></i>${t('country_' + u.country)}</span>` : '<small class="empty">-</small>'}</td><td data-l="${t('role')}">${t('role_' + u.role)}</td><td data-l="${t('status')}">${state}</td><td class="actions">${acts}</td></tr>`;
  }).join('');
  return `<h1>${t('users')}</h1>${secretBox()}${waiting ? `<p class="notice">${t('waitingNotice', { n: waiting })}</p>` : ''}
    <section class="panel"><h2>${t('addUser')}</h2><form id="user-form" class="grid3" novalidate>
      <label>${t('name')}<input name="name" maxlength="100" required></label>
      <label>${t('email')}<input name="email" type="email" maxlength="254" required></label>
      <label>${t('phone')} <small>${t('phoneHelp')}</small><input name="phone" type="tel" maxlength="30" placeholder="+237 6 71 23 45 67"></label>
      <label>${t('role')}<select name="role">${['customer', 'staff', 'admin'].map(r => `<option value="${r}">${t('role_' + r)}</option>`).join('')}</select></label>
      <button class="btn">${t('create')}</button></form></section>
    <section class="panel"><input id="search" type="search" aria-label="${t('search')}" placeholder="${t('search')}"><div class="scroll"><table><thead><tr><th>${t('name')}</th><th>${t('email')}</th><th>${t('phone')}</th><th>${t('country')}</th><th>${t('role')}</th><th>${t('status')}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}
async function transactionsPage() {
  const { transactions: all } = await api('GET', '/api/transactions');
  /* Currency filter: "XAF" shows only XAF payments, "EUR" only EUR payments. */
  const used = [...new Set(all.map(x => x.currency))];
  if (txCur !== 'all' && !used.includes(txCur)) txCur = 'all';
  const transactions = txCur === 'all' ? all : all.filter(x => x.currency === txCur);
  const sum = cur => all.filter(x => x.currency === cur).reduce((s, x) => s + x.amount, 0);
  const chips = used.length > 1 ? `<div class="chips">${['all'].concat(used).map(c => `<button type="button" data-txcur="${c}" aria-pressed="${txCur === c}">${c === 'all' ? t('allCurrencies') : c} <b>${c === 'all' ? all.length : all.filter(x => x.currency === c).length}</b></button>`).join('')}</div>` : '';
  const totals = used.length ? `<div class="stats">${used.filter(c => txCur === 'all' || c === txCur).map(c => `<div class="panel stat"><span>${t('txTotal', { cur: c })}</span><b>${money(sum(c), c)}</b></div>`).join('')}</div>` : '';
  const rows = transactions.map(x => `<tr><td data-l="Ref"><strong>${esc(x.ref)}</strong><br>${kindTag(x.kind)}</td><td data-l="${t('client')}">${esc(x.customer)}<br><small class="empty">${esc(x.email)}</small></td>
    <td data-l="${t('merchant')}">${esc(x.label)}<br><small class="empty">${day(x.date)}</small></td><td data-l="${t('payMethod')}">${x.method ? t('pm_' + x.method) : '-'}</td>
    <td class="num" data-l="${t('paid')}">${money(x.amount, x.currency)}${x.correctedAt ? `<br><small class="fixed-tag" title="${esc(when(x.correctedAt))}">${t('corrected')}</small>` : ''}</td>
    <td data-l="${t('claimed2')}">${x.claim ? `<a href="#/claim/${esc(x.claim)}">${esc(x.claim)}</a>` : '-'}</td>
    <td class="acts"><div><a class="btn small" href="#/receipt/${x.id}">${t('receipt')}</a>${x.claim ? '' : `<button type="button" class="btn small alt" data-fix="${x.id}">${t('fix')}</button><button type="button" class="btn small alt" data-deltx="${x.id}" data-ref="${esc(x.ref)}">${t('del')}</button>`}</div></td></tr>`).join('');
  const fixing = all.find(x => x.id === fixTx && !x.claim);
  return `<h1>${t('transactions')}</h1>
    <p class="notice">${t('currencyNow', { list: settings.currencies.join(', '), def: settings.currency })} <a href="#/settings">${t('settings')}</a></p>
    ${addTxForm()}
    <section class="panel"><h2>${t('importTx')}</h2><p>${t('csvHelp')}</p>
      <pre class="sample">reference,customer_email,description,date,amount,currency
TX-1001,client@example.com,Supermarket purchase,2026-11-03,45000,XAF
TX-1002,client@example.com,Airline ticket,2026-11-12,320.50,EUR</pre>
      <form id="import-form" novalidate><label>${t('chooseFile')}<input name="file" type="file" accept=".csv,text/csv"></label>
      <textarea name="csv" rows="6" spellcheck="false" aria-label="CSV"></textarea><div id="csv-errors"></div>
      <button class="btn">${t('import')}</button></form></section>
    ${totals}${fixing ? fixForm(fixing) : ''}<section class="panel"><input id="search" type="search" aria-label="${t('search')}" placeholder="${t('search')}">${chips}${transactions.length ? `<div class="scroll"><table><thead><tr><th>Ref</th><th>${t('client')}</th><th>${t('merchant')}</th><th>${t('payMethod')}</th><th class="num">${t('paid')}</th><th>${t('claimed2')}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="empty">${t('noTxYet')}</p>`}</section>`;
}
/* Correcting a typing mistake. The old values and the reason are kept in the activity log. */
function fixForm(x) {
  const d = decimals(x.currency);
  return `<section class="panel fix-panel" id="fix-panel" tabindex="-1"><h2>${t('fixTitle', { ref: esc(x.ref) })}</h2><p class="hint">${t('fixHelp')}</p>
    <form id="fix-form" data-id="${x.id}" novalidate><div class="grid3">
    <label>${t('amountIn', { cur: x.currency })}<span class="amount-in"><input name="amount" type="number" min="0" step="${1 / 10 ** d}" inputmode="decimal" value="${major(x.amount, x.currency).toFixed(d)}" required><span class="suffix">${x.currency}</span></span></label>
    <label>${t('date')}<input name="date" type="date" max="${new Date().toISOString().slice(0, 10)}" value="${esc(x.date)}" required></label>
    <label>${t('payMethod')}<select name="method">${methodOpts(x.method)}</select></label>
    <label>${t('txKind')}<select name="kind">${TX_KINDS.map(k => `<option value="${k}"${k === x.kind ? ' selected' : ''}>${t('kind_' + k)}</option>`).join('')}</select></label>
    <label class="wide">${t('description')}<input name="label" maxlength="200" value="${esc(x.label)}" required></label>
    <label class="wide">${t('fixReason')}<input name="reason" maxlength="300" required placeholder="${t('fixReasonPh')}"></label>
    </div><div class="fix-acts"><button type="button" class="btn alt" data-act="cancel-fix">${t('cancel')}</button><button class="btn">${t('save')}</button></div></form></section>`;
}
/* Printable receipt for one payment received, to hand to the customer. */
async function receiptPage(id) {
  const { transaction: x } = await api('GET', '/api/transactions/' + id);
  const company = settings.company || 'Monetra';
  return `<div class="bar no-print"><a href="#/transactions">&larr; ${t('back')}</a><button type="button" class="btn" data-act="print">${t('print')}</button></div>
    <article class="panel receipt">
      <header class="receipt-head"><div class="receipt-co"><img src="logo.svg" width="44" height="44" alt=""><div><strong>${esc(company)}</strong>${settings.contact ? `<small>${esc(settings.contact)}</small>` : ''}</div></div>
        <div class="receipt-no"><p class="eyebrow dark">${t(x.kind === 'deposit' ? 'receiptTitleDep' : 'receiptTitle')}</p><h1>${esc(x.ref)}</h1></div></header>
      <div class="receipt-amount"><span>${t(x.kind === 'deposit' ? 'amountDeposited' : 'amountReceived')}</span><b>${money(x.amount, x.currency)}</b></div>
      <dl class="cols">${row(t('receivedFrom'), `${esc(x.customer)}${x.customerRef ? ` &middot; ${esc(x.customerRef)}` : ''}<br><small>${esc(x.email)}${x.phone ? ' &middot; ' + esc(x.phone) : ''}</small>`)}
        ${row(t('paidOn'), day(x.date))}${row(t('payMethod'), x.method ? t('pm_' + x.method) : '-')}
        ${row(t('description'), esc(x.label))}${row(t('recordedOn'), when(x.createdAt))}
        ${x.correctedAt ? row(t('correctedOn'), when(x.correctedAt)) : ''}</dl>
      <p class="receipt-note">${t(x.kind === 'deposit' ? 'receiptNoteDep' : 'receiptNote', { company: esc(company) })}</p>
      <div class="receipt-sign"><span>${t('signature')}</span><small>${t('printedOn', { d: when(new Date().toISOString()) })}</small></div>
    </article>`;
}
const curName = c => `${c} - ${t('cur_' + c)}`;
function settingsPage() {
  const boxes = settings.choices.map(c => `<label class="check"><input type="checkbox" name="currencies" value="${c}"${settings.currencies.includes(c) ? ' checked' : ''}> ${curName(c)}</label>`).join('');
  const opts = settings.choices.map(c => `<option value="${c}"${c === settings.currency ? ' selected' : ''}>${curName(c)}</option>`).join('');
  return `<h1>${t('settings')}</h1><section class="panel narrow"><form id="settings-form" novalidate>
    <label>${t('company')}<input name="company" maxlength="100" value="${esc(settings.company)}" required></label>
    <label>${t('contact')} <small>${t('contactHelp')}</small><input name="contact" maxlength="200" value="${esc(settings.contact)}"></label>
    <fieldset><legend>${t('currenciesUsed')}</legend><p class="hint">${t('currenciesHelp')}</p>${boxes}</fieldset>
    <label>${t('defaultCurrency')}<select name="currency">${opts}</select></label>
    <button class="btn">${t('save')}</button></form></section>`;
}
/* The admin picks the currency first; the amount field then works only in that currency
   (whole francs for XAF, cents allowed for EUR) and shows the amount as it will be saved. */
const TX_KINDS = ['payment', 'deposit'];
const kindSeg = on => TX_KINDS.map(k => `<label><input type="radio" name="kind" value="${k}"${k === on ? ' checked' : ''}><span><b>${t('kind_' + k)}</b><small>${t('kindHelp_' + k)}</small></span></label>`).join('');
const kindTag = k => `<span class="kind-tag ${k === 'deposit' ? 'dep' : ''}">${t('kind_' + (k || 'payment'))}</span>`;
function addTxForm() {
  const cur = settings.currencies.includes(settings.currency) ? settings.currency : settings.currencies[0];
  const seg = settings.currencies.map(c => `<label><input type="radio" name="currency" value="${c}"${c === cur ? ' checked' : ''}><span><b>${c}</b><small>${t('cur_' + c)}</small></span></label>`).join('');
  return `<section class="panel"><h2>${t('addTx')}</h2><form id="tx-form" novalidate>
    <div class="seg-row"><fieldset class="seg-field"><legend>${t('txKind')}</legend><div class="seg">${kindSeg('payment')}</div></fieldset>
    <fieldset class="seg-field"><legend>${t('currency')}</legend><div class="seg">${seg}</div></fieldset></div>
    <div class="grid3">
    <label>${t('reference')} <small>${t('refAuto')}</small><input name="ref" maxlength="100" placeholder="${t('refAutoPh')}"></label>
    <label>${t('customerEmail')}<input name="email" type="email" maxlength="254" required></label>
    <label>${t('description')}<input name="label" maxlength="200" required></label>
    <label>${t('date')}<input name="date" type="date" max="${new Date().toISOString().slice(0, 10)}" required></label>
    <label><span id="amt-label">${t('amountIn', { cur })}</span><span class="amount-in"><input name="amount" type="number" min="0" step="${1 / 10 ** decimals(cur)}" inputmode="decimal" placeholder="${cur === 'XAF' ? '45000' : '320.50'}" required><span class="suffix" id="amt-cur">${cur}</span></span>
      <small class="preview" id="amt-preview"></small></label>
    <label>${t('payMethod')}<select name="method">${methodOpts('cash')}</select></label>
    <button class="btn">${t('add')}</button></div></form></section>`;
}
/* Keeps the amount field in step with the chosen currency. */
function syncTxForm() {
  const f = document.getElementById('tx-form');
  if (!f) return;
  const cur = f.elements.currency.value || settings.currency, a = f.elements.amount;
  document.getElementById('amt-label').textContent = t('amountIn', { cur });
  document.getElementById('amt-cur').textContent = cur;
  a.step = 1 / 10 ** decimals(cur);
  a.placeholder = cur === 'XAF' ? '45000' : '320.50';
  const n = Number(String(a.value).replace(',', '.'));
  document.getElementById('amt-preview').textContent = a.value && n > 0 ? '= ' + money(Math.round(n * 10 ** decimals(cur)), cur) : '';
}

/* ---------- Rendering ---------- */
const isAuth = h => h === '#/login' || h === '#/admin';
async function screen() {
  const h = location.hash;
  const pub = pageFromHash(h);
  if (pub) return sitePage(pub);
  if (h === '#/signup') { location.replace('#/login'); return ''; }   // old links: there is no sign-up any more
  if (isAuth(h)) { if (!me) return authPage(h.slice(2)); location.replace('#/home'); return ''; }
  if (!me) return home();
  if (me.mustChange || h === '#/account') return passwordPage();
  const m = h.match(/^#\/claim\/(CLM-\d+)$/);
  if (m) return claimPage(m[1]);
  if (me.role === 'customer') return h === '#/new' ? newClaim() : customerHome();
  if (h === '#/audit') return auditPage();
  if (me.role === 'admin') {
    if (h === '#/users') return usersPage();
    if (h === '#/transactions') return transactionsPage();
    const r = h.match(/^#\/receipt\/(\d+)$/);
    if (r) return receiptPage(r[1]);
    if (h === '#/settings') return settingsPage();
  }
  return teamHome();
}
async function render() {
  const my = ++seq;
  document.documentElement.lang = lang;
  document.getElementById('brand-sub').textContent = settings.company ? `${settings.company} · ${t('sub')}` : t('sub');
  const setText = (id, s) => { document.getElementById(id).textContent = s; };
  setText('foot-about', t('fAbout'));
  setText('foot', t('foot'));
  setText('foot-links-t', t('fLinks'));
  setText('foot-help-t', t('fHelp'));
  setText('foot-contact-t', t('fContact'));
  setText('foot-company', [settings.company && t('footCompany', { company: settings.company }), settings.contact && t('footContact', { contact: settings.contact })].filter(Boolean).join(' ') || t('fNoContact'));
  setText('foot-fee', t('noFee'));
  setText('foot-copy', `© ${new Date().getFullYear()} ${settings.company || 'Monetra'}`);
  document.getElementById('foot-help').innerHTML = me ? `<a href="#/home">${t('fMySpace')}</a>`
    : `<a href="#/" data-tab-link="track">${t('tabTrack')}</a><a href="#/login">${t('tabLogin')}</a>`;
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  let html;
  try { html = await screen(); }
  catch (e) {
    if (my !== seq) return;
    if (e instanceof ApiError && (e.key === 'e_session' || e.key === 'e_mustChange')) { await loadMe().catch(() => { me = null; }); return render(); }
    html = `<p class="notice">${t(e instanceof ApiError ? e.key : 'e_server')}</p>`;
  }
  if (my !== seq) return;
  const inside = me && !pageFromHash(location.hash);
  app.className = inside ? 'in' : isAuth(location.hash) ? 'auth-main' : '';
  app.innerHTML = inside ? shell(html) : html;
  siteNav();
  showMax();
  syncTxForm();
  if (wantTrack) focusTrack();
  const fp = document.getElementById('fix-panel');   // just opened a correction: bring it into view
  if (fp && fixTx !== fixShown) { fixShown = fixTx; fp.scrollIntoView({ behavior: 'smooth', block: 'center' }); fp.querySelector('[name=amount]').focus({ preventScroll: true }); }
  if (!fp) fixShown = null;
}
let fixShown = null;
function focusTrack() {
  wantTrack = false;
  const i = document.querySelector('#track-form input');
  if (!i) return;
  i.closest('form').scrollIntoView({ behavior: 'smooth', block: 'center' });
  i.focus({ preventScroll: true });
}

/* ---------- Events ---------- */
async function act(fn, okKey) {
  try { await fn(); if (okKey) toast(t(okKey)); render(); }
  catch (e) { oops(e); }
}
document.addEventListener('click', e => {
  const link = e.target.closest('[data-tab-link]');
  if (link) {
    if (document.getElementById('track-form')) { e.preventDefault(); focusTrack(); return; }   // already on the home page
    wantTrack = true;
  }
  const b = e.target.closest('button');
  if (!b || b.type === 'submit' && b.form) return;
  const d = b.dataset, note = document.getElementById('note');
  if (d.lang) { setLang(d.lang); render(); }
  else if (d.act === 'logout') act(async () => { await api('POST', '/api/logout'); me = null; tracked = null; location.hash = '#/'; });
  else if (d.act === 'peek') {
    const input = b.previousElementSibling, show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    b.textContent = t(show ? 'hide' : 'show');
    b.setAttribute('aria-pressed', show);
  }
  else if (d.tab) focusTrack();
  else if (d.txcur) { txCur = d.txcur; render(); }
  else if (d.fix) { fixTx = Number(d.fix); render(); }
  else if (d.act === 'cancel-fix') { fixTx = null; render(); }
  else if (d.act === 'print') window.print();
  else if (d.act === 'clear-track') { tracked = null; render(); }
  else if (d.phoneEdit) {
    const phone = prompt(t('promptPhone'), d.cur);
    if (phone === null) return;
    act(() => api('POST', `/api/users/${d.phoneEdit}/phone`, { phone }), 'phoneSaved');
  }
  else if (d.filter) { filter = d.filter; render(); }
  else if (d.advance) {
    const amt = document.getElementById('amt'), payref = document.getElementById('payref'), method = document.querySelector('[name=method]:checked');
    act(() => api('POST', `/api/claims/${encodeURIComponent(d.advance)}/advance`, {
      note: note.value, amount: amt ? amt.value : undefined, method: method ? method.value : undefined, payoutRef: payref ? payref.value : undefined
    }), 'saved');
  } else if (d.reject) act(() => api('POST', `/api/claims/${encodeURIComponent(d.reject)}/reject`, { note: note.value }), 'saved');
  else if (d.copy) { navigator.clipboard && navigator.clipboard.writeText(d.copy).then(() => toast(t('copied'))); }
  else if (d.reset) {
    if (!confirm(t('confirmReset', { email: d.email }))) return;
    act(async () => { secret = await api('POST', `/api/users/${d.reset}/reset`); });
  } else if (d.deactivate) {
    if (!confirm(t('confirmDeactivate', { email: d.email }))) return;
    act(() => api('POST', `/api/users/${d.deactivate}/deactivate`));
  } else if (d.refuse) {
    if (!confirm(t('confirmRefuse', { email: d.email }))) return;
    act(() => api('POST', `/api/users/${d.refuse}/deactivate`));
  } else if (d.activate) act(() => api('POST', `/api/users/${d.activate}/activate`));
  else if (d.deluser) {
    if (!confirm(t('confirmDeleteUser', { email: d.email }))) return;
    act(() => api('POST', `/api/users/${d.deluser}/delete`), 'userDeleted');
  }
  else if (d.deltx) {
    if (!confirm(t('confirmDelete', { ref: d.ref }))) return;
    act(() => api('POST', `/api/transactions/${d.deltx}/delete`), 'deleted');
  }
});
document.addEventListener('change', e => {
  if (e.target.name === 'tx') showMax();
  if (e.target.name === 'currency' && e.target.form && e.target.form.id === 'tx-form') syncTxForm();
  if (e.target.name === 'file' && e.target.files[0]) {
    const r = new FileReader();
    r.onload = () => { e.target.form.elements.csv.value = r.result; };
    r.readAsText(e.target.files[0]);
  }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, f = form.elements, btn = form.querySelector('button:not([type=button])');
  if (btn) btn.disabled = true;
  try {
    if (form.id === 'track-form') {
      tracked = (await api('POST', '/api/track', { code: f.code.value, phone: f.phone.value })).claim;
      await render();
      const box = document.getElementById('track-result');
      if (box) { box.scrollIntoView({ behavior: 'smooth', block: 'start' }); box.focus({ preventScroll: true }); }
    } else if (form.id === 'login-form') {
      await api('POST', '/api/login', { email: f.email.value, password: f.password.value });
      await loadMe();
      /* The /admin page is for the team only: a customer account is signed out again. */
      if (form.dataset.staff && me && me.role === 'customer') {
        await api('POST', '/api/logout').catch(() => {});
        me = null;
        throw new ApiError('e_notStaff');
      }
      tracked = null;
      go('#/home');
    } else if (form.id === 'claim-form') {
      const { ref } = await api('POST', '/api/claims', { tx: f.tx.value, reason: f.reason.value, amount: f.amount.value, details: f.details.value });
      toast(t('submitted'));
      go('#/claim/' + ref);
    } else if (form.id === 'pw-form') {
      if (f.next.value !== f.next2.value) throw new ApiError('e_pwMatch');
      await api('POST', '/api/password', { current: f.current.value, next: f.next.value });
      await loadMe();
      toast(t('pwChanged'));
      go('#/home');
    } else if (form.id === 'user-form') {
      secret = await api('POST', '/api/users', { name: f.name.value, email: f.email.value, phone: f.phone.value, role: f.role.value });
      render();
    } else if (form.id === 'import-form') {
      const { count } = await api('POST', '/api/transactions/import', { csv: f.csv.value });
      toast(t('imported', { n: count }));
      render();
    } else if (form.id === 'tx-form') {
      const { ref } = await api('POST', '/api/transactions', { ref: f.ref.value, email: f.email.value, label: f.label.value, date: f.date.value, amount: f.amount.value, currency: f.currency.value, method: f.method.value, kind: f.kind.value });
      toast(t('txAddedRef', { ref }));
      render();
    } else if (form.id === 'fix-form') {
      await api('POST', `/api/transactions/${form.dataset.id}/correct`, { amount: f.amount.value, date: f.date.value, method: f.method.value, kind: f.kind.value, label: f.label.value, reason: f.reason.value });
      fixTx = null;
      toast(t('txCorrected'));
      render();
    } else if (form.id === 'settings-form') {
      const currencies = [...form.querySelectorAll('[name=currencies]:checked')].map(b => b.value);
      await api('POST', '/api/settings', { company: f.company.value, contact: f.contact.value, currencies, currency: f.currency.value });
      await loadMe();
      toast(t('save') + ' ✓');
      render();
    }
  } catch (err) {
    if (err instanceof ApiError && err.key === 'e_csv') {
      const lines = err.data.lines.map(l => `<li>${t('line')} ${l.line}: ${t(l.error)}</li>`).join('');
      document.getElementById('csv-errors').innerHTML = `<div class="notice bad"><p>${t('e_csv')}</p><ul>${lines}</ul>${err.data.more ? `<p>${t('more', { n: err.data.more })}</p>` : ''}</div>`;
    } else if (form.querySelector('.form-error')) {   // sign-in / sign-up: show the problem inside the form
      const box = form.querySelector('.form-error');
      box.textContent = t(err instanceof ApiError ? err.key : 'e_server');
      box.hidden = false;
    } else oops(err);
  } finally { if (btn && btn.isConnected) btn.disabled = false; }
});
document.addEventListener('input', e => {
  if (e.target.name === 'amount' && e.target.form && e.target.form.id === 'tx-form') return syncTxForm();
  if (e.target.id !== 'search') return;
  const v = e.target.value.trim().toLowerCase();
  document.querySelectorAll('tbody tr').forEach(r => { r.hidden = !r.textContent.toLowerCase().includes(v); });
});
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); app.focus({ preventScroll: true }); });

loadMe().catch(() => {}).then(render);
