import { useEffect, useRef, useState } from 'react';
import { INDUSTRIES } from '../data/stages';
import { Icon, cx, focusRing } from './ui';

const META = {
  solar: { icon: 'sun', tile: 'bg-brand-50 text-brand-600', hint: 'Rooftop and commercial solar' },
  ro: { icon: 'drop', tile: 'bg-brand-50 text-brand-600', hint: 'RO and water treatment plants' },
};

/**
 * Industry picker for the app's top navigation bar.
 * The Project Manager pages show one industry at a time; this decides which.
 *  industries – the company's industries (from company settings), e.g. ['solar', 'ro']
 *  value / onChange – the selected industry
 *  counts – optional { solar: 13, ro: 8 } active projects, shown in the menu
 * A company with a single industry gets a static label instead of a menu.
 */
export default function IndustrySwitcher({ industries = [], value, onChange, counts = {}, className = '' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = industries.includes(value) ? value : industries[0];

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!current) return null;
  const m = META[current];

  const label = (
    <>
      <span className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-md', m.tile)}>
        <Icon name={m.icon} size={14} />
      </span>
      <span className="font-semibold text-slate-900">{INDUSTRIES[current].label}</span>
    </>
  );

  if (industries.length < 2) {
    return (
      <div className={cx('inline-flex h-9 items-center gap-2 rounded-lg px-2 text-[13px]', className)} title={`${INDUSTRIES[current].label} company`}>
        {label}
      </div>
    );
  }

  return (
    <div ref={ref} className={cx('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Industry: ${INDUSTRIES[current].label}`}
        className={cx(
          'inline-flex h-9 items-center gap-2 rounded-lg px-2 text-[13px] transition hover:bg-slate-100',
          open && 'bg-slate-100',
          focusRing,
        )}
      >
        {label}
        <Icon name="chevron" size={14} className={cx('rotate-90 text-slate-400 transition', open && '-rotate-90')} />
      </button>

      {open && (
        <div role="menu" className="absolute left-0 z-30 mt-2 w-72 rounded-xl bg-white p-1.5 shadow-xl shadow-slate-900/10 ring-1 ring-slate-200/80">
          <div className="px-2.5 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Industry</div>
          {industries.map((ind) => {
            const active = ind === current;
            const im = META[ind];
            return (
              <button
                key={ind}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  onChange?.(ind);
                  setOpen(false);
                }}
                className={cx('flex w-full items-center gap-3 rounded-lg p-2.5 text-left transition', active ? 'bg-brand-50/70' : 'hover:bg-slate-50', focusRing)}
              >
                <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-lg', im.tile)}>
                  <Icon name={im.icon} size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold text-slate-900">{INDUSTRIES[ind].label}</span>
                  <span className="block text-xs text-slate-500">
                    {counts[ind] != null ? `${counts[ind]} active ${counts[ind] === 1 ? 'project' : 'projects'}` : im.hint}
                  </span>
                </span>
                {active && <Icon name="handshake" size={15} className="shrink-0 text-brand-600" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
