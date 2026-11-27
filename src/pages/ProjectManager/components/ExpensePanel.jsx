import { useEffect, useRef, useState } from 'react';
import { PAYMENT_MODES, useExpenseCategories } from '../data/expenseCategories';
import { CategoryQuickAdd } from './CategoryParts';
import { billFromFile, billOf, fileSize, isPdf } from '../utils/bills';
import { formatDate, timeAgo } from '../utils/date';
import { canEditExpense, editNeedsReason, FIELD_LABELS, historyOf, removeMode } from '../utils/expenseRules';
import { formatINR } from '../utils/format';
import { CategoryChip } from './ExpenseParts';
import { Badge, Button, Icon, cx, focusRing, selectArrow } from './ui';

const MODE = Object.fromEntries(PAYMENT_MODES.map((m) => [m.value, m.label]));
const FIELDS = ['projectId', 'category', 'amount', 'date', 'description', 'paidBy', 'paymentMode'];
const input =
  'h-9 w-full rounded-lg border-0 bg-white px-3 text-[13px] text-slate-900 shadow-sm ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500';

/**
 * Side panel for one expense: the bill, the details, its history, and (when allowed) edit,
 * delete / cancel, attach or replace the bill, and approve. ← / → step through `items`.
 *
 *  items        expenses (with `project`, `payer`) in list order
 *  startId      the expense to open on; startEditing opens straight into the form
 *  who          { role, userId } for the edit rules (utils/expenseRules.js)
 *  projects     [{ id, label }] the expense can be moved to; people [{ id, name }] who can have paid
 *  usersById    names for the history
 *  onSave(e, changes, reason) · onRemove(e, 'delete'|'cancel', reason) · onAttach(e, bill) · onApprove(e)
 */
