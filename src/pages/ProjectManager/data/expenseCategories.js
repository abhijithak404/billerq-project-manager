// Project expense categories. Every rupee spent on a project goes into one of these, so small
// costs (an auto fare, tea for the crew, a photocopy) are tracked like big ones.
//
// The list is per company and editable in Settings › Expense categories (Admin / Manager).
// This module is the shared store standing in for the API:
//   GET    /api/expense-categories          → categoryStore.list()
//   POST   /api/expense-categories          → add(data)
//   PUT    /api/expense-categories/:key     → update(key, patch)    (also archive / restore)
//   DELETE /api/expense-categories/:key     → remove(key)           (only if never used)
//   PUT    /api/expense-categories/order    → move(key, delta)
//
// Expenses store the category `key`, never its name, so renaming or recolouring a category
// updates every past expense. A used category is archived, not deleted: it leaves the pickers
// but old expenses keep their tag.
//
// Colour: the CATEGORY palette from the colour standard (theme.js rule 6), one hue per
// category, kept away from status colours. Past eight categories hues repeat, so each category
// also has its own icon to tell tags apart.
import { useSyncExternalStore } from 'react';

/** Full class strings per hue (written out so Tailwind keeps them). */
export const CATEGORY_HUES = {
  sky: { label: 'Sky', bar: 'bg-sky-500', tile: 'bg-sky-50 text-sky-600', chip: 'bg-sky-50 text-sky-700 ring-sky-200/70', swatch: 'bg-sky-500' },
  violet: { label: 'Violet', bar: 'bg-violet-500', tile: 'bg-violet-50 text-violet-600', chip: 'bg-violet-50 text-violet-700 ring-violet-200/70', swatch: 'bg-violet-500' },
  indigo: { label: 'Indigo', bar: 'bg-indigo-500', tile: 'bg-indigo-50 text-indigo-600', chip: 'bg-indigo-50 text-indigo-700 ring-indigo-200/70', swatch: 'bg-indigo-500' },
  teal: { label: 'Teal', bar: 'bg-teal-500', tile: 'bg-teal-50 text-teal-600', chip: 'bg-teal-50 text-teal-700 ring-teal-200/70', swatch: 'bg-teal-500' },
  orange: { label: 'Orange', bar: 'bg-orange-500', tile: 'bg-orange-50 text-orange-600', chip: 'bg-orange-50 text-orange-700 ring-orange-200/70', swatch: 'bg-orange-500' },
  cyan: { label: 'Cyan', bar: 'bg-cyan-500', tile: 'bg-cyan-50 text-cyan-600', chip: 'bg-cyan-50 text-cyan-700 ring-cyan-200/70', swatch: 'bg-cyan-500' },
  fuchsia: { label: 'Fuchsia', bar: 'bg-fuchsia-500', tile: 'bg-fuchsia-50 text-fuchsia-600', chip: 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200/70', swatch: 'bg-fuchsia-500' },
  slate: { label: 'Grey', bar: 'bg-slate-400', tile: 'bg-slate-100 text-slate-600', chip: 'bg-slate-100 text-slate-700 ring-slate-200', swatch: 'bg-slate-400' },
};
export const HUE_ORDER = Object.keys(CATEGORY_HUES);

/** Icons a category can use (names from ui.jsx). */
export const CATEGORY_ICONS = ['car', 'users', 'truck', 'cart', 'coffee', 'tool', 'building', 'dots', 'receipt', 'box', 'zap', 'home', 'phone', 'shield', 'doc', 'drop', 'sun', 'sparkle'];

const SEED = [
  { key: 'travel', label: 'Travel & fuel', hint: 'Fuel, auto / bus fare, site visits', icon: 'car', hue: 'sky' },
  { key: 'labour', label: 'Labour & wages', hint: 'Daily wages, loading, helpers', icon: 'users', hue: 'violet' },
  { key: 'transport', label: 'Material transport', hint: 'Truck hire, freight, courier', icon: 'truck', hue: 'indigo' },
  { key: 'local_purchase', label: 'Local purchase', hint: 'Bolts, cable ties, pipes, small parts', icon: 'cart', hue: 'teal' },
  { key: 'food', label: 'Food & stay', hint: 'Crew lunch, tea, lodging', icon: 'coffee', hue: 'orange' },
  { key: 'rental', label: 'Tools & rental', hint: 'Scaffolding, ladder, crane, tools', icon: 'tool', hue: 'cyan' },
  { key: 'fees', label: 'Govt / Electricity Board fees', hint: 'Application, registration, testing fees', icon: 'building', hue: 'fuchsia' },
  { key: 'misc', label: 'Miscellaneous', hint: 'Printouts, stamp paper, anything else', icon: 'dots', hue: 'slate', locked: true },
];

/** A category with its colour classes (bar / tile / chip). */
// Hue classes first, so the category's own fields (label!) win over the hue's.
const styled = (c) => ({ ...(CATEGORY_HUES[c.hue] ?? CATEGORY_HUES.slate), ...c });

let raw = SEED.map((c) => ({ ...c, archived: false }));
let list = raw.map(styled);
let byKey = Object.fromEntries(list.map((c) => [c.key, c]));
const listeners = new Set();
const set = (next) => {
  raw = next;
  list = raw.map(styled);
  byKey = Object.fromEntries(list.map((c) => [c.key, c]));
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The hue used least by active categories, so a new one looks as distinct as possible. */
export function nextHue() {
  const used = Object.fromEntries(HUE_ORDER.map((h) => [h, 0]));
  raw.filter((c) => !c.archived).forEach((c) => (used[c.hue] = (used[c.hue] ?? 0) + 1));
  return HUE_ORDER.filter((h) => h !== 'slate').sort((a, b) => used[a] - used[b] || HUE_ORDER.indexOf(a) - HUE_ORDER.indexOf(b))[0];
}

export const categoryStore = {
  /** All categories (archived too), in display order, with colour classes. */
  list: () => list,
  get: (key) => byKey[key] ?? byKey.misc,
  /** Name is taken (case-insensitive), optionally ignoring one category. */
  nameTaken: (label, exceptKey) => raw.some((c) => c.key !== exceptKey && c.label.trim().toLowerCase() === label.trim().toLowerCase()),
  add({ label, hint = '', icon = 'receipt', hue = nextHue() }) {
    const key = `cat_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    // New categories go above "Miscellaneous", which stays last.
    const misc = raw.findIndex((c) => c.key === 'misc');
    const c = { key, label: label.trim(), hint: hint.trim(), icon, hue, archived: false, createdAt: Date.now() };
    set(misc === -1 ? [...raw, c] : [...raw.slice(0, misc), c, ...raw.slice(misc)]);
    return styled(c);
  },
  update(key, patch) {
    set(raw.map((c) => (c.key === key ? { ...c, ...patch, ...(patch.label != null && { label: patch.label.trim() }), ...(patch.hint != null && { hint: patch.hint.trim() }) } : c)));
  },
  remove(key) {
    set(raw.filter((c) => c.key !== key));
  },
  move(key, delta) {
    const i = raw.findIndex((c) => c.key === key);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= raw.length) return;
    const next = [...raw];
    [next[i], next[j]] = [next[j], next[i]];
    set(next);
  },
};

/** Every category, archived included (for labels on old expenses). Re-renders on change. */
export const useExpenseCategories = () => useSyncExternalStore(subscribe, categoryStore.list);
/** Categories that can be picked for a new or edited expense. */
export const useActiveCategories = () => useExpenseCategories().filter((c) => !c.archived);
/** key → category, for tags. */
export const useCategoryMap = () => {
  const all = useExpenseCategories();
  return Object.fromEntries(all.map((c) => [c.key, c]));
};

export const PAYMENT_MODES = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank', label: 'Bank transfer' },
  { value: 'card', label: 'Card' },
];
