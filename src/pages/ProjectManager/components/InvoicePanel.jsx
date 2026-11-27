import { useEffect, useRef } from 'react';
import { formatDate } from '../utils/date';
import { formatINR } from '../utils/format';
import { Button, Icon, cx, focusRing } from './ui';

const MODE = { bank: 'Bank transfer', upi: 'UPI', cheque: 'Cheque', cash: 'Cash' };

/** ₹ amount in Indian words, e.g. 396000 → "Three Lakh Ninety Six Thousand". */
export function rupeesInWords(n) {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (x) => (x < 20 ? ones[x] : `${tens[Math.floor(x / 10)]}${x % 10 ? ` ${ones[x % 10]}` : ''}`);
  const three = (x) => `${x >= 100 ? `${ones[Math.floor(x / 100)]} Hundred${x % 100 ? ' ' : ''}` : ''}${x % 100 ? two(x % 100) : ''}`;
  let v = Math.round(n);
  if (!v) return 'Zero';
  const parts = [];
  [
    [10000000, 'Crore'],
    [100000, 'Lakh'],
    [1000, 'Thousand'],
  ].forEach(([size, word]) => {
    if (v >= size) {
      parts.push(`${size === 10000000 ? rupeesInWords(Math.floor(v / size)) : two(Math.floor(v / size))} ${word}`);
      v %= size;
    }
  });
  if (v) parts.push(three(v));
  return parts.join(' ');
}

/**
 * Side panel showing the invoice for a milestone: company and customer, the line item, total in
 * words, payments received and balance. Paid invoices get a PAID stamp. Print prints only the
 * invoice. In BillerQ the official PDF comes from billing; this is the same data laid out.
 *
 *  milestone  payment row: { label, percent, amount, dueDate, invoiceNo, invoicedOn, paidOn, receipts,
 *             status, received, outstanding, project }
 *  company    { name, billing: { address, gstin, phone, email, bank } }
 *  onRecordPayment()  optional, shown while there's a balance
 */
