// Creating and editing expense categories: a one-line quick add for the expense forms, and the
// full editor (name, hint, icon, colour) used in Settings › Expense categories.
import { useEffect, useRef, useState } from 'react';
import { CATEGORY_HUES, CATEGORY_ICONS, categoryStore, HUE_ORDER, nextHue } from '../data/expenseCategories';
import { Button, Icon, cx, focusRing } from './ui';

const input =
  'h-9 w-full rounded-lg border-0 bg-white px-3 text-[13px] text-slate-900 shadow-sm ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500';

const nameError = (label, exceptKey) => {
  if (!label.trim()) return 'Give the category a name.';
  if (categoryStore.nameTaken(label, exceptKey)) return 'A category with this name already exists.';
  return '';
};

/**
 * Inline "new category" row for Add expense / Edit expense. Only a name is asked; the colour is
 * the least-used hue and the icon a receipt, both changeable later in Settings.
 */
export function CategoryQuickAdd({ onCreated, onCancel }) {
  const [label, setLabel] = useState('');
  const [error, setError] = useState('');
  const hue = useRef(nextHue()).current;
  const create = () => {
    const err = nameError(label);
    if (err) return setError(err);
    onCreated(categoryStore.add({ label, hue }));
  };
  return (
    <div className="animate-pop rounded-xl bg-slate-50 p-2.5 ring-1 ring-inset ring-slate-200">
      <div className="flex items-center gap-2">
        <span className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-md', CATEGORY_HUES[hue].tile)}>
          <Icon name="receipt" size={14} />
        </span>
        <input
          value={label}
          onChange={(e) => {
            setLabel(e.target.value);
            setError('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              create();
            }
            if (e.key === 'Escape') {
              e.stopPropagation();
              onCancel();
            }
          }}
          placeholder="New category, e.g. Crane hire"
          aria-label="New category name"
          autoFocus
          className={input}
        />
        <Button variant="primary" className="!h-9 shrink-0" onClick={create}>
          Add
        </Button>
        <button type="button" onClick={onCancel} aria-label="Cancel new category" className={cx('grid h-9 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-white hover:text-slate-700', focusRing)}>
          <Icon name="x" size={14} />
        </button>
      </div>
      <p className={cx('mt-1.5 text-[11px]', error ? 'font-medium text-danger-700' : 'text-slate-500')}>
        {error || 'Icon and colour can be changed later in Settings › Expense categories.'}
      </p>
    </div>
  );
}

/** Dialog to create or edit a category. `category` null = new. */
export function CategoryEditor({ category, onClose, onSaved }) {
  const isNew = !category;
  const [form, setForm] = useState(() => category ?? { label: '', hint: '', icon: 'receipt', hue: nextHue() });
  const [error, setError] = useState('');
  const set = (k) => (v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setError('');
  };
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const save = (e) => {
    e.preventDefault();
    const err = nameError(form.label, category?.key);
    if (err) return setError(err);
    if (isNew) onSaved(categoryStore.add(form));
    else {
      categoryStore.update(category.key, { label: form.label, hint: form.hint, icon: form.icon, hue: form.hue });
      onSaved(categoryStore.get(category.key));
    }
  };
  const hue = CATEGORY_HUES[form.hue] ?? CATEGORY_HUES.slate;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form role="dialog" aria-modal="true" aria-label={isNew ? 'New category' : 'Edit category'} onSubmit={save} className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-w-md sm:rounded-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 className="text-[15px] font-semibold text-slate-900">{isNew ? 'New category' : 'Edit category'}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className={cx('grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700', focusRing)}>
            <Icon name="x" size={16} />
          </button>
        </header>

        <div className="flex flex-col gap-4 overflow-y-auto px-5 py-4">
          {/* Live preview: how the tag and picker tile will look */}
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-3">
            <span className={cx('grid h-10 w-10 place-items-center rounded-lg', hue.tile)}>
              <Icon name={form.icon} size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium text-slate-900">{form.label || 'Category name'}</div>
              <div className="truncate text-xs text-slate-500">{form.hint || 'Short hint shown when picking it'}</div>
            </div>
            <span className={cx('inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-[11px] font-medium ring-1 ring-inset', hue.chip)}>
              <Icon name={form.icon} size={11} />
              {form.label || 'Tag'}
            </span>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-600">Name</span>
            <input value={form.label} onChange={(e) => set('label')(e.target.value)} placeholder="Crane hire" autoFocus className={cx(input, error && 'ring-danger-300')} />
            {error && <span className="mt-1 block text-xs font-medium text-danger-700">{error}</span>}
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-600">Hint <span className="font-normal text-slate-400">(optional)</span></span>
            <input value={form.hint} onChange={(e) => set('hint')(e.target.value)} placeholder="Crane, hydra, chain block" className={input} />
          </label>

          <fieldset>
            <legend className="mb-1.5 text-xs font-medium text-slate-600">Icon</legend>
            <div className="grid grid-cols-9 gap-1.5">
              {CATEGORY_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => set('icon')(ic)}
                  aria-label={ic}
                  aria-pressed={form.icon === ic}
                  className={cx(
                    'grid aspect-square place-items-center rounded-lg ring-1 ring-inset transition',
                    form.icon === ic ? cx(hue.tile, 'ring-2 ring-brand-500') : 'text-slate-500 ring-slate-200 hover:bg-slate-50',
                    focusRing,
                  )}
                >
                  <Icon name={ic} size={15} />
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-1.5 text-xs font-medium text-slate-600">Colour</legend>
            <div className="flex flex-wrap gap-2">
              {HUE_ORDER.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => set('hue')(h)}
                  aria-label={CATEGORY_HUES[h].label}
                  aria-pressed={form.hue === h}
                  title={CATEGORY_HUES[h].label}
                  className={cx('grid h-8 w-8 place-items-center rounded-full ring-offset-2 transition', CATEGORY_HUES[h].swatch, form.hue === h ? 'ring-2 ring-slate-900' : 'hover:scale-110', focusRing)}
                >
                  {form.hue === h && <Icon name="check" size={13} className="text-white" />}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">Category colours never use green, amber or red, which mean status.</p>
          </fieldset>
        </div>

        <footer className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit">
            {isNew ? 'Create category' : 'Save'}
          </Button>
        </footer>
      </form>
    </div>
  );
}
