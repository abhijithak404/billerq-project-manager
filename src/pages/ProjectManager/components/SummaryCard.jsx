import { barsFor, iconTile, tone as toneOf } from '../theme';
import { CountUp, Delta } from './charts';
import { Icon, Skeleton, cx, focusRing, rise, surface } from './ui';

// Older callers passed colour names; map them onto the standard roles.
const ROLE = { indigo: 'brand', violet: 'brand', sky: 'brand', rose: 'danger', amber: 'warning', emerald: 'success' };

/** Chart props for white KPI cards (kept as ON_COLOR for existing callers). */
export const ON_COLOR = {
  bars: { ...barsFor('brand'), track: 'bg-slate-100', label: 'text-slate-400', labelActive: 'text-slate-700' },
  spark: { stroke: 'stroke-brand-500', fill: 'text-brand-500' },
};

/**
 * KPI tile: white card, title + soft icon tile in the card's role colour, a number that
 * counts up, a change pill, a caption and a mini chart.
 *  tone  – brand | success | warning | danger (colour standard, theme.js). `color` is an alias.
 *  value – a number (animated with `format`) or any node
 *  delta – { text, tone: 'up' | 'down' | 'warn' | 'neutral' }
 *  chart – node along the bottom
 */
export default function SummaryCard({ title, value, format, caption, delta, chart, meta, icon, tone, color, onClick, loading, index = 0 }) {
  const role = tone ?? ROLE[color] ?? color ?? 'brand';
  const enter = rise(index);
  const base = cx('flex w-full min-w-0 flex-col p-5 text-left', surface, enter.className);

  if (loading) {
    return (
      <div className={base} style={enter.style} aria-busy="true">
        <div className="flex items-center justify-between">
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-9 w-9 rounded-xl" />
        </div>
        <Skeleton className="mt-4 h-7 w-2/5" />
        <Skeleton className="mt-3 h-2.5 w-3/5" />
        <Skeleton className="mt-5 h-12 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      style={enter.style}
      className={cx(base, 'group hover:-translate-y-1 [transition:transform_.25s_ease,box-shadow_.3s_ease]', focusRing)}
    >
      <div className="flex w-full items-start justify-between gap-3">
        <span className="pt-1 text-[13px] font-medium text-slate-500 transition-colors group-hover:text-slate-700">{title}</span>
        <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-110', iconTile(role))}>
          <Icon name={icon} size={17} />
        </span>
      </div>
      <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className={cx('truncate text-[28px] font-semibold leading-tight tracking-tight tabular-nums', role === 'danger' ? toneOf('danger').text : 'text-slate-900')}>
          {typeof value === 'number' ? <CountUp value={value} format={format} /> : value}
        </span>
        {delta && <Delta tone={delta.tone}>{delta.text}</Delta>}
      </div>
      {caption && <div className="mt-1 text-xs text-slate-500">{caption}</div>}
      {meta && <div className="mt-0.5 truncate text-xs text-slate-400">{meta.text}</div>}
      {chart && <div className="mt-auto w-full pt-4">{chart}</div>}
    </button>
  );
}
