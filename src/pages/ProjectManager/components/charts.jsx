// Small animated chart primitives: count-up numbers, mini bar charts, sparklines and a gauge.
// All motion uses the keyframes in tailwind.config.js and is skipped for reduced-motion users.
import { useEffect, useId, useState } from 'react';
import { cx } from './ui';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Counts a number up from 0 on mount (and from the old value on change). */
export function CountUp({ value = 0, format = (n) => Math.round(n).toLocaleString('en-IN'), duration = 900 }) {
  const [shown, setShown] = useState(prefersReducedMotion() ? value : 0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(value);
      return undefined;
    }
    let raf;
    let start;
    let from;
    setShown((prev) => {
      from = prev;
      return prev;
    });
    const step = (t) => {
      start ??= t;
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - (1 - p) ** 3;
      setShown(from + (value - from) * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    // Background tabs pause animation frames: always land on the real value.
    const done = setTimeout(() => setShown(value), duration + 150);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(done);
    };
  }, [value, duration]);

  return <>{format(shown)}</>;
}

/**
 * Thin rounded bars on light tracks (like a weekly activity chart).
 * values – numbers; highlight – index drawn in the strong colour; labels – optional under each bar.
 */
export function MiniBars({ values = [], highlight, labels, color = 'bg-brand-500', soft = 'bg-brand-200', track = 'bg-slate-100', label = 'text-slate-400', labelActive = 'text-slate-700', height = 56, className = '' }) {
  const max = Math.max(1, ...values);
  return (
    <div className={cx('flex items-end gap-1.5', className)} aria-hidden="true">
      {values.map((v, i) => (
        <div key={i} className="group/bar flex flex-1 flex-col items-center gap-1.5">
          <div className={cx('relative w-2 overflow-hidden rounded-full', track)} style={{ height }}>
            <div
              className={cx(
                'absolute inset-x-0 bottom-0 origin-bottom animate-grow-y rounded-full transition-[filter] group-hover/bar:brightness-110 motion-reduce:animate-none',
                i === highlight ? color : soft,
              )}
              style={{ height: `${v ? Math.max((v / max) * 100, 8) : 0}%`, animationDelay: `${150 + i * 55}ms` }}
            />
          </div>
          {labels && <span className={cx('text-[10px] leading-none', i === highlight ? cx('font-semibold', labelActive) : label)}>{labels[i]}</span>}
        </div>
      ))}
    </div>
  );
}

/** Smooth line with a soft gradient fill; the line draws itself in. */
export function Sparkline({ values = [], stroke = 'stroke-brand-500', fill = 'text-brand-500', height = 56, className = '' }) {
  const id = useId().replace(/:/g, '');
  if (values.length < 2) return <div style={{ height }} />;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 100, 36 - ((v - min) / range) * 30]);
  // Catmull-Rom → cubic Bézier for a gentle curve.
  const d = pts.reduce((acc, [x, y], i) => {
    if (i === 0) return `M${x},${y}`;
    const [x0, y0] = pts[i - 2] ?? pts[i - 1];
    const [x1, y1] = pts[i - 1];
    const [x3, y3] = pts[i + 1] ?? [x, y];
    const c1 = [x1 + (x - x0) / 6, y1 + (y - y0) / 6];
    const c2 = [x - (x3 - x1) / 6, y - (y3 - y1) / 6];
    return `${acc} C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${x},${y}`;
  }, '');
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className={cx('w-full overflow-visible', fill, className)} style={{ height }} aria-hidden="true">
      <defs>
        <linearGradient id={`g${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L100,40 L0,40 Z`} fill={`url(#g${id})`} className="animate-fade-in motion-reduce:animate-none" style={{ animationDelay: '400ms' }} />
      <path
        d={d}
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        pathLength="100"
        strokeDasharray="100"
        className={cx(stroke, 'animate-draw motion-reduce:animate-none')}
        style={{ animationDelay: '150ms' }}
      />
      <circle cx={lx} cy={ly} r="2.2" vectorEffect="non-scaling-stroke" className={cx('fill-white stroke-[2]', stroke, 'animate-fade-in')} style={{ animationDelay: '1s' }} />
    </svg>
  );
}

/**
 * Half-circle gauge built from coloured segments (shares should add up to 100).
 * segments: [{ key, pct, stroke }]; children render in the centre.
 */
export function Gauge({ segments = [], children, size = 220, thickness = 14 }) {
  const [on, setOn] = useState(prefersReducedMotion());
  useEffect(() => {
    const raf = requestAnimationFrame(() => setOn(true));
    const t = setTimeout(() => setOn(true), 60); // in case frames are paused
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, []);
  const r = 50 - thickness / 2;
  const arc = `M ${50 - r},50 A ${r},${r} 0 0 1 ${50 + r},50`;
  const shown = segments.filter((s) => s.pct > 0);
  const gap = shown.length > 1 ? 1.2 : 0;
  let offset = 0;
  return (
    <div className="relative mx-auto" style={{ width: size, height: size / 2 + 8 }}>
      <svg viewBox="0 0 100 54" className="w-full overflow-visible" aria-hidden="true">
        <path d={arc} fill="none" strokeWidth={thickness} strokeLinecap="round" className="stroke-slate-100" pathLength="100" />
        {shown.map((s, i) => {
          const len = Math.max(s.pct - gap, 0.5);
          const el = (
            <path
              key={s.key}
              d={arc}
              fill="none"
              strokeWidth={thickness}
              strokeLinecap="round"
              pathLength="100"
              strokeDasharray={on ? `${len} 100` : '0 100'}
              strokeDashoffset={-offset}
              className={cx(s.stroke, 'transition-opacity hover:opacity-80')}
              style={{ transition: `stroke-dasharray 1s cubic-bezier(.4,0,.2,1) ${150 + i * 140}ms, opacity .2s` }}
            >
              <title>{s.title}</title>
            </path>
          );
          offset += s.pct;
          return el;
        })}
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">{children}</div>
    </div>
  );
}

/** Small change pill: ▲ 12% (up), ▼ 8% (down) or neutral. */
export function Delta({ tone = 'neutral', glass = false, children }) {
  const tones = {
    up: 'bg-success-50 text-success-700',
    down: 'bg-danger-50 text-danger-600',
    warn: 'bg-warning-50 text-warning-700',
    neutral: 'bg-slate-100 text-slate-600',
  };
  return (
    <span
      className={cx(
        'inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full px-2 text-xs font-semibold tabular-nums',
        glass ? 'bg-white/20 text-white ring-1 ring-inset ring-white/25 backdrop-blur-sm' : tones[tone],
      )}
    >
      {tone === 'up' && <span aria-hidden="true">▲</span>}
      {tone === 'down' && <span aria-hidden="true">▼</span>}
      {children}
    </span>
  );
}
