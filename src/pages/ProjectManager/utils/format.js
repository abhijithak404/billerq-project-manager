const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** ₹1,25,000 (Indian digit grouping, no paise). */
export const formatINR = (amount) => inr.format(Math.round(amount || 0));

/** Compact form for tight spaces: ₹1.25 L, ₹2.4 Cr. */
export function formatINRCompact(amount) {
  const n = Math.abs(amount || 0);
  if (n >= 1e7) return `₹${trim(n / 1e7)} Cr`;
  if (n >= 1e5) return `₹${trim(n / 1e5)} L`;
  return formatINR(amount);
}

const trim = (n) => n.toFixed(2).replace(/\.?0+$/, '');

export const pluralize = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}
