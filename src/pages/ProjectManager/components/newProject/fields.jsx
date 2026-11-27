// Field building blocks shared by the New Project wizard and Settings › Project templates.
import { useState } from 'react';
import { FIELD_TYPES, newId } from '../../data/templates';
import { Button, Icon, cx, focusRing } from '../ui';
import { Choice, Field, Input, Select } from './form';

/** Renders the right input for a field definition. */
export function FieldInput({ field, value, onChange, error }) {
  const f = field;
  if (f.type === 'select') {
    const options = (f.options ?? []).filter(Boolean);
    return options.length <= 5 ? (
      <Choice options={options} value={value} onChange={onChange} />
    ) : (
      <Select value={value} onChange={(e) => onChange(e.target.value)} error={error}>
        <option value="">Choose…</option>
        {options.map((o) => <option key={o}>{o}</option>)}
      </Select>
    );
  }
  if (f.type === 'yesno') return <Choice options={['Yes', 'No']} value={value} onChange={onChange} />;
  if (f.type === 'date') return <Input type="date" value={value} onChange={(e) => onChange(e.target.value)} error={error} />;
  return (
    <Input
      value={value}
      onChange={(e) => onChange(f.type === 'number' ? e.target.value.replace(/[^0-9.]/g, '') : e.target.value)}
      inputMode={f.type === 'number' ? 'decimal' : undefined}
      placeholder={f.placeholder}
      suffix={f.unit || undefined}
      error={error}
    />
  );
}

/** Short description of a field's type, e.g. "Number · kW" or "Choice · 3 options". */
export function typeLabel(f) {
  const t = FIELD_TYPES.find((x) => x.value === f.type)?.label ?? 'Text';
  if (f.type === 'number' && f.unit) return `${t} · ${f.unit}`;
  if (f.type === 'select') return `${t} · ${(f.options ?? []).filter(Boolean).length} options`;
  return t;
}

/** Type picker + the extra settings that type needs (unit, options). */
export function FieldTypeSettings({ value, onChange, compact = false }) {
  const f = value;
  const set = (patch) => onChange({ ...f, ...patch });
  return (
    <div className={cx('flex flex-col', compact ? 'gap-2' : 'gap-3')}>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Field type">
        {FIELD_TYPES.map((t) => {
          const active = f.type === t.value;
          return (
            <button
              key={t.value}
              type="button"
              aria-pressed={active}
              onClick={() => set({ type: t.value, options: t.value === 'select' ? f.options ?? ['', ''] : undefined, unit: t.value === 'number' ? f.unit ?? '' : undefined })}
              className={cx(
                'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium ring-1 ring-inset transition',
                active ? 'bg-brand-50 text-brand-700 ring-brand-300' : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50',
                focusRing,
              )}
            >
              <Icon name={t.icon} size={12} /> {t.label}
            </button>
          );
        })}
      </div>
      {f.type === 'number' && (
        <Field label="Unit" hint="Optional, e.g. kW, LPH, ppm, metres">
          <Input value={f.unit ?? ''} onChange={(e) => set({ unit: e.target.value })} placeholder="kW" />
        </Field>
      )}
      {f.type === 'select' && <OptionsEditor options={f.options ?? []} onChange={(options) => set({ options })} />}
    </div>
  );
}

