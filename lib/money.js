'use strict';
/* Amounts are stored as whole numbers in the currency's smallest unit (cents, or francs for XAF),
   so there are no rounding errors. */
const CURRENCIES = new Set(Intl.supportedValuesOf('currency'));

const validCurrency = c => typeof c === 'string' && CURRENCIES.has(c);
const decimals = c => new Intl.NumberFormat('en', { style: 'currency', currency: c }).resolvedOptions().maximumFractionDigits;

/* "1500", "1500.5", "1 500,50" -> smallest units, or null if invalid, zero, or too precise. */
function toMinor(value, currency) {
  if (!validCurrency(currency)) return null;
  const s = String(value == null ? '' : value).replace(/[\s  ]/g, '');
  const m = s.match(/^(\d{1,13})(?:[.,](\d+))?$/);
  if (!m) return null;
  const d = decimals(currency), frac = m[2] || '';
  if (frac.length > d) return null;
  const n = Number(m[1]) * 10 ** d + Number(frac.padEnd(d, '0') || 0);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

module.exports = { validCurrency, decimals, toMinor };
