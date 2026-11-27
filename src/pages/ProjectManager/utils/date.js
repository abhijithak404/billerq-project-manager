// Date helpers. All API dates are local 'YYYY-MM-DD' strings (no timezone drift).

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86400000;

export function parseDate(value) {
  if (value instanceof Date) return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const d = new Date(value);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function toISODate(date) {
  const d = parseDate(date);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export const today = () => parseDate(new Date());
export const addDays = (date, n) => {
  const d = parseDate(date);
  d.setDate(d.getDate() + n);
  return d;
};
export const startOfMonth = (date) => {
  const d = parseDate(date);
  return new Date(d.getFullYear(), d.getMonth(), 1);
};
export const startOfYear = (date) => new Date(parseDate(date).getFullYear(), 0, 1);
/** Monday-based week (Indian business week). */
export const startOfWeek = (date) => {
  const d = parseDate(date);
  const offset = (d.getDay() + 6) % 7;
  return addDays(d, -offset);
};
export const endOfWeek = (date) => addDays(startOfWeek(date), 6);
export const diffDays = (a, b) => Math.round((parseDate(a) - parseDate(b)) / DAY_MS);

/** 05 Dec 2026 */
export function formatDate(value) {
  if (!value) return '—';
  const d = parseDate(value);
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Relative label for due dates: Today, Tomorrow, or DD MMM YYYY. */
export function formatDueDate(value, now = today()) {
  const delta = diffDays(value, now);
  if (delta === 0) return 'Today';
  if (delta === 1) return 'Tomorrow';
  return formatDate(value);
}

export function timeAgo(isoDateTime, now = new Date()) {
  const mins = Math.max(0, Math.round((now - new Date(isoDateTime)) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return formatDate(isoDateTime);
}
