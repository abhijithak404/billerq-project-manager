import { useEffect, useRef, useState } from 'react';
import { formatDate, toISODate, today } from '../utils/date';
import { formatINR } from '../utils/format';
import { Button, Icon, cx, focusRing } from './ui';

const MODES = [
  { value: 'bank', label: 'Bank transfer' },
  { value: 'upi', label: 'UPI' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'cash', label: 'Cash' },
];
const input =
  'h-10 w-full rounded-lg border-0 bg-white px-3 text-[13px] text-slate-900 shadow-sm ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500';

/**
 * Record money received against an invoiced milestone. The amount defaults to what's still
 * outstanding; less than that is a part payment and the rest stays open.
 *  milestone  { label, amount, invoiceNo, receipts, project }
 *  onSave({ amount, date, mode, reference, note })
 */
export default function RecordPaymentDialog({ milestone: m, onClose, onSave }) {
  const received = (m.receipts ?? []).reduce((n, r) => n + r.amount, 0);
  const outstanding = Math.max(0, m.amount - received);
  const [form, setForm] = useState({ amount: String(outstanding), date: toISODate(today()), mode: 'bank', reference: '', note: '' });
  const [error, setError] = useState('');
  const amountRef = useRef(null);
  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target ? e.target.value : e }));
    setError('');
  };
  useEffect(() => {
    amountRef.current?.select();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const amount = Math.round(Number(form.amount) || 0);
  const remaining = outstanding - amount;
  const needsRef = form.mode !== 'cash';

  const save = (e) => {
    e.preventDefault();
    if (amount <= 0) return setError('Enter the amount received.');
    if (amount > outstanding) return setError(`That's more than the ${formatINR(outstanding)} outstanding.`);
    if (!form.date) return setError('Pick the date it was received.');
    if (form.date > toISODate(today())) return setError('The payment date can’t be in the future.');
    if (needsRef && !form.reference.trim()) return setError(form.mode === 'cheque' ? 'Add the cheque number.' : 'Add the transaction reference (UTR / UPI ID).');
    onSave({ amount, date: form.date, mode: form.mode, reference: form.reference.trim(), note: form.note.trim() });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form role="dialog" aria-modal="true" aria-labelledby="record-payment-title" onSubmit={save} className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-w-md sm:rounded-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <h2 id="record-payment-title" className="text-[15px] font-semibold text-slate-900">Record payment</h2>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {m.project?.customer?.name} · {m.label}
              {m.invoiceNo && ` · ${m.invoiceNo}`}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className={cx('grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700', focusRing)}>
            <Icon name="x" size={16} />
          </button>
        </header>

        <div className="flex flex-col gap-4 overflow-y-auto px-5 py-4">
          <dl className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs">
            <div>
              <dt className="text-slate-500">Milestone</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-slate-900">{formatINR(m.amount)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Received</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-success-700">{formatINR(received)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Outstanding</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-slate-900">{formatINR(outstanding)}</dd>
            </div>
          </dl>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600">Amount received</span>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-slate-400">₹</span>
                <input
                  ref={amountRef}
                  value={form.amount}
                  onChange={(e) => set('amount')(e.target.value.replace(/[^0-9]/g, ''))}
                  inputMode="numeric"
                  className={cx(input, 'pl-7 tabular-nums')}
                />
              </div>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600">Received on</span>
              <input type="date" value={form.date} max={toISODate(today())} onChange={set('date')} className={input} />
            </label>
          </div>
          {amount > 0 && amount < outstanding && (
            <p className="-mt-2 rounded-lg bg-warning-50 px-3 py-2 text-xs text-warning-800">
              Part payment. {formatINR(remaining)} stays outstanding on this milestone.
            </p>
          )}

          <fieldset>
            <legend className="mb-1.5 text-xs font-medium text-slate-600">Mode</legend>
            <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1">
              {MODES.map((x) => (
                <button
                  key={x.value}
                  type="button"
                  onClick={() => set('mode')(x.value)}
                  aria-pressed={form.mode === x.value}
                  className={cx('h-8 rounded-md text-xs font-medium transition', form.mode === x.value ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-900/5' : 'text-slate-500 hover:text-slate-800', focusRing)}
                >
                  {x.value === 'bank' ? 'Bank' : x.label}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-600">
              {form.mode === 'cheque' ? 'Cheque number' : form.mode === 'cash' ? 'Receipt number' : 'Reference (UTR / UPI ID)'}
              {!needsRef && <span className="font-normal text-slate-400"> (optional)</span>}
            </span>
            <input value={form.reference} onChange={set('reference')} placeholder={form.mode === 'cheque' ? '004512' : form.mode === 'cash' ? 'RCPT-0142' : 'UTR 4021 8833 1290'} className={input} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-600">
              Note <span className="font-normal text-slate-400">(optional)</span>
            </span>
            <input value={form.note} onChange={set('note')} placeholder="e.g. Balance after TDS" className={input} />
          </label>

          {(m.receipts ?? []).length > 0 && (
            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-600">Earlier payments</div>
              <ul className="divide-y divide-slate-100 rounded-lg ring-1 ring-inset ring-slate-200">
                {m.receipts.map((r, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                    <span className="text-slate-600">
                      {formatDate(r.date)} · {MODES.find((x) => x.value === r.mode)?.label ?? r.mode}
                      {r.reference && <span className="text-slate-400"> · {r.reference}</span>}
                    </span>
                    <span className="font-medium tabular-nums text-slate-900">{formatINR(r.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {error && <p className="rounded-lg bg-danger-50 px-3 py-2 text-[13px] text-danger-700">{error}</p>}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
          <span className="text-xs text-slate-500">{amount >= outstanding && amount > 0 ? 'Marks the milestone as paid.' : ' '}</span>
          <div className="flex gap-2">
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="primary" type="submit">
              Record {amount > 0 ? formatINR(amount) : 'payment'}
            </Button>
          </div>
        </footer>
      </form>
    </div>
  );
}
