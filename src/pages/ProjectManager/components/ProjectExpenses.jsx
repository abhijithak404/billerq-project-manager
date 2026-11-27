import { useState } from 'react';
import { useCategoryMap } from '../data/expenseCategories';
import { formatINR } from '../utils/format';
import { CategoryBreakdown, ExpenseTable, StackedBar } from './ExpenseParts';
import { AccentIcon, Button, EmptyState, Icon, Wash, cx, focusRing, surface } from './ui';

/**
 * Every expense on one project: total against the contract value, spend by category
 * (click a category to filter), and the full list with approval.
 * `data` is buildProjectView().expenses.
 */
export default function ProjectExpenses({ data, contractValue, canApprove, onApprove, onAdd, onOpenExpense, limit = 8 }) {
  const [category, setCategory] = useState(null);
  const categories = useCategoryMap();
  const [showAll, setShowAll] = useState(false);
  const rows = category ? data.rows.filter((e) => e.category === category) : data.rows;
  const visible = showAll ? rows : rows.slice(0, limit);
  const pct = data.pctOfContract;

  return (
    <section className={cx(surface, 'relative isolate min-w-0 overflow-hidden')}>
      <Wash accent="violet" />
      <header className="relative flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div className="flex min-w-[12rem] flex-1 items-start gap-3">
          <AccentIcon accent="violet" icon="receipt" />
          <div>
          <h3 className="text-[15px] font-semibold tracking-tight text-slate-900">Expenses</h3>
          <p className="mt-0.5 text-[13px] text-slate-500">Everything spent on this project, by category</p>
          </div>
        </div>
        <Button variant="primary" className="!h-9" onClick={onAdd}>
          <Icon name="plus" size={14} /> Add expense
        </Button>
      </header>

      {data.rows.length === 0 ? (
        <EmptyState icon="receipt" title="No expenses on this project yet." message="Log fuel, crew wages, food, transport and small purchases as they happen." />
      ) : (
        <div className="grid gap-x-8 gap-y-6 px-5 pb-3 pt-4 xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
          <div className="min-w-0">
            <div className="text-xs font-medium uppercase tracking-wider text-slate-400">Total spent</div>
            <div className="mt-1.5 text-[30px] font-semibold leading-none tracking-tight tabular-nums text-slate-900">{formatINR(data.total)}</div>
            <p className="mt-1.5 text-[13px] text-slate-500">
              <span className={cx('font-medium', pct > 5 ? 'text-warning-700' : 'text-slate-700')}>{pct.toFixed(1)}%</span> of {formatINR(contractValue)} contract ·{' '}
              {data.rows.length} entries
            </p>
            <StackedBar categories={data.categories} className="mt-4" />
            <div className="mt-4 grid grid-cols-3 gap-2 text-[11px]">
              <Stat label="This month" value={formatINR(data.thisMonth)} />
              <Stat label="Pending" value={`${data.pending.count} · ${formatINR(data.pending.amount)}`} tone={data.pending.count ? 'text-warning-700' : undefined} />
              <Stat label="No bill" value={data.noBill} tone={data.noBill ? 'text-danger-700' : undefined} />
            </div>
            <div className="mb-1 mt-5 flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
              By category
              {category && (
                <button type="button" onClick={() => setCategory(null)} className={cx('normal-case tracking-normal text-brand-600 hover:text-brand-700', focusRing)}>
                  Show all
                </button>
              )}
            </div>
            <div className="-mx-2">
              <CategoryBreakdown categories={data.categories} active={category} onSelect={(k) => setCategory((c) => (c === k ? null : k))} />
            </div>
          </div>

          <div className="min-w-0 xl:-mr-5">
            <div className="mb-1 flex items-center justify-between gap-2 xl:pr-5">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                {category ? categories[category]?.label : 'All entries'} · {rows.length}
              </span>
            </div>
            <div className="-mx-5 xl:mx-0 [&_th:first-child]:xl:pl-0 [&_td:first-child]:xl:pl-0">
              <ExpenseTable rows={visible} canApprove={canApprove} onApprove={onApprove} onOpen={onOpenExpense && ((e) => onOpenExpense(rows, e))} />
            </div>
            {rows.length > limit && (
              <div className="pb-2 pt-3 xl:pr-5">
                <button type="button" onClick={() => setShowAll((v) => !v)} className={cx('text-[13px] font-medium text-brand-700 hover:text-brand-800', focusRing)}>
                  {showAll ? 'Show fewer' : `Show all ${rows.length} entries`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function Stat({ label, value, tone = 'text-slate-900' }) {
  return (
    <div className="rounded-lg bg-slate-50 px-2.5 py-2">
      <div className="text-slate-500">{label}</div>
      <div className={cx('mt-0.5 truncate text-xs font-semibold tabular-nums', tone)}>{value}</div>
    </div>
  );
}
