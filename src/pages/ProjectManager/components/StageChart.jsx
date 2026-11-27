import { useState } from 'react';
import { Card, EmptyState, Icon, Segmented, Skeleton, cx, focusRing } from './ui';

const row =
  'grid w-[calc(100%+12px)] -mx-1.5 grid-cols-[minmax(0,1fr)_64px] items-center gap-x-4 gap-y-1.5 rounded-lg px-1.5 py-2 text-left sm:grid-cols-[minmax(140px,250px)_minmax(0,1fr)_64px] sm:gap-y-0';
const labelCls = 'col-span-2 text-[13px] leading-tight sm:col-span-1';

/**
 * Projects by stage, with a second view for average time spent in each stage
 * (the Phase 1 "stage time" report) so bottlenecks are visible on the dashboard.
 * `groups`: [{ industry, label, stages: [{ key, label, count, delayed, plannedDays, avgDays, samples }] }]
 */
export default function StageChart({ groups = [], loading, onBarClick }) {
  const [mode, setMode] = useState('count');
  const total = groups.reduce((sum, g) => sum + g.stages.reduce((s, st) => s + st.count, 0), 0);
  const samples = groups.reduce((sum, g) => sum + g.stages.reduce((s, st) => s + st.samples, 0), 0);
  const showGroupHeadings = groups.length > 1;

  const maxCount = Math.max(1, ...groups.flatMap((g) => g.stages.map((s) => s.count)));
  const maxDays = Math.max(1, ...groups.flatMap((g) => g.stages.map((s) => Math.max(s.avgDays ?? 0, s.plannedDays))));

  // Worst overrun across the view, for the bottleneck callout.
  const bottleneck = groups
    .flatMap((g) => g.stages.map((s) => ({ ...s, group: g.label })))
    .filter((s) => s.avgDays != null && s.samples >= 2 && s.avgDays > s.plannedDays * OVER_PLAN)
    .sort((a, b) => b.avgDays / b.plannedDays - a.avgDays / a.plannedDays)[0];

  const subtitle =
    mode === 'count'
      ? `${total} active ${total === 1 ? 'project' : 'projects'} · click a bar to open the board`
      : `Average days per stage, from ${samples} completed ${samples === 1 ? 'stage' : 'stages'}`;

  return (
    <Card
      accent="indigo" icon="columns"
      title="Projects by Stage"
      subtitle={loading ? ' ' : subtitle}
      action={
        !loading && (
          <Segmented
            label="Chart view"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'count', label: 'Projects' },
              { value: 'time', label: 'Time in stage' },
            ]}
          />
        )
      }
    >
      {loading ? (
        <div className="flex flex-col gap-0.5" aria-busy="true">
          {Array.from({ length: 8 }, (_, i) => (
            <div className={row} key={i}>
              <Skeleton className={cx('h-3 col-span-2 sm:col-span-1', ['w-3/5', 'w-3/4', 'w-4/5'][i % 3])} />
              <Skeleton className={cx('h-3.5', ['w-1/4', 'w-1/2', 'w-2/3', 'w-1/3'][i % 4])} />
              <span />
            </div>
          ))}
        </div>
      ) : (mode === 'count' ? total : samples) === 0 ? (
        <EmptyState
          icon="folder"
          title={mode === 'count' ? 'No active projects here' : 'No completed stages yet'}
          message={mode === 'count' ? 'Try widening the filters, or start a new project.' : 'Stage times appear once projects start closing stages.'}
        />
      ) : (
        <>
          <Legend mode={mode} />
          {mode === 'time' && bottleneck && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg bg-warning-50/70 px-3.5 py-2.5 text-[13px] text-warning-900 ring-1 ring-inset ring-warning-200/60">
              <Icon name="clock" size={15} className="mt-0.5 text-warning-600" />
              <span>
                <strong className="font-semibold">Bottleneck:</strong> {bottleneck.label}
                {showGroupHeadings ? ` (${bottleneck.group})` : ''} takes {fmtDays(bottleneck.avgDays)} on average against{' '}
                {bottleneck.plannedDays} planned.
              </span>
            </div>
          )}
          {groups.map((g) => (
            <div className="flex flex-col [&+&]:mt-5" key={g.industry}>
              {showGroupHeadings && (
                <div className="mb-1 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 after:h-px after:flex-1 after:bg-slate-100">
                  {g.label}
                </div>
              )}
              {g.stages.map((s, i) =>
                mode === 'count' ? (
                  <CountRow key={s.key} i={i} s={s} max={maxCount} onClick={() => onBarClick?.({ industry: g.industry, stage: s.key })} />
                ) : (
                  <TimeRow key={s.key} i={i} s={s} max={maxDays} />
                ),
              )}
            </div>
          ))}
        </>
      )}
    </Card>
  );
}

