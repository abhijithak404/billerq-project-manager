// Small Tailwind primitives. If BillerQ already has Card / Badge / Button / Skeleton
// components, re-export those from here instead and every widget will pick them up.

export const cx = (...c) => c.filter(Boolean).join(' ');

export const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70 focus-visible:ring-offset-2';

/** Every <select>: custom chevron 10px from the right edge, text padded clear of it. */
export const selectArrow = 'appearance-none bg-select-chevron bg-no-repeat bg-[length:16px_16px] bg-[position:right_10px_center] !pr-9';

/** Card surface shared by every widget: white, rounded-2xl, hairline ring and a soft shadow that deepens on hover. */
export const surface =
  'rounded-2xl bg-white ring-1 ring-slate-900/[0.05] shadow-card transition-shadow duration-300 hover:shadow-lift';

/** Entrance motion; pass an index to stagger siblings. Respects reduced-motion. */
export const rise = (i = 0) => ({
  className: 'animate-fade-up motion-reduce:animate-none',
  style: { animationDelay: `${Math.min(i, 12) * 60}ms` },
});

/**
 * Section header icon. One standard style for every section (see theme.js):
 * a soft brand tile. `accent` is kept for API compatibility and ignored.
 */
export function AccentIcon({ icon, size = 'md' }) {
  return (
    <span
      className={cx(
        'grid shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100',
        size === 'sm' ? 'h-8 w-8' : 'h-9 w-9',
      )}
    >
      <Icon name={icon} size={size === 'sm' ? 15 : 17} />
    </span>
  );
}

/** Deprecated: cards no longer get a tinted wash (colour standard, rule 2). */
export function Wash() {
  return null;
}

export function Card({ title, subtitle, action, children, className = '', bodyClassName = '', flush = false, style, accent, icon }) {
  return (
    <section className={cx('relative isolate flex min-w-0 flex-col overflow-hidden', surface, className)} style={style}>
      {(title || action) && (
        <header className="relative flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
          <div className="flex min-w-[12rem] flex-1 items-start gap-3">
            {icon && <AccentIcon icon={icon} />}
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold tracking-tight text-slate-900">{title}</h3>
              {subtitle && <p className="mt-0.5 text-[13px] text-slate-500">{subtitle}</p>}
            </div>
          </div>
          {action}
        </header>
      )}
      <div className={cx('relative flex-1', flush ? 'pb-2 pt-3' : 'px-5 pb-5 pt-4', bodyClassName)}>{children}</div>
    </section>
  );
}

const BUTTON = {
  primary: 'h-9 px-4 bg-brand-600 text-white shadow-md shadow-brand-600/25 hover:bg-brand-500 hover:shadow-lg hover:shadow-brand-600/30',
  secondary: 'h-9 px-4 bg-white text-slate-700 ring-1 ring-inset ring-slate-200 shadow-sm hover:bg-slate-50',
  xs: 'h-7 px-2.5 text-xs bg-brand-50 text-brand-700 hover:bg-brand-100',
  ghost: 'h-7 px-2.5 text-xs bg-slate-100 text-slate-600 hover:bg-slate-200/70',
};

export function Button({ variant = 'secondary', className = '', children, ...props }) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-[13px] font-medium transition enabled:active:scale-[.97] disabled:cursor-default disabled:opacity-60',
        focusRing,
        BUTTON[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function LinkButton({ children, onClick, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded text-[13px] font-medium text-brand-700 transition hover:text-brand-800',
        focusRing,
        className,
      )}
    >
      {children}
      <Icon name="chevron" size={14} />
    </button>
  );
}

const BADGE = {
  neutral: 'bg-slate-100 text-slate-600',
  danger: 'bg-danger-50 text-danger-700',
  warning: 'bg-warning-50 text-warning-700',
  info: 'bg-brand-50 text-brand-700',
  success: 'bg-success-50 text-success-700',
};

/** Pill with a leading status dot. */
export function Badge({ tone = 'neutral', children }) {
  return (
    <span className={cx('inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-medium', BADGE[tone])}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {children}
    </span>
  );
}

export function Skeleton({ className = '' }) {
  return <span aria-hidden="true" className={cx('block animate-pulse rounded-md bg-slate-100', className)} />;
}

export function SkeletonList({ rows = 5 }) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div className="flex items-center gap-3" key={i}>
          <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className={cx('h-3', ['w-3/4', 'w-3/5', 'w-1/2'][i % 3])} />
            <Skeleton className={cx('h-2.5', i % 2 ? 'w-1/2' : 'w-2/5')} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 5 }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows + 1 }, (_, r) => (
        <div
          key={r}
          className="grid gap-4 border-b border-slate-100 px-5 py-3.5 last:border-b-0"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cols }, (_, c) => (
            <Skeleton key={c} className={cx(r === 0 ? 'h-2' : 'h-3', ['w-3/5', 'w-4/5', 'w-full'][(r + c) % 3])} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon = 'inbox', title, message, children, size = 'section' }) {
  const page = size === 'page';
  return (
    <div className={cx('flex flex-col items-center text-center', page ? 'px-4 py-14' : 'px-4 py-8')}>
      <span
        className={cx(
          'mb-4 grid place-items-center rounded-2xl',
          page ? 'h-16 w-16 bg-brand-50 text-brand-600 ring-8 ring-brand-50/50' : 'h-11 w-11 bg-slate-50 text-slate-400 ring-1 ring-slate-100',
        )}
      >
        <Icon name={icon} size={page ? 28 : 20} />
      </span>
      {title && <p className={cx('font-semibold tracking-tight text-slate-900', page ? 'text-lg' : 'text-sm')}>{title}</p>}
      {message && <p className="mt-1 max-w-md text-[13px] leading-relaxed text-slate-500">{message}</p>}
      {children && <div className="mt-6 flex flex-wrap justify-center gap-2.5">{children}</div>}
    </div>
  );
}

