/**
 * Project Manager colour standard
 * ===============================
 * Four colour roles (defined in tailwind.config.js) plus slate for neutrals:
 *
 *   brand    BillerQ blue (#0079FF, from the logo): primary actions, selection, links, focus,
 *            "in progress", the default chart colour. Small text uses brand-700 for contrast.
 *   success  completed, paid, approved, handed over, on track
 *   warning  due soon, pending approval, needs action, over plan
 *   danger   overdue, delayed, missing, errors
 *   slate    surfaces, text, borders, icons, everything decorative
 *
 * Rules
 *  1. Colour carries meaning. If it is not a status or an action, it is slate.
 *  2. Surfaces are white on a slate-50 page; no gradients or tinted cards.
 *  3. One accent per element: a soft tint (-50 bg) with a -600/-700 foreground.
 *  4. Solid fills (-600) only for the primary button and the selected/active state.
 *  5. Charts use brand; status colours only when the data itself is a status.
 *  6. Exception — categorical data: things that are kinds, not statuses (expense categories),
 *     get one hue each from the CATEGORY palette below, as soft tags. These hues avoid the
 *     status colours, and are never used for actions or states. Categories are editable
 *     (data/expenseCategories.js); past eight the hues repeat and the icon tells them apart.
 *
 * Use the helpers below instead of writing colour classes by hand.
 */

export const TONES = {
  brand: {
    text: 'text-brand-700',
    icon: 'text-brand-600',
    soft: 'bg-brand-50',
    ring: 'ring-brand-100',
    dot: 'bg-brand-500',
    bar: 'bg-brand-500',
    barSoft: 'bg-brand-200',
    stroke: 'stroke-brand-500',
  },
  success: {
    text: 'text-success-700',
    icon: 'text-success-600',
    soft: 'bg-success-50',
    ring: 'ring-success-100',
    dot: 'bg-success-500',
    bar: 'bg-success-500',
    barSoft: 'bg-success-200',
    stroke: 'stroke-success-500',
  },
  warning: {
    text: 'text-warning-700',
    icon: 'text-warning-600',
    soft: 'bg-warning-50',
    ring: 'ring-warning-100',
    dot: 'bg-warning-500',
    bar: 'bg-warning-500',
    barSoft: 'bg-warning-200',
    stroke: 'stroke-warning-500',
  },
  danger: {
    text: 'text-danger-700',
    icon: 'text-danger-600',
    soft: 'bg-danger-50',
    ring: 'ring-danger-100',
    dot: 'bg-danger-500',
    bar: 'bg-danger-500',
    barSoft: 'bg-danger-200',
    stroke: 'stroke-danger-500',
  },
  neutral: {
    text: 'text-slate-600',
    icon: 'text-slate-500',
    soft: 'bg-slate-100',
    ring: 'ring-slate-200',
    dot: 'bg-slate-300',
    bar: 'bg-slate-400',
    barSoft: 'bg-slate-200',
    stroke: 'stroke-slate-200',
  },
};

export const tone = (name) => TONES[name] ?? TONES.neutral;

/** Soft tile for an icon: tinted background + coloured glyph. */
export const iconTile = (name = 'brand') => `${tone(name).soft} ${tone(name).icon}`;

/** Props for MiniBars in a given tone. */
export const barsFor = (name = 'brand') => ({ color: tone(name).bar, soft: tone(name).barSoft });

/**
 * CATEGORY palette (rule 6): hues for categorical tags, in order of use. Status hues
 * (emerald / amber / rose) and the brand blue are deliberately left out.
 */
export const CATEGORY_HUES = ['sky', 'violet', 'indigo', 'teal', 'orange', 'cyan', 'fuchsia', 'slate'];

/**
 * Categorical series for charts with many categories (e.g. expense categories):
 * shades of brand and slate, so a breakdown stays calm. Labels carry the meaning.
 */
export const SERIES = ['bg-brand-600', 'bg-brand-400', 'bg-brand-300', 'bg-slate-600', 'bg-slate-400', 'bg-brand-200', 'bg-slate-300', 'bg-slate-200'];