export default function InvoicePanel({ milestone: m, company, onClose, onRecordPayment }) {
  const closeRef = useRef(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const p = m.project;
  const b = company?.billing ?? {};
  const receipts = m.receipts ?? [];
  const received = receipts.reduce((n, r) => n + r.amount, 0);
  const balance = Math.max(0, m.amount - received);
  const paid = m.status === 'paid' || balance === 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      {/* Print only the invoice sheet */}
      <style>{`@media print {
        body * { visibility: hidden !important; }
        #invoice-sheet, #invoice-sheet * { visibility: visible !important; }
        #invoice-sheet { position: absolute; left: 0; top: 0; width: 100%; margin: 0; box-shadow: none !important; border: 0 !important; }
      }`}</style>
      <aside role="dialog" aria-modal="true" aria-label={`Invoice ${m.invoiceNo}`} className="flex h-full w-full max-w-[680px] animate-fade-in flex-col bg-slate-100 shadow-2xl">
        <header className="flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-3">
          <Icon name="doc" size={16} className="text-slate-400" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold text-slate-900">{m.invoiceNo}</div>
            <div className="truncate text-xs text-slate-500">
              {p.customer.name} · {m.label}
            </div>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className={cx('grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800', focusRing)}>
            <Icon name="x" size={16} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-6">
          {/* The sheet */}
          <article id="invoice-sheet" className="relative mx-auto max-w-[600px] overflow-hidden rounded-lg bg-white p-5 text-[12px] leading-relaxed text-slate-700 shadow-sm ring-1 ring-slate-200 sm:p-8">

            {/* From / invoice meta */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="min-w-0 sm:max-w-[60%]">
                <div className="text-[15px] font-bold text-slate-900">{company?.name}</div>
                {b.address && <div className="mt-1 text-slate-500">{b.address}</div>}
                <div className="mt-1 text-slate-500">
                  {b.gstin && <>GSTIN {b.gstin}</>}
                  {b.phone && <> · {b.phone}</>}
                </div>
                {b.email && <div className="text-slate-500">{b.email}</div>}
              </div>
              <div className="w-full sm:w-auto sm:text-right">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Tax invoice</div>
                <div className="mt-1 text-[15px] font-bold tabular-nums text-slate-900">{m.invoiceNo}</div>
                <dl className="mt-1 grid grid-cols-[auto_auto] justify-start gap-x-3 text-slate-500 sm:justify-end">
                  <dt>Date</dt>
                  <dd className="tabular-nums text-slate-800">{formatDate(m.invoicedOn ?? m.dueDate)}</dd>
                  <dt>Due</dt>
                  <dd className="tabular-nums text-slate-800">{formatDate(m.dueDate)}</dd>
                </dl>
              </div>
            </div>

            {/* Bill to / project */}
            <div className="grid grid-cols-1 gap-4 border-b border-slate-200 py-4 sm:grid-cols-2">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Bill to</div>
                <div className="mt-1 font-semibold text-slate-900">{p.customer.name}</div>
                <div className="text-slate-500">{p.area}, Kerala</div>
                {p.customer.phone && <div className="text-slate-500">{p.customer.phone}</div>}
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Project</div>
                <div className="mt-1 font-semibold text-slate-900">{p.projectNo}</div>
                <div className="text-slate-500">{p.title}</div>
                <div className="text-slate-500">Contract value {formatINR(p.contractValue)}</div>
              </div>
            </div>

            {/* Line item */}
            <table className="mt-4 w-full border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="w-8 py-2 font-semibold">#</th>
                  <th className="py-2 font-semibold">Description</th>
                  <th className="py-2 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-slate-100 align-top">
                  <td className="py-3 text-slate-400">1</td>
                  <td className="py-3">
                    <div className="font-medium text-slate-900">{m.label}</div>
                    <div className="text-slate-500">
                      {m.percent}% of contract · {p.title}
                    </div>
                  </td>
                  <td className="py-3 text-right font-medium tabular-nums text-slate-900">{formatINR(m.amount)}</td>
                </tr>
              </tbody>
            </table>
            <div className="mt-3 flex items-start justify-between gap-4">
              {paid ? (
                <div aria-label={`Paid${m.paidOn ? ` on ${formatDate(m.paidOn)}` : ''}`} className="ml-2 mt-1 rotate-[-8deg] rounded-md border-[3px] border-success-500/70 px-3 py-0.5 text-center text-success-600/90">
                  <div className="text-lg font-black tracking-[0.2em]">PAID</div>
                  {m.paidOn && <div className="-mt-0.5 text-[10px] font-semibold tracking-wider">{formatDate(m.paidOn)}</div>}
                </div>
              ) : (
                <span />
              )}
              <div className="flex flex-1 flex-col items-end gap-1">
                <div className="flex w-full max-w-[260px] justify-between text-[13px] font-bold text-slate-900">
                  <span>Total</span>
                  <span className="tabular-nums">{formatINR(m.amount)}</span>
                </div>
                <div className="text-[11px] text-slate-400">Amounts include GST</div>
              </div>
            </div>
            <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-slate-600">
              <span className="text-slate-400">In words: </span>Rupees {rupeesInWords(m.amount)} only
            </p>

            {/* Payments against this invoice */}
            <div className="mt-5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Payments received</div>
              {receipts.length ? (
                <table className="mt-1 w-full border-collapse">
                  <tbody>
                    {receipts.map((r, i) => (
                      <tr key={i} className="border-b border-slate-100">
                        <td className="py-2 tabular-nums">{formatDate(r.date)}</td>
                        <td className="py-2">
                          {MODE[r.mode] ?? r.mode}
                          {r.reference && <span className="text-slate-400"> · {r.reference}</span>}
                          {r.note && <span className="text-slate-400"> · {r.note}</span>}
                        </td>
                        <td className="py-2 text-right tabular-nums text-success-700">{formatINR(r.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="mt-1 text-slate-500">None yet.</p>
              )}
              <div className="mt-2 flex flex-col items-end gap-0.5">
                <div className="flex w-full max-w-[260px] justify-between">
                  <span className="text-slate-500">Received</span>
                  <span className="tabular-nums text-success-700">{formatINR(received)}</span>
                </div>
                <div className={cx('flex w-full max-w-[260px] justify-between font-semibold', balance ? 'text-slate-900' : 'text-success-700')}>
                  <span>Balance due</span>
                  <span className="tabular-nums">{formatINR(balance)}</span>
                </div>
              </div>
            </div>

            {b.bank && (
              <div className="mt-5 border-t border-slate-200 pt-3 text-slate-500">
                <span className="font-medium text-slate-700">Pay to: </span>
                {b.bank}
              </div>
            )}
            <div className="mt-4 text-center text-[10px] text-slate-400">Invoice preview from BillerQ · {company?.name}</div>
          </article>
        </div>

        <footer className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-white px-5 py-3">
          <Button onClick={() => window.print()}>
            <Icon name="doc" size={14} /> Print
          </Button>
          <span className="flex-1" />
          {!paid && onRecordPayment && (
            <Button variant="primary" onClick={onRecordPayment}>
              Record payment
            </Button>
          )}
        </footer>
      </aside>
    </div>
  );
}