// Table class strings, shared by both tables.
export const table = {
  wrap: 'overflow-x-auto',
  table: 'w-full border-collapse text-[13px]',
  th: 'whitespace-nowrap border-y border-slate-100 bg-slate-50/80 px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 first:pl-5 last:pr-5',
  td: 'border-b border-slate-100 px-3 py-3 align-middle first:pl-5 last:pr-5 [tr:last-child_&]:border-b-0',
  num: 'text-right tabular-nums whitespace-nowrap',
  main: 'min-w-[96px] font-medium leading-snug text-slate-900',
  sub: 'text-xs leading-snug text-slate-500',
  mono: 'whitespace-nowrap text-xs tabular-nums text-slate-400',
};

const PATHS = {
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  alert: 'M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  rupee: 'M6 4h12M6 9h12M14 20 7 13h2a4 4 0 0 0 0-9',
  check: 'M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4 12 14l-3-3',
  plus: 'M12 5v14M5 12h14',
  inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z',
  calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  chevron: 'M9 6l6 6-6 6',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
  doc: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 13h6M9 17h6',
  handshake: 'M20 6 9 17l-5-5',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  convert: 'M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3',
  refresh: 'M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  sparkle: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z',
  drop: 'M12 2.7l5.7 5.7a8 8 0 1 1-11.3 0z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  columns: 'M12 3v18M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  car: 'M5 17h14M5 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM23 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM3 17v-5l2-5h11l3 5h2a2 2 0 0 1 2 2v3M3 12h18',
  truck: 'M1 4h14v12H1zM15 9h4l3 3v4h-7M5.5 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18.5 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  cart: 'M9 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM20 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6',
  coffee: 'M18 8h1a4 4 0 0 1 0 8h-1M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4zM6 1v3M10 1v3M14 1v3',
  tool: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z',
  building: 'M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6M9 10h.01M15 10h.01',
  dots: 'M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM19 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM5 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  receipt: 'M4 2v20l3-2 3 2 3-2 3 2 3-2 1 .7V2l-1 .7-3-2-3 2-3-2-3 2-3-2zM8 8h8M8 12h8M8 16h5',
  x: 'M18 6 6 18M6 6l12 12',
  trendUp: 'M23 6l-9.5 9.5-5-5L1 18M17 6h6v6',
  trendDown: 'M23 18l-9.5-9.5-5 5L1 6M17 18h6v-6',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6',
  undo: 'M3 7v6h6M3 13a9 9 0 1 0 3-7.7L3 8',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  box: 'M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7zM3.3 7 12 12l8.7-5M12 22V12',
  zap: 'M13 2 3 14h9l-1 8 10-12h-9z',
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z',
  paperclip: 'M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5',
};

export function Icon({ name, size = 16, className = '' }) {
  return (
    <svg
      className={cx('shrink-0', className)}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name] || PATHS.inbox} />
    </svg>
  );
}

/** Pill tab switch used in card headers and the page toolbar. options: [{ value, label, count?, countTone? }] */
export function Segmented({ value, onChange, options, label, disabled = false, role = 'tablist' }) {
  return (
    <div role={role === 'tablist' ? 'tablist' : 'group'} aria-label={label} className="inline-flex shrink-0 rounded-lg bg-slate-100 p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role={role === 'tablist' ? 'tab' : undefined}
            aria-selected={role === 'tablist' ? active : undefined}
            aria-pressed={role === 'tablist' ? undefined : active}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={cx(
              'inline-flex h-7 flex-1 items-center justify-center whitespace-nowrap rounded-md px-3 text-xs font-medium transition disabled:cursor-default',
              active ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-900/5' : 'text-slate-500 enabled:hover:text-slate-800',
              focusRing,
            )}
          >
            {o.label}
            {o.count != null && (
              <span
                className={cx(
                  'ml-1.5 rounded-full px-1.5 text-[11px] leading-4 tabular-nums',
                  o.countTone === 'danger' && o.count > 0 ? 'bg-danger-100 text-danger-700' : active ? 'bg-slate-100 text-slate-600' : 'bg-slate-200/70 text-slate-500',
                )}
              >
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Small inline status chip with an optional icon. */
export function Chip({ tone = 'neutral', icon, children }) {
  const tones = {
    neutral: 'bg-slate-100 text-slate-600',
    success: 'bg-success-50 text-success-700',
    warning: 'bg-warning-50 text-warning-700',
    danger: 'bg-danger-50 text-danger-700',
    info: 'bg-brand-50 text-brand-700',
  };
  return (
    <span className={cx('inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-[11px] font-medium', tones[tone])}>
      {icon && <Icon name={icon} size={11} />}
      {children}
    </span>
  );
}

/** Rounded icon tile used at the start of list rows. */
export function IconTile({ icon, tone = 'slate', size = 'md' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-500',
    blue: 'bg-brand-50 text-brand-600',
    red: 'bg-danger-50 text-danger-600',
    amber: 'bg-warning-50 text-warning-600',
    emerald: 'bg-success-50 text-success-600',
    sky: 'bg-brand-50 text-brand-600',
  };
  return (
    <span className={cx('grid shrink-0 place-items-center rounded-lg', size === 'sm' ? 'h-7 w-7' : 'h-9 w-9', tones[tone])}>
      <Icon name={icon} size={size === 'sm' ? 13 : 16} />
    </span>
  );
}