function OptionsEditor({ options, onChange }) {
  return (
    <div>
      <span className="mb-1.5 block text-xs font-medium text-slate-600">Choices</span>
      <div className="flex flex-col gap-1.5">
        {options.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-full ring-2 ring-inset ring-slate-300" />
            <Input value={o} onChange={(e) => onChange(options.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Choice ${i + 1}`} />
            <button
              type="button"
              onClick={() => onChange(options.filter((_, j) => j !== i))}
              disabled={options.length <= 2}
              aria-label="Remove choice"
              className="grid h-9 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-danger-50 hover:text-danger-600 disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <Icon name="x" size={13} />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => onChange([...options, ''])} className="inline-flex h-8 w-fit items-center gap-1.5 rounded-md px-2 text-xs font-medium text-brand-700 hover:bg-brand-50">
          <Icon name="plus" size={12} /> Add choice
        </button>
      </div>
    </div>
  );
}

/** Checks a field definition; returns an error message or ''. */
export function fieldError(f, takenLabels = []) {
  if (!f.label.trim()) return 'Give the field a name.';
  if (takenLabels.includes(f.label.trim().toLowerCase())) return 'A field with this name already exists.';
  if (f.type === 'select' && (f.options ?? []).filter((o) => o.trim()).length < 2) return 'Add at least two choices.';
  return '';
}

/**
 * Inline panel to add a field: pick from the library (fields used in this industry's
 * templates) or define a custom one.
 */
export function AddFieldPanel({ library, existing, onAdd, onClose }) {
  const taken = existing.map((f) => f.label.trim().toLowerCase());
  const available = library.filter((f) => !taken.includes(f.label.trim().toLowerCase()));
  const [tab, setTab] = useState(available.length ? 'library' : 'custom');
  const [draft, setDraft] = useState({ label: '', type: 'text', required: false });
  const [error, setError] = useState('');

  const addCustom = () => {
    const err = fieldError(draft, taken);
    if (err) return setError(err);
    onAdd({
      ...draft,
      id: newId('fd'),
      key: `custom_${newId('k').split('-').slice(1).join('')}`,
      label: draft.label.trim(),
      options: draft.type === 'select' ? draft.options.map((o) => o.trim()).filter(Boolean) : undefined,
      custom: true,
    });
    setDraft({ label: '', type: 'text', required: false });
    setError('');
  };

  return (
    <div className="animate-pop rounded-2xl bg-white p-4 shadow-lift ring-1 ring-brand-200">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          {[
            ['library', `From template library${available.length ? ` · ${available.length}` : ''}`],
            ['custom', 'Custom field'],
          ].map(([v, l]) => (
            <button
              key={v}
              type="button"
              onClick={() => setTab(v)}
              className={cx('h-7 rounded-md px-3 text-xs font-medium transition', tab === v ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-900/5' : 'text-slate-500 hover:text-slate-800', focusRing)}
            >
              {l}
            </button>
          ))}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className={cx('grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700', focusRing)}>
          <Icon name="x" size={15} />
        </button>
      </div>

      {tab === 'library' ? (
        available.length ? (
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {available.map((f) => (
              <li key={f.key}>
                <button
                  type="button"
                  onClick={() => onAdd({ ...f, id: newId('fd'), options: f.options ? [...f.options] : undefined, locked: false })}
                  className={cx('group flex w-full items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 text-left ring-1 ring-inset ring-slate-100 transition hover:bg-white hover:ring-brand-200', focusRing)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-slate-800">{f.label}</span>
                    <span className="block text-[11px] text-slate-400">{typeLabel(f)}</span>
                  </span>
                  <Icon name="plus" size={14} className="text-slate-400 group-hover:text-brand-600" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-4 text-center text-[13px] text-slate-500">Every library field is already on this project. Create a custom one instead.</p>
        )
      ) : (
        <div className="flex flex-col gap-3">
          <Field label="Field name" error={error}>
            <Input
              value={draft.label}
              onChange={(e) => {
                setDraft({ ...draft, label: e.target.value });
                setError('');
              }}
              placeholder="Tilt angle"
              autoFocus
              error={error}
            />
          </Field>
          <FieldTypeSettings value={draft} onChange={(d) => { setDraft(d); setError(''); }} />
          <label className="flex w-fit cursor-pointer items-center gap-2 text-[13px] text-slate-700">
            <input type="checkbox" checked={draft.required} onChange={(e) => setDraft({ ...draft, required: e.target.checked })} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
            Required
          </label>
          <div className="flex justify-end">
            <Button variant="primary" onClick={addCustom}>
              <Icon name="plus" size={14} /> Add field
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
