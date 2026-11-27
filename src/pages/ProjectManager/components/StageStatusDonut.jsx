import { useState } from 'react';
import { CountUp } from './charts';
import { Card, EmptyState, Icon, Skeleton, cx, focusRing } from './ui';

// Order tiles read in: done → doing → late → not yet.
const ORDER = ['completed', 'in_progress', 'delayed', 'not_started'];
const STATUS = {
  completed: { label: 'Completed', tile: 'bg-success-500', dot: 'bg-success-500' },
  in_progress: { label: 'In progress', tile: 'bg-brand-500', dot: 'bg-brand-500' },
  delayed: { label: 'Delayed', tile: 'bg-danger-500', dot: 'bg-danger-500' },
  not_started: { label: 'Not started', tile: 'bg-slate-200', dot: 'bg-slate-300' },
};

/**
 * Stage Health: one tile per stage across the active projects, coloured by status, so the
 * "130 stages" in the subtitle is visible at a glance. Headline = share of projects on track.
 * Hovering (or focusing) a legend item highlights its tiles.
 */
export default function StageStatusDonut({ counts = {}, projectCount = 0, delayedCount = 0, groups = [], loading, className = '', style }) {
  const [focus, setFocus] = useState(null);
  const total = ORDER.reduce((sum, k) => sum + (counts[k] || 0), 0);
  const onTrackPct = projectCount ? Math.round(((projectCount - delayedCount) / projectCount) * 100) : 0;
  const slowest = groups
    .flatMap((g) => g.stages)
    .filter((s) => s.avgDays != null && s.samples >= 2)
    .sort((a, b) => b.avgDays / b.plannedDays - a.avgDays / a.plannedDays)[0];

  // Tile size adapts so a big portfolio still fits: ~18px tiles, smaller past 180 stages.
  const tileMin = total > 260 ? 9 : total > 180 ? 11 : 14;
  const tiles = ORDER.flatMap((k) => Array.from({ length: counts[k] || 0 }, () => k));

  return (
    <Card icon="check" title="Stage Health" subtitle={loading ? ' ' : `${total} stages across ${projectCount} active projects`} className={className} style={style}>
      {loading ? (
        <div className="flex h-full flex-col gap-5" aria-busy="true">
          <Skeleton className="h-10 w-1/2" />
          <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(14px, 1fr))' }}>
            {Array.from({ length: 96 }, (_, i) => <Skeleton key={i} className="aspect-square rounded-[4px]" />)}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {ORDER.map((k) => <Skeleton key={k} className="h-12 rounded-lg" />)}
          </div>
        </div>
      ) : total === 0 ? (
        <EmptyState icon="check" title="Nothing in progress" message="Stage health appears once projects are active." />
      ) : (
        <div className="flex h-full flex-col justify-between gap-5">
          {/* Headline */}
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-[34px] font-semibold leading-none tracking-tight tabular-nums text-slate-900">
                <CountUp value={onTrackPct} format={(n) => `${Math.round(n)}%`} />
              </div>
              <div className="mt-1.5 text-xs text-slate-500">of projects on track</div>
            </div>
            {delayedCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-danger-50 px-2.5 py-1 text-xs font-medium text-danger-700">
                <span className="h-1.5 w-1.5 rounded-full bg-danger-500" />
                {delayedCount} of {projectCount} delayed
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-success-50 px-2.5 py-1 text-xs font-medium text-success-700">
                <Icon name="check" size={12} /> All on schedule
              </span>
            )}
          </div>

          {/* One tile per stage */}
          <div
            role="img"
            aria-label={ORDER.map((k) => `${counts[k] || 0} ${STATUS[k].label.toLowerCase()}`).join(', ')}
            className="grid gap-1"
            style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${tileMin}px, 1fr))` }}
          >
            {tiles.map((k, i) => (
              <span
                key={i}
                title={STATUS[k].label}
                className={cx(
                  'aspect-square animate-pop rounded-[4px] transition-[opacity,transform] duration-300 motion-reduce:animate-none',
                  STATUS[k].tile,
                  focus && focus !== k && 'opacity-15',
                  focus === k && 'scale-110',
                )}
                style={{ animationDelay: `${Math.min(i * 6, 900)}ms` }}
              />
            ))}
          </div>

          {/* Legend: hover/focus to highlight */}
          <ul className="grid grid-cols-2 gap-2" onMouseLeave={() => setFocus(null)}>
            {ORDER.map((k) => {
              const n = counts[k] || 0;
              return (
                <li key={k}>
                  <button
                    type="button"
                    onMouseEnter={() => setFocus(k)}
                    onFocus={() => setFocus(k)}
                    onBlur={() => setFocus(null)}
                    aria-pressed={focus === k}
                    className={cx(
                      'w-full rounded-xl px-3 py-2.5 text-left ring-1 ring-inset transition',
                      focus === k ? 'bg-white shadow-sm ring-slate-200' : 'bg-slate-50 ring-transparent hover:bg-slate-100',
                      focusRing,
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                      <i className={cx('h-2 w-2 rounded-[3px]', STATUS[k].dot)} />
                      {STATUS[k].label}
                    </span>
                    <span className="mt-1 flex items-baseline justify-between">
                      <span className="text-lg font-semibold tabular-nums text-slate-900">{n}</span>
                      <span className="text-[11px] tabular-nums text-slate-400">{Math.round((n / total) * 100)}%</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {slowest && (
            <div className="flex items-start gap-2.5 rounded-xl bg-warning-50/70 px-3 py-2.5 text-xs text-warning-900 ring-1 ring-inset ring-warning-200/60">
              <Icon name="clock" size={14} className="mt-px text-warning-600" />
              <span>
                Slowest stage: <strong className="font-semibold">{slowest.label}</strong> averages {slowest.avgDays} days against {slowest.plannedDays}{' '}
                planned.
              </span>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
