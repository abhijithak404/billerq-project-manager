import { formatINR, formatINRCompact } from '../utils/format';
import { EXPENSE_PERIODS } from '../utils/selectors';
import { CategoryBreakdown, ExpenseTable, StackedBar } from './ExpenseParts';
import { AccentIcon, Button, EmptyState, Icon, Wash, LinkButton, Segmented, Skeleton, SkeletonList, cx, surface } from './ui';

/**
 * Project expenses across all visible projects: total and trend, spend by category,
 * the projects spending most, and the latest entries (with approval for approvers).
 * `data` comes from expenseOverview().
 */
export default function ExpensesOverview({ data, loading, period, onPeriodChange, canApprove, onApprove, onAdd, onViewAll, onOpenProject, onOpenExpense }) {
  const pctUp = data?.change != null && data.change > 0;

  return (
    <section className={cx(surface, 'relative isolate min-w-0 overflow-hidden')}>
      <Wash accent="violet" />
      <header className="relative flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div className="flex min-w-[12rem] flex-1 items-start gap-3">
          <AccentIcon accent="violet" icon="receipt" />
          <div>
          <h3 className="text-[15px] font-semibold tracking-tight text-slate-900">Project Expenses</h3>
          <p className="mt-0.5 text-[13px] text-slate-500">Every cost logged against a project</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Expense period" value={period} onChange={onPeriodChange} options={EXPENSE_PERIODS} />
          <Button variant="primary" className="!h-9" onClick={onAdd}>
            <Icon name="plus" size={14} /> Add expense
          </Button>
        </div>
      </header>

      {loading || !data ? (
        <div className="grid gap-6 p-5 lg:grid-cols-3">
          <div>
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="mt-3 h-8 w-1/2" />
            <Skeleton className="mt-5 h-2.5 w-full rounded-full" />
            <Skeleton className="mt-5 h-16 w-full rounded-lg" />
          </div>
          <SkeletonList rows={4} />
          <SkeletonList rows={4} />
        </div>
      ) : data.count === 0 ? (
        <EmptyState icon="receipt" title="No expenses logged for this period." message="Add travel, labour, food and small purchases against a project to track what each job really costs.">
          <Button onClick={onAdd}>
            <Icon name="plus" size={14} /> Add the first expense
          </Button>
        </EmptyState>
      ) : (
        <>
          <div className="grid gap-x-10 gap-y-6 px-5 pb-5 pt-4 lg:grid-cols-2 xl:grid-cols-3">
            {/* Total */}
            <div className="min-w-0">
              <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
                <span className="text-[30px] font-semibold leading-none tracking-tight tabular-nums text-slate-900">{formatINR(data.total)}</span>
                {data.change != null && (
                  <span
                    className={cx('inline-flex items-center gap-1 text-xs font-medium', pctUp ? 'text-warning-700' : 'text-success-700')}
                    title={`${formatINR(data.prevTotal)} in the ${data.prevLabel}`}
                  >
                    <Icon name={pctUp ? 'trendUp' : 'trendDown'} size={12} />
                    {Math.abs(Math.round(data.change))}% vs {data.prevLabel}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[13px] text-slate-500">
                {data.count} entries · {data.projectCount} {data.projectCount === 1 ? 'project' : 'projects'}
              </p>
              <StackedBar categories={data.categories} className="mt-4" />

              {(data.pending.count > 0 || data.noBill.count > 0) && (
                <ul className="mt-5 divide-y divide-slate-100 border-t border-slate-100 text-[13px]">
                  <Flag dot="bg-warning-500" label="Pending approval" count={data.pending.count} amount={data.pending.amount} onClick={() => onViewAll?.('pending')} />
                  <Flag dot="bg-danger-500" label="Without a bill" count={data.noBill.count} amount={data.noBill.amount} onClick={() => onViewAll?.('no_bill')} />
                </ul>
              )}
            </div>

            {/* By category */}
            <div className="min-w-0">
              <Label>By category</Label>
              <div className="-mx-2">
                <CategoryBreakdown categories={data.categories} limit={6} />
              </div>
            </div>

            {/* Top projects */}
            <div className="min-w-0 lg:col-span-2 xl:col-span-1">
              <Label>Highest spend</Label>
              <ul className="-mx-2 flex flex-col">
                {data.topProjects.slice(0, 5).map(({ project, amount, pctOfContract }) => (
                  <li key={project.id}>
                    <button
                      type="button"
                      onClick={() => onOpenProject?.(project)}
                      title={`${project.projectNo} · contract ${formatINRCompact(project.contractValue)}`}
                      className="group flex w-full items-center gap-2.5 rounded-lg px-2 py-[7px] text-left text-[13px] transition hover:bg-slate-50"
                    >
                      <span className="min-w-0 flex-1 truncate text-slate-700 group-hover:text-brand-700">{project.customer.name}</span>
                      <span className={cx('shrink-0 text-xs tabular-nums', pctOfContract > 5 ? 'font-medium text-warning-700' : 'text-slate-400')}>
                        {pctOfContract.toFixed(1)}%
                      </span>
                      <span className="w-[4.5rem] shrink-0 text-right font-medium tabular-nums text-slate-900">{formatINR(amount)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-1 px-0 text-[11px] text-slate-400">% = share of the contract value spent</p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between px-5 pb-1">
              <Label className="!mb-0">Latest entries</Label>
              <LinkButton onClick={() => onViewAll?.()}>All expenses</LinkButton>
            </div>
            <div className="pb-2">
              <ExpenseTable rows={data.recent.slice(0, 5)} showProject showPayer={false} canApprove={canApprove} onApprove={onApprove} onOpenProject={onOpenProject} onOpen={onOpenExpense && ((e) => onOpenExpense(data.recent.slice(0, 5), e))} />
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function Label({ children, className = '' }) {
  return <div className={cx('mb-2 text-xs font-medium text-slate-500', className)}>{children}</div>;
}

function Flag({ dot, label, count, amount, onClick }) {
  if (!count) return null;
  return (
    <li>
      <button type="button" onClick={onClick} className="group -mx-2 flex w-[calc(100%+1rem)] items-center gap-2.5 rounded-lg px-2 py-2 text-left transition hover:bg-slate-50">
        <span className={cx('h-1.5 w-1.5 shrink-0 rounded-full', dot)} />
        <span className="flex-1 text-slate-700 group-hover:text-brand-700">
          {count} {label.toLowerCase()}
        </span>
        <span className="font-medium tabular-nums text-slate-900">{formatINR(amount)}</span>
        <Icon name="chevron" size={13} className="text-slate-300 group-hover:text-brand-600" />
      </button>
    </li>
  );
}
