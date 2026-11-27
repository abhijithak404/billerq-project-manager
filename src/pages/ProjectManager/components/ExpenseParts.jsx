// Building blocks shared by the overview's Expenses card and the project's Expenses card.
import { categoryStore, PAYMENT_MODES, useExpenseCategories } from '../data/expenseCategories';
import { formatDate } from '../utils/date';
import { formatINR } from '../utils/format';
import { Badge, Button, Icon, cx, table as t } from './ui';

const MODE = Object.fromEntries(PAYMENT_MODES.map((m) => [m.value, m.label]));

export function CategoryIcon({ category, size = 'md' }) {
  useExpenseCategories(); // re-render when categories change
  const c = categoryStore.get(category);
  return (
    <span className={cx('grid shrink-0 place-items-center rounded-lg', size === 'sm' ? 'h-7 w-7' : 'h-9 w-9', c.tile)} title={c.label}>
      <Icon name={c.icon} size={size === 'sm' ? 13 : 16} />
    </span>
  );
}

export function CategoryChip({ category }) {
  useExpenseCategories(); // re-render when categories change
  const c = categoryStore.get(category);
  return (
    <span className={cx('inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-[11px] font-medium ring-1 ring-inset', c.chip)}>
      <Icon name={c.icon} size={11} />
      {c.label}
    </span>
  );
}

/** One thin bar split by category share. */
export function StackedBar({ categories, className = '' }) {
  return (
    <div className={cx('flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-slate-100', className)}>
      {categories.map((c) => (
        <span key={c.key} className={cx('h-full first:rounded-l-full last:rounded-r-full', c.bar)} style={{ width: `${c.pct}%` }} title={`${c.label}: ${formatINR(c.amount)}`} />
      ))}
    </div>
  );
}

/**
 * Category list: one quiet line each (colour dot, name, share, amount). The colour matches
 * the stacked bar above it, so no per-row bars or icons are needed. With `limit`, the
 * smallest categories fold into one "Other" line.
 */
export function CategoryBreakdown({ categories, onSelect, active, limit }) {
  const shown = limit && categories.length > limit ? categories.slice(0, limit - 1) : categories;
  const rest = categories.slice(shown.length);
  const rows = rest.length
    ? [
        ...shown,
        {
          key: '__other',
          label: `Other · ${rest.length}`,
          bar: 'bg-slate-300',
          amount: rest.reduce((n, c) => n + c.amount, 0),
          pct: rest.reduce((n, c) => n + c.pct, 0),
          title: rest.map((c) => c.label).join(', '),
        },
      ]
    : shown;
  return (
    <ul className="flex flex-col">
      {rows.map((c) => {
        const selectable = onSelect && c.key !== '__other';
        return (
          <li key={c.key}>
            <button
              type="button"
              onClick={selectable ? () => onSelect(c.key) : undefined}
              disabled={!selectable}
              title={c.title}
              className={cx(
                'flex w-full items-center gap-2.5 rounded-lg px-2 py-[7px] text-left text-[13px] transition disabled:cursor-default',
                active === c.key ? 'bg-slate-100' : 'enabled:hover:bg-slate-50',
              )}
            >
              <span className={cx('h-2 w-2 shrink-0 rounded-full', c.bar)} />
              <span className="min-w-0 flex-1 truncate text-slate-700">{c.label}</span>
              <span className="w-9 shrink-0 text-right text-xs tabular-nums text-slate-400">{Math.round(c.pct)}%</span>
              <span className="w-[4.5rem] shrink-0 text-right font-medium tabular-nums text-slate-900">{formatINR(c.amount)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Expense rows with bill and approval status. */
/** onOpen(expense) makes rows clickable (opens the expense panel). */
export function ExpenseTable({ rows, showProject = false, showPayer = true, canApprove = false, onApprove, onOpenProject, onOpen }) {
  return (
    <div className={t.wrap}>
      <table className={t.table}>
        <thead>
          <tr>
            <th className={t.th}>Date</th>
            {showProject && <th className={t.th}>Project</th>}
            <th className={t.th}>Expense</th>
            {showPayer && <th className={t.th}>Paid by</th>}
            <th className={cx(t.th, '!text-right')}>Amount</th>
            <th className={t.th}>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr
              key={e.id}
              onClick={onOpen ? (ev) => !ev.target.closest('button, a, input, label') && onOpen(e) : undefined}
              className={cx('transition-colors hover:bg-slate-50/80', onOpen && 'cursor-pointer')}
            >
              <td className={cx(t.td, 'whitespace-nowrap text-xs text-slate-500')}>{formatDate(e.date)}</td>
              {showProject && (
                <td className={t.td}>
                  <button type="button" onClick={() => onOpenProject?.(e.project)} className="text-left hover:text-brand-600">
                    <div className="max-w-[160px] truncate font-medium text-slate-900">{e.project.customer.name}</div>
                    <div className={t.mono}>{e.project.projectNo}</div>
                  </button>
                </td>
              )}
              <td className={t.td}>
                <div className="leading-snug text-slate-800">{e.description}</div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <CategoryChip category={e.category} />
                  {!e.billAttached ? (
                    <span className="text-[11px] font-medium text-warning-700">No bill</span>
                  ) : (
                    onOpen && (
                      <button
                        type="button"
                        onClick={() => onOpen(e)}
                        className="inline-flex h-5 items-center gap-0.5 rounded px-1 text-[11px] font-medium text-slate-500 transition hover:bg-brand-50 hover:text-brand-700"
                      >
                        <Icon name="paperclip" size={11} /> Bill
                      </button>
                    )
                  )}
                </div>
              </td>
              {showPayer && (
                <td className={cx(t.td, 'whitespace-nowrap text-xs')}>
                  <div className="text-slate-700">{e.payer?.name ?? '—'}</div>
                  <div className="text-slate-400">{MODE[e.paymentMode] ?? e.paymentMode}</div>
                </td>
              )}
              <td className={cx(t.td, t.num, 'font-semibold text-slate-900')}>{formatINR(e.amount)}</td>
              <td className={t.td}>
                {e.status === 'pending' ? (
                  canApprove ? (
                    <Button variant="xs" onClick={() => onApprove?.(e)}>Approve</Button>
                  ) : (
                    <Badge tone="warning">Pending</Badge>
                  )
                ) : (
                  <Badge tone="success">Approved</Badge>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
