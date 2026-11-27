import { iconTile } from '../theme';
import { AccentIcon, Icon, Skeleton, cx, focusRing, surface } from './ui';

// Tiles stay neutral; only the icon carries the status colour (theme.js).
const TONE_OF = { danger: 'danger', warning: 'warning', info: 'brand', clear: 'success' };

/**
 * "Needs attention" row: one tile per action the team owes today.
 * items: [{ key, label, hint, count, icon, tone, onClick }]  (count null = not applicable, hidden)
 */
export default function AttentionStrip({ items = [], loading }) {
  const visible = items.filter((i) => i.count != null);
  const open = visible.reduce((s, i) => s + i.count, 0);

  return (
    <section className={cx(surface, 'p-5')} aria-label="Needs attention">
      <header className="relative mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <AccentIcon icon="bell" />
          <h3 className="text-[15px] font-semibold tracking-tight text-slate-900">Needs attention</h3>
          {!loading && open > 0 && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-700">{open}</span>
          )}
        </div>
        {!loading && !open && <span className="text-xs font-medium text-success-600">All clear</span>}
      </header>
      {/* Wrapping tiles that grow to fill each row, so no row ends with a gap. */}
      <div className="relative flex flex-wrap gap-3 [&>*]:min-w-0 [&>*]:flex-1 [&>*]:basis-[136px]">
        {loading
          ? Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="rounded-xl bg-slate-50 p-3.5">
                <Skeleton className="h-8 w-8 rounded-lg" />
                <Skeleton className="mt-3 h-5 w-8" />
                <Skeleton className="mt-2 h-2.5 w-4/5" />
              </div>
            ))
          : visible.map((item) => {
              const clear = item.count === 0;
              const toneName = TONE_OF[clear ? 'clear' : item.tone] ?? 'brand';
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={item.onClick}
                  disabled={clear}
                  title={item.hint}
                  className={cx(
                    'group flex min-w-0 flex-col items-start rounded-xl bg-slate-50 p-3.5 text-left ring-1 ring-inset ring-slate-100 transition enabled:hover:-translate-y-0.5 enabled:hover:bg-white enabled:hover:shadow-md enabled:hover:ring-slate-200 disabled:cursor-default',
                    focusRing,
                  )}
                >
                  <span className="flex w-full items-center justify-between">
                    <span className={cx('grid h-8 w-8 place-items-center rounded-lg', iconTile(toneName))}>
                      <Icon name={clear ? 'check' : item.icon} size={16} />
                    </span>
                    {!clear && (
                      <Icon
                        name="arrow"
                        size={14}
                        className="text-slate-300 opacity-0 transition group-hover:translate-x-0.5 group-hover:text-brand-600 group-hover:opacity-100"
                      />
                    )}
                  </span>
                  <span className={cx('mt-3 text-xl font-semibold leading-none tabular-nums tracking-tight', clear ? 'text-slate-300' : 'text-slate-900')}>
                    {item.count}
                  </span>
                  <span className="mt-1.5 text-xs font-medium leading-tight text-slate-600">{item.label}</span>
                </button>
              );
            })}
      </div>
    </section>
  );
}
