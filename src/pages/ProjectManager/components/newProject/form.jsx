// Form building blocks for the New Project wizard.
import { Icon, cx, focusRing, selectArrow } from '../ui';

export const inputCls =
  'h-10 w-full rounded-lg border-0 bg-white px-3 text-[13px] text-slate-900 shadow-sm ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 transition-shadow hover:ring-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-slate-50 disabled:text-slate-500';

export function Field({ label, hint, error, required, children, className = '' }) {
  return (
    <label className={cx('block min-w-0', className)}>
      {label && (
        <span className="mb-1.5 flex items-center gap-1 text-xs font-medium text-slate-600">
          {label}
          {required && <span className="text-danger-500">*</span>}
        </span>
      )}
      {children}
      {error ? (
        <span className="mt-1 flex items-center gap-1 text-xs text-danger-600">
          <Icon name="alert" size={12} /> {error}
        </span>
      ) : (
        hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>
      )}
    </label>
  );
}

export function Input({ prefix, suffix, error, className = '', ...props }) {
  return (
    <div className="relative">
      {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-slate-400">{prefix}</span>}
      <input
        {...props}
        className={cx(inputCls, prefix && (String(prefix).length > 1 ? 'pl-11' : 'pl-7'), suffix && 'pr-12', error && '!ring-danger-300', className)}
      />
      {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">{suffix}</span>}
    </div>
  );
}

export function Select({ error, className = '', children, ...props }) {
  return (
    <select {...props} className={cx(inputCls, selectArrow, error && '!ring-danger-300', className)}>
      {children}
    </select>
  );
}

/** Pill choices for short option lists. */
export function Choice({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const active = o === value;
        return (
          <button
            key={o}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o)}
            className={cx(
              'h-9 rounded-lg px-3 text-[13px] font-medium ring-1 ring-inset transition active:scale-[.97]',
              active ? 'bg-brand-50 text-brand-700 ring-brand-300' : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50',
              focusRing,
            )}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

/** Small "+ / −" number stepper for durations. */
export function Stepper({ value, onChange, min = 1, max = 120, suffix = 'days', error }) {
  const n = Number(value) || 0;
  const set = (v) => onChange(String(Math.min(max, Math.max(min, v))));
  return (
    <div className={cx('inline-flex h-9 items-center rounded-lg bg-white shadow-sm ring-1 ring-inset', error ? 'ring-danger-300' : 'ring-slate-200')}>
      <button type="button" onClick={() => set(n - 1)} className={cx('grid h-9 w-8 place-items-center text-slate-500 hover:text-slate-900', focusRing)} aria-label="Fewer days">
        −
      </button>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, ''))}
        inputMode="numeric"
        className="h-9 w-9 bg-transparent text-center text-[13px] font-semibold tabular-nums text-slate-900 focus:outline-none"
        aria-label="Days"
      />
      <span className="pr-1 text-[11px] text-slate-400">{suffix}</span>
      <button type="button" onClick={() => set(n + 1)} className={cx('grid h-9 w-8 place-items-center text-slate-500 hover:text-slate-900', focusRing)} aria-label="More days">
        +
      </button>
    </div>
  );
}

/** Editable list of short text items (tasks, documents). */
export function ItemList({ items, onChange, placeholder, icon = 'check' }) {
  const update = (i, v) => onChange(items.map((x, j) => (j === i ? v : x)));
  const remove = (i) => onChange(items.filter((_, j) => j !== i));
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((item, i) => (
        <div key={i} className="group flex items-center gap-2">
          <Icon name={icon} size={13} className="shrink-0 text-slate-300" />
          <input
            value={item}
            onChange={(e) => update(i, e.target.value)}
            className="h-8 min-w-0 flex-1 rounded-md bg-transparent px-2 text-[13px] text-slate-700 ring-1 ring-inset ring-transparent transition hover:bg-white hover:ring-slate-200 focus:bg-white focus:outline-none focus:ring-brand-400"
          />
          <button
            type="button"
            onClick={() => remove(i)}
            aria-label="Remove"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-slate-300 opacity-0 transition hover:bg-danger-50 hover:text-danger-600 focus:opacity-100 group-hover:opacity-100"
          >
            <Icon name="x" size={13} />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...items, ''])}
        className="mt-0.5 inline-flex h-8 w-fit items-center gap-1.5 rounded-md px-2 text-xs font-medium text-brand-700 transition hover:bg-brand-50"
      >
        <Icon name="plus" size={13} /> {placeholder}
      </button>
    </div>
  );
}