export default function ExpensePanel({ items, startId, startEditing = false, who, canApprove, projects = [], people = [], usersById = {}, onClose, onSave, onRemove, onAttach, onApprove, canManageCategories = false }) {
  const [id, setId] = useState(startId);
  const [mode, setMode] = useState(startEditing ? 'edit' : 'view'); // view | edit | remove
  const [zoom, setZoom] = useState(false);
  const closeRef = useRef(null);
  const i = Math.max(0, items.findIndex((e) => e.id === id));
  const e = items[i];
  const bill = e && billOf(e);
  const editable = canEditExpense(e, who);
  const removal = removeMode(e, who);

  const go = (d) => {
    const next = items[i + d];
    if (next) {
      setId(next.id);
      setMode('view');
      setZoom(false);
    }
  };

  useEffect(() => {
    closeRef.current?.focus();
  }, []);
  useEffect(() => {
    const onKey = (ev) => {
      if (ev.key === 'Escape') {
        if (mode !== 'view') setMode('view');
        else onClose();
      }
      if (mode !== 'view' || ev.target.closest?.('input, textarea, select')) return;
      if (ev.key === 'ArrowRight') go(1);
      if (ev.key === 'ArrowLeft') go(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  if (!e) return null;
  const cancelled = e.status === 'cancelled';

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px]" onMouseDown={(ev) => ev.target === ev.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" aria-label="Expense" className="flex h-full w-full max-w-[560px] animate-fade-in flex-col bg-white shadow-2xl">
        {/* Header */}
        <header className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold text-slate-900">{mode === 'edit' ? 'Edit expense' : 'Expense'}</div>
            <div className="text-xs text-slate-500">
              {i + 1} of {items.length}
            </div>
          </div>
          {mode === 'view' && (
            <>
              <NavBtn onClick={() => go(-1)} disabled={i === 0} label="Previous expense">
                <Icon name="chevron" size={15} className="rotate-180" />
              </NavBtn>
              <NavBtn onClick={() => go(1)} disabled={i === items.length - 1} label="Next expense">
                <Icon name="chevron" size={15} />
              </NavBtn>
              <span className="mx-1 h-5 w-px bg-slate-200" />
            </>
          )}
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className={cx('grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800', focusRing)}>
            <Icon name="x" size={16} />
          </button>
        </header>

        {mode === 'edit' ? (
          <EditForm key={e.id} e={e} projects={projects} people={people} canManageCategories={canManageCategories} onCancel={() => setMode('view')} onSave={(changes, reason) => { onSave(e, changes, reason); setMode('view'); }} />
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {cancelled && (
                <div className="flex items-start gap-2 border-b border-danger-100 bg-danger-50 px-5 py-2.5 text-[13px] text-danger-800">
                  <Icon name="x" size={14} className="mt-0.5" />
                  <span>Cancelled. It stays on record but no longer counts towards totals.</span>
                </div>
              )}

              {/* Bill */}
              {bill ? (
                <div className="relative bg-slate-100">
                  {isPdf(bill) ? (
                    <iframe title={bill.name} src={bill.url} className="h-[48vh] w-full" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setZoom((z) => !z)}
                      aria-label={zoom ? 'Fit to panel' : 'Zoom in'}
                      className={cx('flex w-full items-center justify-center overflow-auto p-4', zoom ? 'max-h-[70vh] cursor-zoom-out items-start' : 'h-[40vh] cursor-zoom-in')}
                    >
                      <img src={bill.url} alt={`Bill for ${e.description}`} className={cx('rounded-md bg-white shadow-lg ring-1 ring-slate-900/10', zoom ? 'max-w-none' : 'max-h-full max-w-full object-contain')} style={zoom ? { width: '150%' } : undefined} />
                    </button>
                  )}
                  <div className="flex items-center gap-2 border-t border-slate-200/70 bg-white px-5 py-2 text-xs">
                    <Icon name="paperclip" size={13} className="text-slate-400" />
                    <span className="min-w-0 flex-1 truncate text-slate-600">
                      {bill.name}
                      {bill.size ? ` · ${fileSize(bill.size)}` : ''}
                      {bill.sample ? ' · sample receipt (demo)' : ''}
                    </span>
                    <a href={bill.url} download={bill.name} className="font-medium text-brand-700 hover:text-brand-800">Download</a>
                    {editable && (
                      <FilePick onPick={(b) => onAttach(e, b)} className="font-medium text-brand-700 hover:text-brand-800">Replace</FilePick>
                    )}
                  </div>
                </div>
              ) : (
                !cancelled && (
                  <div className="px-5 pt-5">
                    <FilePick
                      onPick={(b) => onAttach(e, b)}
                      className="flex w-full items-center gap-3 rounded-xl border border-dashed border-warning-300 bg-warning-50/50 px-4 py-4 text-left transition hover:bg-warning-50"
                    >
                      <span className="grid h-9 w-9 place-items-center rounded-lg bg-warning-100 text-warning-700">
                        <Icon name="upload" size={16} />
                      </span>
                      <span className="min-w-0 text-[13px]">
                        <span className="block font-medium text-slate-900">No bill yet. Attach a photo or PDF</span>
                        <span className="block text-xs text-slate-500">Expenses without a bill are flagged for follow-up</span>
                      </span>
                    </FilePick>
                  </div>
                )
              )}

              {/* Details */}
              <div className="px-5 py-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className={cx('text-[15px] font-semibold leading-snug', cancelled ? 'text-slate-500 line-through' : 'text-slate-900')}>{e.description}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <CategoryChip category={e.category} />
                      {e.status === 'pending' ? <Badge tone="warning">Pending</Badge> : cancelled ? <Badge tone="danger">Cancelled</Badge> : <Badge tone="success">Approved</Badge>}
                    </div>
                  </div>
                  <div className={cx('shrink-0 text-right text-[22px] font-semibold tabular-nums tracking-tight', cancelled ? 'text-slate-400 line-through' : 'text-slate-900')}>{formatINR(e.amount)}</div>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-[13px]">
                  <Detail label="Project" value={`${e.project?.customer?.name ?? ''} · ${e.project?.projectNo ?? ''}`} />
                  <Detail label="Date" value={formatDate(e.date)} />
                  <Detail label="Paid by" value={e.payer?.name ?? usersById[e.paidBy]?.name ?? '—'} />
                  <Detail label="Mode" value={MODE[e.paymentMode] ?? e.paymentMode} />
                </dl>

                {/* History */}
                <div className="mt-5">
                  <div className="mb-2 text-xs font-medium text-slate-500">History</div>
                  <ol className="relative flex flex-col gap-3 border-l border-slate-200 pl-4">
                    {historyOf(e).map((h, n) => (
                      <li key={n} className="relative text-[13px]">
                        <span className={cx('absolute -left-[21px] top-1.5 h-2 w-2 rounded-full ring-2 ring-white', HISTORY_DOT[h.action] ?? 'bg-slate-300')} />
                        <div className="text-slate-700">
                          <span className="font-medium text-slate-900">{h.by ? usersById[h.by]?.name ?? 'Someone' : 'A manager'}</span> {historyText(h)}
                        </div>
                        {h.note && <div className="mt-0.5 rounded-md bg-slate-50 px-2 py-1 text-xs text-slate-600">“{h.note}”</div>}
                        <div className="text-[11px] text-slate-400">{h.at ? (h.at.length > 10 ? timeAgo(h.at) : formatDate(h.at)) : 'Date not recorded'}</div>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>

            {/* Actions */}
            {mode === 'remove' ? (
              <RemoveConfirm
                kind={removal}
                e={e}
                onBack={() => setMode('view')}
                onConfirm={(reason) => {
                  onRemove(e, removal, reason);
                  setMode('view');
                  if (removal === 'delete') onClose();
                }}
              />
            ) : (
              <footer className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
                {editable && (
                  <Button onClick={() => setMode('edit')}>
                    <Icon name="edit" size={14} /> Edit
                  </Button>
                )}
                {removal && (
                  <button type="button" onClick={() => setMode('remove')} className={cx('inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-danger-700 hover:bg-danger-50', focusRing)}>
                    <Icon name="trash" size={14} /> {removal === 'delete' ? 'Delete' : 'Cancel expense'}
                  </button>
                )}
                {!editable && (
                  <span className="text-xs text-slate-500">
                    {cancelled
                      ? 'Cancelled expenses are kept for the record and can’t be changed.'
                      : e.status === 'approved'
                        ? 'Approved. Only an admin or manager can change it.'
                        : 'Only the person who logged it or a manager can change it.'}
                  </span>
                )}
                <span className="flex-1" />
                {canApprove && e.status === 'pending' && (
                  <Button
                    variant="primary"
                    onClick={() => {
                      onApprove(e);
                      go(1); // straight on to the next one
                    }}
                  >
                    <Icon name="check" size={14} /> Approve {formatINR(e.amount)}
                  </Button>
                )}
              </footer>
            )}
          </>
        )}
      </aside>
    </div>
  );
}

const HISTORY_DOT = { logged: 'bg-slate-400', approved: 'bg-success-500', edited: 'bg-brand-500', bill: 'bg-brand-500', cancelled: 'bg-danger-500' };

function historyText(h) {
  if (h.action === 'logged') return 'logged this expense';
  if (h.action === 'approved') return 'approved it';
  if (h.action === 'bill') return h.replaced ? 'replaced the bill' : 'attached the bill';
  if (h.action === 'cancelled') return 'cancelled it';
  if (h.action === 'edited') return `changed ${(h.changes ?? []).map((k) => FIELD_LABELS[k] ?? k).join(', ')}`;
  return h.action;
}

// ---------------------------------------------------------------------------- edit

function EditForm({ e, projects, people, canManageCategories, onCancel, onSave }) {
  const allCategories = useExpenseCategories();
  const [addingCategory, setAddingCategory] = useState(false);
  const [form, setForm] = useState(() => Object.fromEntries(FIELDS.map((k) => [k, k === 'amount' ? String(e.amount) : e[k] ?? ''])));
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const set = (k) => (ev) => {
    setForm((f) => ({ ...f, [k]: ev.target.value }));
    setError('');
  };
  const changes = FIELDS.filter((k) => String(form[k]) !== String(k === 'amount' ? e.amount : e[k] ?? ''));
  const needsReason = editNeedsReason(e);

  const save = (ev) => {
    ev.preventDefault();
    const amount = Number(form.amount);
    if (!changes.length) return onCancel();
    if (!amount || amount <= 0) return setError('Enter an amount above ₹0.');
    if (!form.description.trim()) return setError('Add a short description.');
    if (needsReason && !reason.trim()) return setError('This expense is approved. Say why you are changing it.');
    onSave(Object.fromEntries(changes.map((k) => [k, k === 'amount' ? Math.round(amount) : k === 'description' ? form.description.trim() : form[k]])), reason.trim());
  };

  return (
    <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4">
        <Field label="Description">
          <input value={form.description} onChange={set('description')} className={input} autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-slate-400">₹</span>
              <input value={form.amount} onChange={(ev) => setForm((f) => ({ ...f, amount: ev.target.value.replace(/[^0-9.]/g, '') }))} inputMode="decimal" className={cx(input, 'pl-7 tabular-nums')} />
            </div>
          </Field>
          <Field label="Date">
            <input type="date" value={form.date} onChange={set('date')} className={input} />
          </Field>
        </div>
        <Field label="Project">
          <select value={form.projectId} onChange={set('projectId')} className={cx(input, selectArrow)}>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Category">
          <select
            value={form.category}
            onChange={(ev) => (ev.target.value === '__new' ? setAddingCategory(true) : set('category')(ev))}
            className={cx(input, selectArrow)}
          >
            {/* Archived categories stay selectable only for an expense that already uses one. */}
            {allCategories
              .filter((c) => !c.archived || c.key === e.category)
              .map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                  {c.archived ? ' (archived)' : ''}
                </option>
              ))}
            {canManageCategories && <option value="__new">+ New category…</option>}
          </select>
        </Field>
        {addingCategory && (
          <CategoryQuickAdd
            onCancel={() => setAddingCategory(false)}
            onCreated={(c) => {
              setAddingCategory(false);
              setForm((f) => ({ ...f, category: c.key }));
            }}
          />
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Paid by">
            <select value={form.paidBy} onChange={set('paidBy')} className={cx(input, selectArrow)}>
              {people.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Payment mode">
            <select value={form.paymentMode} onChange={set('paymentMode')} className={cx(input, selectArrow)}>
              {PAYMENT_MODES.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </Field>
        </div>
        {needsReason && (
          <Field label="Reason for the change" hint="Required for an approved expense. Shown in its history.">
            <textarea
              value={reason}
              onChange={(ev) => {
                setReason(ev.target.value);
                setError('');
              }}
              rows={2}
              placeholder="e.g. Amount corrected to match the bill"
              className={cx(input, 'h-auto py-2')}
            />
          </Field>
        )}
        {error && <p className="rounded-lg bg-danger-50 px-3 py-2 text-[13px] text-danger-700">{error}</p>}
      </div>
      <footer className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
        <span className="flex-1 text-xs text-slate-500">{changes.length ? `Changing ${changes.map((k) => FIELD_LABELS[k]).join(', ')}` : 'No changes yet'}</span>
        <Button onClick={onCancel}>Cancel</Button>
        <Button variant="primary" type="submit" disabled={!changes.length}>
          Save changes
        </Button>
      </footer>
    </form>
  );
}

// ---------------------------------------------------------------------------- remove

function RemoveConfirm({ kind, e, onBack, onConfirm }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const cancel = kind === 'cancel';
  return (
    <footer className="flex flex-col gap-3 border-t border-danger-100 bg-danger-50/60 px-5 py-4">
      <div className="text-[13px]">
        <div className="font-medium text-slate-900">{cancel ? `Cancel this ${formatINR(e.amount)} expense?` : `Delete this ${formatINR(e.amount)} expense?`}</div>
        <div className="text-xs text-slate-600">
          {cancel ? 'It is approved, so it stays on record with your reason but stops counting towards totals.' : 'It has not been approved yet, so it is removed completely. This can’t be undone.'}
        </div>
      </div>
      {cancel && (
        <textarea
          value={reason}
          onChange={(ev) => {
            setReason(ev.target.value);
            setError('');
          }}
          rows={2}
          autoFocus
          placeholder="Reason, e.g. Logged twice"
          className={cx(input, 'h-auto py-2')}
        />
      )}
      {error && <p className="text-xs font-medium text-danger-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button onClick={onBack}>Keep it</Button>
        <button
          type="button"
          onClick={() => (cancel && !reason.trim() ? setError('Give a reason for cancelling.') : onConfirm(reason.trim()))}
          className={cx('inline-flex h-9 items-center gap-1.5 rounded-lg bg-danger-600 px-4 text-[13px] font-medium text-white shadow-sm hover:bg-danger-500', focusRing)}
        >
          <Icon name="trash" size={14} /> {cancel ? 'Cancel expense' : 'Delete'}
        </button>
      </div>
    </footer>
  );
}

// ---------------------------------------------------------------------------- bits

function FilePick({ onPick, className, children }) {
  return (
    <label className={cx('cursor-pointer focus-within:ring-2 focus-within:ring-brand-500', className)}>
      {children}
      <input
        type="file"
        accept="image/*,application/pdf"
        className="sr-only"
        onChange={(ev) => {
          const f = ev.target.files?.[0];
          if (f) onPick(billFromFile(f));
          ev.target.value = '';
        }}
      />
    </label>
  );
}

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-slate-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>}
    </label>
  );
}

function Detail({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="truncate font-medium text-slate-800">{value}</dd>
    </div>
  );
}

function NavBtn({ children, onClick, disabled, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cx('grid h-8 w-8 place-items-center rounded-lg text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50 disabled:opacity-35 disabled:hover:bg-transparent', focusRing)}
    >
      {children}
    </button>
  );
}
