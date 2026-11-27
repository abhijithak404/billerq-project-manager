import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, cx, focusRing } from './ui';

const GROUPS = [
  { key: 'delayed', label: 'Delayed', dot: 'bg-danger-500' },
  { key: 'on_track', label: 'On track', dot: 'bg-brand-500' },
  { key: 'completed', label: 'Handed over', dot: 'bg-success-500' },
];
const DOT = Object.fromEntries(GROUPS.map((g) => [g.key, g.dot]));

/**
 * Searchable switcher between "All projects" (the overview) and a single project.
 * options: from projectOptions(); value: project id or null for all.
 */
export default function ProjectSwitcher({ options = [], value, onChange, disabled, className = '' }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef(null);
  const inputRef = useRef(null);
  const selected = options.find((o) => o.id === value) ?? null;

  useEffect(() => {
    if (!open) return undefined;
    inputRef.current?.focus();
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => `${o.projectNo} ${o.customer} ${o.area} ${o.stageLabel}`.toLowerCase().includes(q));
  }, [options, query]);

  const pick = (id) => {
    onChange(id);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={ref} className={cx('relative', className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cx(
          'flex h-9 w-full items-center gap-2 rounded-lg bg-white px-3 text-left text-[13px] shadow-sm ring-1 ring-inset transition-shadow disabled:cursor-default disabled:bg-slate-50 disabled:text-slate-400 disabled:shadow-none',
          selected ? 'ring-brand-300' : 'ring-slate-200 hover:ring-slate-300',
          focusRing,
        )}
      >
        {selected ? (
          <>
            <span className={cx('h-2 w-2 shrink-0 rounded-full', DOT[selected.status])} />
            <span className="shrink-0 tabular-nums text-slate-400">{selected.projectNo}</span>
            <span className="truncate font-medium text-slate-900">{selected.customer}</span>
          </>
        ) : (
          <>
            <Icon name="grid" size={15} className="text-slate-400" />
            <span className="font-medium text-slate-700">All projects</span>
            <span className="rounded-full bg-slate-100 px-1.5 text-[11px] leading-5 tabular-nums text-slate-500">{options.length}</span>
          </>
        )}
        <Icon name="chevron" size={14} className={cx('ml-auto rotate-90 text-slate-400 transition', open && '-rotate-90')} />
      </button>

      {open && (
        <div className="absolute left-0 z-30 mt-2 w-full min-w-[320px] overflow-hidden rounded-xl bg-white shadow-xl shadow-slate-900/10 ring-1 ring-slate-200/80 sm:w-[380px]">
          <div className="flex items-center gap-2 border-b border-slate-100 px-3">
            <Icon name="search" size={15} className="text-slate-400" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search project no, customer, area…"
              className="h-11 w-full bg-transparent text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <div role="listbox" className="max-h-[360px] overflow-y-auto p-1.5">
            {!query && (
              <Option active={!value} onClick={() => pick(null)}>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
                  <Icon name="grid" size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-slate-900">All projects</span>
                  <span className="block text-xs text-slate-500">Overview of {options.length} projects</span>
                </span>
              </Option>
            )}
            {GROUPS.map((g) => {
              const rows = filtered.filter((o) => o.status === g.key);
              if (!rows.length) return null;
              return (
                <div key={g.key} className="mt-1">
                  <div className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {g.label} · {rows.length}
                  </div>
                  {rows.map((o) => (
                    <Option key={o.id} active={o.id === value} onClick={() => pick(o.id)}>
                      <span className={cx('mt-1.5 h-2 w-2 shrink-0 self-start rounded-full', g.dot)} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-slate-900">{o.customer}</span>
                        <span className="block truncate text-xs text-slate-500">
                          {o.projectNo} · {o.capacity.value} {o.capacity.unit} · {o.stageLabel}
                        </span>
                      </span>
                      {o.status === 'delayed' && (
                        <span className="shrink-0 rounded-full bg-danger-50 px-1.5 text-[11px] font-medium leading-5 text-danger-700">{o.daysOverdue}d</span>
                      )}
                    </Option>
                  ))}
                </div>
              );
            })}
            {filtered.length === 0 && <p className="px-3 py-6 text-center text-[13px] text-slate-500">No project matches “{query}”.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function Option({ active, onClick, children }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={active}
      onClick={onClick}
      className={cx(
        'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] transition',
        active ? 'bg-brand-50/70' : 'hover:bg-slate-50',
        focusRing,
      )}
    >
      {children}
      {active && <Icon name="handshake" size={15} className="shrink-0 text-brand-600" />}
    </button>
  );
}