// Within 10% of plan still counts as on plan.
const OVER_PLAN = 1.1;
const fmtDays = (d) => `${Number.isInteger(d) ? d : d.toFixed(1)} days`;

function Legend({ mode }) {
  return (
    <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
      {mode === 'count' ? (
        <>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-brand-500" />On track</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-danger-500" />Delayed</span>
        </>
      ) : (
        <>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-brand-500" />Within plan</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-warning-400" />Over plan</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-3 w-[3px] rounded-full bg-slate-800" />Planned days</span>
        </>
      )}
    </div>
  );
}

function CountRow({ s, i, max, onClick }) {
  const onTrack = s.count - s.delayed;
  return (
    <button
      type="button"
      className={cx(row, 'group enabled:hover:bg-slate-50 disabled:cursor-default', focusRing)}
      onClick={onClick}
      title={`${s.label}: ${s.count} project(s)${s.delayed ? `, ${s.delayed} delayed` : ''}`}
      disabled={s.count === 0}
    >
      <span className={cx(labelCls, 'text-slate-700 group-enabled:group-hover:text-brand-600 group-disabled:text-slate-400')}>{s.label}</span>
      <span className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
        {s.count > 0 && (
          <span
            className="flex h-full origin-left animate-grow-x gap-0.5 motion-reduce:animate-none"
            style={{ width: `${(s.count / max) * 100}%`, animationDelay: `${120 + i * 45}ms` }}
          >
            {onTrack > 0 && <span className="h-full rounded-full bg-brand-500" style={{ width: `${(onTrack / s.count) * 100}%` }} />}
            {s.delayed > 0 && <span className="h-full rounded-full bg-danger-500" style={{ width: `${(s.delayed / s.count) * 100}%` }} />}
          </span>
        )}
      </span>
      <span className="text-right font-semibold tabular-nums text-slate-900 group-disabled:font-normal group-disabled:text-slate-300">{s.count}</span>
    </button>
  );
}

function TimeRow({ s, i, max }) {
  const has = s.avgDays != null;
  const over = has && s.avgDays > s.plannedDays * OVER_PLAN;
  return (
    <div
      className={row}
      title={has ? `${s.label}: ${fmtDays(s.avgDays)} average over ${s.samples} project(s), ${s.plannedDays} planned` : `${s.label}: no completed stages yet`}
    >
      <span className={cx(labelCls, has ? 'text-slate-700' : 'text-slate-400')}>{s.label}</span>
      <span className="relative h-2.5 rounded-full bg-slate-100">
        {has && (
          <span
            className={cx(
              'absolute inset-y-0 left-0 origin-left animate-grow-x rounded-full motion-reduce:animate-none',
              over ? 'bg-warning-400' : 'bg-brand-500',
            )}
            style={{ width: `${(s.avgDays / max) * 100}%`, animationDelay: `${120 + i * 45}ms` }}
          />
        )}
        <span className="absolute -inset-y-1 w-[3px] rounded-full bg-slate-800 ring-2 ring-white" style={{ left: `calc(${(s.plannedDays / max) * 100}% - 1px)` }} />
      </span>
      <span className="text-right text-[13px] tabular-nums">
        {has ? (
          <>
            <span className={cx('font-semibold', over ? 'text-warning-700' : 'text-slate-900')}>{s.avgDays}d</span>
            <span className="text-slate-400"> /{s.plannedDays}</span>
          </>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </span>
    </div>
  );
}
