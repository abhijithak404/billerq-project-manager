import { useEffect, useRef, useState } from 'react';
import { PAYMENT_MODES, useActiveCategories } from '../data/expenseCategories';
import { CategoryQuickAdd } from './CategoryParts';
import { billFromFile, fileSize } from '../utils/bills';
import { toISODate, today } from '../utils/date';
import { Button, Icon, cx, focusRing, selectArrow } from './ui';

const field =
  'h-10 w-full rounded-lg border-0 bg-white px-3 text-[13px] text-slate-900 shadow-sm ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500';

/**
 * Quick form to log an expense against a project.
 *  projects  – [{ id, projectNo, customer }] the user can log against
 *  people    – [{ id, name }] who can have paid
 *  onSave(expense) – called with { projectId, category, amount, date, description, paidBy, paymentMode, billAttached }
 */
export default function AddExpenseDialog({ open, onClose, onSave, projects = [], people = [], defaultProjectId, currentUserId, autoApproved, canManageCategories = false }) {
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const amountRef = useRef(null);
  const categories = useActiveCategories();
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    setForm({
      projectId: defaultProjectId ?? '',
      category: '',
      amount: '',
      date: toISODate(today()),
      description: '',
      paidBy: people.some((p) => p.id === currentUserId) ? currentUserId : people[0]?.id ?? '',
      paymentMode: 'cash',
      bill: null,
    });
    setError('');
    setAdding(false);
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || !form) return null;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));

  const submit = (e) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!form.projectId) return setError('Choose the project this expense belongs to.');
    if (!form.category) return setError('Pick a category.');
    if (!amount || amount <= 0) return setError('Enter an amount above ₹0.');
    if (!form.description.trim()) return setError('Add a short description, e.g. "Auto fare to Electricity Board office".');
    onSave({
      projectId: form.projectId,
      category: form.category,
      amount: Math.round(amount),
      date: form.date,
      description: form.description.trim(),
      paidBy: form.paidBy,
      paymentMode: form.paymentMode,
      billAttached: Boolean(form.bill),
      bill: form.bill ?? undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-expense-title"
        onSubmit={submit}
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-w-xl sm:rounded-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="add-expense-title" className="text-base font-semibold tracking-tight text-slate-900">Add expense</h2>
            <p className="mt-0.5 text-[13px] text-slate-500">Log any cost against a project, however small.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className={cx('grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700', focusRing)}>
            <Icon name="x" size={16} />
          </button>
        </header>

        <div className="flex flex-col gap-4 overflow-y-auto px-5 py-5">
          <Label text="Project">
            <select value={form.projectId} onChange={set('projectId')} className={cx(field, selectArrow)}>
              <option value="">Select a project…</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectNo} · {p.customer}
                </option>
              ))}
            </select>
          </Label>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-600">Category</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {categories.map((c) => {
                const active = form.category === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => {
                      set('category')(c.key);
                      setTimeout(() => amountRef.current?.focus(), 0);
                    }}
                    title={c.hint}
                    aria-pressed={active}
                    className={cx(
                      'flex flex-col items-start gap-1.5 rounded-lg p-2.5 text-left ring-1 ring-inset transition',
                      active ? 'bg-brand-50/60 ring-2 ring-brand-500' : 'ring-slate-200 hover:bg-slate-50',
                      focusRing,
                    )}
                  >
                    <span className={cx('grid h-7 w-7 place-items-center rounded-md', c.tile)}>
                      <Icon name={c.icon} size={14} />
                    </span>
                    <span className="text-xs font-medium leading-tight text-slate-800">{c.label}</span>
                  </button>
                );
              })}
              {canManageCategories && !adding && (
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className={cx('flex flex-col items-start gap-1.5 rounded-lg border border-dashed border-slate-300 p-2.5 text-left text-slate-500 transition hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-700', focusRing)}
                >
                  <span className="grid h-7 w-7 place-items-center rounded-md bg-slate-100">
                    <Icon name="plus" size={14} />
                  </span>
                  <span className="text-xs font-medium leading-tight">New category</span>
                </button>
              )}
            </div>
            {adding && (
              <div className="mt-2">
                <CategoryQuickAdd
                  onCancel={() => setAdding(false)}
                  onCreated={(c) => {
                    setAdding(false);
                    set('category')(c.key);
                    setTimeout(() => amountRef.current?.focus(), 0);
                  }}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Label text="Amount">
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-slate-400">₹</span>
                <input
                  ref={amountRef}
                  type="number"
                  inputMode="decimal"
                  min="1"
                  step="1"
                  value={form.amount}
                  onChange={set('amount')}
                  placeholder="0"
                  className={cx(field, 'pl-7 tabular-nums')}
                />
              </div>
            </Label>
            <Label text="Date">
              <input type="date" value={form.date} max={toISODate(today())} onChange={set('date')} className={field} />
            </Label>
          </div>

          <Label text="Description">
            <input value={form.description} onChange={set('description')} placeholder="e.g. Auto fare to Electricity Board section office" className={field} />
          </Label>

          <div className="grid gap-3 sm:grid-cols-2">
            <Label text="Paid by">
              <select value={form.paidBy} onChange={set('paidBy')} className={cx(field, selectArrow)}>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </Label>
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-600">Paid with</span>
              <div className="flex rounded-lg bg-slate-100 p-1">
                {PAYMENT_MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => set('paymentMode')(m.value)}
                    aria-pressed={form.paymentMode === m.value}
                    className={cx(
                      'h-8 flex-1 rounded-md text-xs font-medium transition',
                      form.paymentMode === m.value ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-900/5' : 'text-slate-500 hover:text-slate-800',
                      focusRing,
                    )}
                  >
                    {m.value === 'bank' ? 'Bank' : m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className={cx('flex cursor-pointer items-center gap-3 rounded-lg border border-dashed px-3 py-3 transition', form.bill ? 'border-success-300 bg-success-50/50' : 'border-slate-300 hover:bg-slate-50')}>
            <span className={cx('grid h-8 w-8 place-items-center rounded-lg', form.bill ? 'bg-success-100 text-success-700' : 'bg-slate-100 text-slate-500')}>
              <Icon name={form.bill ? 'handshake' : 'paperclip'} size={15} />
            </span>
            <span className="min-w-0 flex-1 text-[13px]">
              <span className="block truncate font-medium text-slate-800">{form.bill?.name || 'Attach bill or receipt photo'}</span>
              <span className="block text-xs text-slate-500">{form.bill ? `${fileSize(form.bill.size)} · click to change` : 'Photo or PDF. Optional, but expenses without a bill are flagged'}</span>
            </span>
            <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) set('bill')(billFromFile(f)); }} />
          </label>

          {error && <p className="rounded-lg bg-danger-50 px-3 py-2 text-[13px] text-danger-700">{error}</p>}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
          <span className="text-xs text-slate-500">{autoApproved ? 'Saved as approved.' : 'Goes to a manager for approval.'}</span>
          <div className="flex gap-2">
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="primary" type="submit">Save expense</Button>
          </div>
        </footer>
      </form>
    </div>
  );
}

function Label({ text, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-slate-600">{text}</span>
      {children}
    </label>
  );
}
