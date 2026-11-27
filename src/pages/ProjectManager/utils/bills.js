// Bills (receipts) attached to expenses.
//
// An expense carries `bill: { name, type, url, size? }` once a photo or PDF is attached. In
// BillerQ `url` comes from the file upload API; here a newly attached file is kept as a browser
// object URL for the session. Older mock entries only have `billAttached: true`, so they get a
// generated sample receipt so the viewer has something to show.
import { categoryStore, PAYMENT_MODES } from '../data/expenseCategories';
import { formatDate } from './date';
import { formatINR } from './format';

const MODE = Object.fromEntries(PAYMENT_MODES.map((m) => [m.value, m.label]));

/** Which shop a sample receipt comes from, by category. */
const SHOPS = {
  travel: ['Indian Oil · Fuel Station', 'Highway Fuels'],
  labour: ['Crew wage voucher', 'Daily wage voucher'],
  transport: ['Kerala Goods Carriers', 'Sree Durga Transports'],
  local_purchase: ['Bharath Hardwares', 'New India Electricals'],
  food: ['Hotel Annapoorna', 'Saravana Bhavan'],
  rental: ['Scaffold & Tools Rental Co.', 'Vijaya Hire Centre'],
  fees: ['KSEB Section Office', 'Electricity Board · Receipt'],
  misc: ['City Xerox & Prints', 'Stationery Corner'],
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** A plausible paper receipt as an SVG data URL. */
function sampleReceipt(e) {
  const shops = SHOPS[e.category] ?? SHOPS.misc;
  const shop = shops[e.id.length % shops.length];
  const no = (e.id.split('').reduce((n, c) => n + c.charCodeAt(0), 0) * 37) % 90000 + 10000;
  const words = String(e.description).split(' ');
  const lines = [];
  words.forEach((w) => {
    const last = lines[lines.length - 1];
    if (last && (last + ' ' + w).length <= 26) lines[lines.length - 1] = `${last} ${w}`;
    else lines.push(w);
  });
  const item = lines
    .slice(0, 3)
    .map((l, i) => `<text x="28" y="${214 + i * 20}" font-size="14">${esc(l)}</text>`)
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="520" viewBox="0 0 360 520" font-family="ui-monospace, Menlo, monospace" fill="#1e293b">
<rect width="360" height="520" fill="#fdfcf8"/>
<path d="M0 508 l12 12 l12-12 l12 12 l12-12 l12 12 l12-12 l12 12 l12-12 l12 12 l12-12 l12 12 l12-12 l12 12 l12-12 l12 12 l12-12 l12 12 l12-12 l12 12 l12-12 l12 12 l12-12 l12 12 l12-12 l12 12 l12-12 l12 12 l12-12 l12 12 l12-12 V520 H0z" fill="#f1f5f9"/>
<text x="180" y="52" font-size="17" font-weight="700" text-anchor="middle">${esc(shop)}</text>
<text x="180" y="76" font-size="12" text-anchor="middle" fill="#64748b">Kerala · GSTIN 32ABCDE${no}Z5</text>
<line x1="24" y1="100" x2="336" y2="100" stroke="#94a3b8" stroke-dasharray="4 4"/>
<text x="28" y="128" font-size="13">Bill No: ${no}</text>
<text x="332" y="128" font-size="13" text-anchor="end">${esc(formatDate(e.date))}</text>
<text x="28" y="150" font-size="13" fill="#64748b">${esc(categoryStore.get(e.category).label)}</text>
<line x1="24" y1="176" x2="336" y2="176" stroke="#94a3b8" stroke-dasharray="4 4"/>
${item}
<text x="332" y="214" font-size="14" text-anchor="end">${esc(formatINR(e.amount))}</text>
<line x1="24" y1="300" x2="336" y2="300" stroke="#94a3b8" stroke-dasharray="4 4"/>
<text x="28" y="334" font-size="16" font-weight="700">TOTAL</text>
<text x="332" y="334" font-size="16" font-weight="700" text-anchor="end">${esc(formatINR(e.amount))}</text>
<text x="28" y="362" font-size="13" fill="#64748b">Paid by ${esc(MODE[e.paymentMode] ?? e.paymentMode)}</text>
<line x1="24" y1="392" x2="336" y2="392" stroke="#94a3b8" stroke-dasharray="4 4"/>
<text x="180" y="430" font-size="13" text-anchor="middle">Thank you. Visit again!</text>
<text x="180" y="456" font-size="11" text-anchor="middle" fill="#94a3b8">Sample receipt · demo data</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** The bill for an expense, or null when none is attached. */
export function billOf(e) {
  if (e.bill) return e.bill;
  if (!e.billAttached) return null;
  return { name: `bill-${e.id}.svg`, type: 'image/svg+xml', url: sampleReceipt(e), sample: true };
}

/** A picked File as a bill (kept as an object URL for this session). */
export const billFromFile = (file) => ({ name: file.name, type: file.type, size: file.size, url: URL.createObjectURL(file) });

export const isPdf = (bill) => bill?.type === 'application/pdf' || /\.pdf$/i.test(bill?.name ?? '');

export function fileSize(bytes) {
  if (!bytes) return '';
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
