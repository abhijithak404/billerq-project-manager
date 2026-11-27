import { useEffect, useRef } from 'react';
import { formatDate } from '../utils/date';
import { formatINR, initials } from '../utils/format';
import ActivityTimeline from './ActivityTimeline';
import ProjectExpenses from './ProjectExpenses';
import SummaryCard, { ON_COLOR } from './SummaryCard';
import { barsFor } from '../theme';
import { MiniBars } from './charts';
import UpcomingTasks from './UpcomingTasks';
import { Badge, Button, Card, Chip, Icon, Skeleton, cx, rise, surface, table as t } from './ui';

const STAGE_BADGE = {
  completed: { tone: 'success', label: 'Completed' },
  in_progress: { tone: 'info', label: 'In progress' },
  delayed: { tone: 'danger', label: 'Delayed' },
  not_started: { tone: 'neutral', label: 'Not started' },
};
const PAY_BADGE = {
  paid: { tone: 'success', label: 'Paid' },
  invoiced: { tone: 'info', label: 'Invoiced' },
  due: { tone: 'warning', label: 'Due' },
  overdue: { tone: 'danger', label: 'Overdue' },
  scheduled: { tone: 'neutral', label: 'Scheduled' },
};
const FORM_BADGE = {
  approved: { tone: 'success', label: 'Approved' },
  awaiting: { tone: 'info', label: 'With Electricity Board' },
  to_generate: { tone: 'warning', label: 'To generate' },
  not_due: { tone: 'neutral', label: 'Not due yet' },
};

/**
 * Dashboard for one project. `view` comes from buildProjectView().
 * onOpen(tab?) opens the full project page; onRaiseInvoice(milestone); onUpload(stage); onGenerateForm(type).
 */
export default function ProjectView({ view, loading, pendingIds, taskTab, onTaskTabChange, onOpen, onRaiseInvoice, onUpload, onGenerateForm, onTaskClick, canApprove, onApproveExpense, onAddExpense, onOpenExpense }) {
  if (loading || !view) return <ProjectViewSkeleton />;
  const { project, stages, tasks, activity } = view;

  return (
    <div key={project.id} className="flex flex-col gap-5">
      <ProjectHero view={view} onOpen={onOpen} />
      <ProjectKpis view={view} onOpen={onOpen} />

      {/* Stage timeline | payment plan + activity (right column stretches to match) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 [&>*]:min-w-0">
        <div className={cx('flex xl:col-span-2 [&>*]:flex-1', rise(5).className)} style={rise(5).style}>
          <StageTimeline view={view} />
        </div>

        {/* xl: the timeline sets the row height; this column fills it and the activity list scrolls. */}
        <div className={cx('flex min-w-0 flex-col gap-5 [&>*:last-child]:flex-1 xl:h-0 xl:min-h-full', rise(6).className)} style={rise(6).style}>
          <PaymentPlan view={view} pendingIds={pendingIds} onRaiseInvoice={onRaiseInvoice} />
          <ActivityTimeline
            items={activity.slice(0, 12)}
            title="Project Activity"
            subtitle={`${activity.length} ${activity.length === 1 ? 'change' : 'changes'} logged`}
            className="min-h-[260px] xl:min-h-0"
            bodyClassName="xl:min-h-0 xl:overflow-y-auto xl:[mask-image:linear-gradient(to_bottom,black_85%,transparent)] [scrollbar-width:thin]"
          />
        </div>
      </div>

      {/* Expenses */}
      <div {...rise(7)}>
        <ProjectExpenses
          key={project.id}
          data={view.expenses}
          contractValue={project.contractValue}
          canApprove={canApprove}
          onApprove={onApproveExpense}
          onAdd={onAddExpense}
          onOpenExpense={onOpenExpense && ((rows, e) => onOpenExpense(rows.map((r) => ({ ...r, project: r.project ?? project })), e))}
        />
      </div>

      {/* Tasks | documents */}
      <div className={cx('grid grid-cols-1 gap-5 lg:grid-cols-2 [&>*]:min-w-0', rise(8).className)} style={rise(8).style}>
        <UpcomingTasks
          upcoming={tasks.filter((x) => !x.daysLate)}
          overdue={tasks.filter((x) => x.daysLate).map((x) => x)}
          tab={taskTab}
          onTabChange={onTaskTabChange}
          upcomingLabel="Open"
          upcomingSubtitle="Open tasks on this project"
          upcomingEmpty={['No upcoming tasks.', 'Add tasks to the current stage from the project page.']}
          onViewAll={() => onOpen?.('tasks')}
          onTaskClick={onTaskClick}
        />
        <ProjectDocuments view={view} onUpload={onUpload} onGenerateForm={onGenerateForm} />
      </div>
    </div>
  );
}

/** Customer, status, chips and the stage stepper. `onOpen` adds an "Open project" button. */
export function ProjectHero({ view, onOpen, className = '' }) {
  const { project, manager, status, daysOverdue, stages } = view;
  return (
    <section className={cx(surface, 'p-5 sm:p-6', rise(0).className, className)}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-4">
            <span className={cx('grid h-12 w-12 shrink-0 place-items-center rounded-xl', 'bg-brand-50 text-brand-600')}>
              <Icon name={project.industry === 'solar' ? 'sun' : 'drop'} size={22} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold tracking-tight text-slate-900">{project.customer.name}</h2>
                {status === 'delayed' && <Badge tone="danger">Delayed {daysOverdue} days</Badge>}
                {status === 'on_track' && <Badge tone="info">On track</Badge>}
                {status === 'completed' && <Badge tone="success">Handed over</Badge>}
              </div>
              <p className="mt-1 text-[13px] text-slate-500">
                <span className="tabular-nums">{project.projectNo}</span> · {project.title} · {project.area} · {formatINR(project.contractValue)}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {project.source === 'quotation' ? (
                  <Chip tone="success" icon="convert">From {project.quotationNo}</Chip>
                ) : (
                  <Chip icon="plus">New project</Chip>
                )}
                <Chip icon="calendar">Started {formatDate(project.startedOn)}</Chip>
                {project.handover && (
                  <>
                    <Chip tone="success" icon="check">{project.handover.serviceAccountNo}</Chip>
                    <Chip tone="success" icon="shield">{project.handover.warrantyItems} warranty items</Chip>
                    {project.handover.amcPlan ? <Chip tone="info">{project.handover.amcPlan}</Chip> : <Chip>No AMC</Chip>}
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-end">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                {initials(manager?.name)}
              </span>
              <div className="text-xs">
                <div className="text-slate-400">Project manager</div>
                <div className="font-medium text-slate-900">{manager?.name ?? '—'}</div>
              </div>
            </div>
            {onOpen && (
              <Button onClick={() => onOpen()}>
                Open project <Icon name="arrow" size={14} />
              </Button>
            )}
          </div>
        </div>

        <StageStepper stages={stages} />
      </section>
  );
}

/** Progress, current stage, payments and tasks as four cards. `onOpen(tab)` makes them links. */
export function ProjectKpis({ view, onOpen }) {
  const { project, status, stages, current, progress, payments, tasks, overdueTasks, missingDocs } = view;
  const receivedPct = Math.round((payments.received / project.contractValue) * 100);
  return (
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          index={1}
          title="Progress"
          icon="check"
          tone={status === 'completed' ? 'success' : 'brand'}
          value={progress.pct}
          format={(n) => `${Math.round(n)}%`}
          delta={{ text: `${progress.done}/${progress.total} stages`, tone: 'neutral' }}
          caption={status === 'completed' ? `Took ${view.daysRunning} days end to end` : `Running for ${view.daysRunning} days`}
          chart={
            <div className="flex gap-1">
              {stages.map((st, i) => (
                <span
                  key={st.key}
                  title={`${st.label}: ${STAGE_BADGE[st.status].label}`}
                  className={cx(
                    'h-2 flex-1 origin-left animate-grow-x rounded-full motion-reduce:animate-none',
                    st.status === 'completed' ? 'bg-success-500' : st.status === 'delayed' ? 'bg-danger-500' : st.status === 'in_progress' ? 'bg-brand-500' : 'bg-slate-200',
                  )}
                  style={{ animationDelay: `${200 + i * 50}ms` }}
                />
              ))}
            </div>
          }
          onClick={() => onOpen?.('stages')}
        />
        <SummaryCard
          index={2}
          title="Current Stage"
          icon="clock"
          tone={current?.status === 'delayed' ? 'danger' : 'brand'}
          value={current ? (current.status === 'delayed' ? `${current.overdueBy}d late` : `Day ${current.actualDays}`) : 'Done'}
          delta={current ? { text: `${current.plannedDays}d planned`, tone: current.status === 'delayed' ? 'down' : 'neutral' } : { text: 'handed over', tone: 'up' }}
          caption={current ? current.label : `Handed over ${formatDate(project.handedOverOn)}`}
          meta={{ text: 'Days spent in each stage' }}
          chart={
            <MiniBars
              values={stages.map((st) => st.actualDays ?? 0)}
              highlight={current ? current.index : stages.length - 1}
              height={40}
              {...ON_COLOR.bars}
              {...barsFor(current?.status === 'delayed' ? 'danger' : 'brand')}
            />
          }
          onClick={() => onOpen?.('stages')}
        />
        <SummaryCard
          index={3}
          title="Payments Received"
          icon="rupee"
          tone="success"
          value={payments.received}
          format={formatINR}
          delta={{ text: `${receivedPct}%`, tone: receivedPct >= 100 ? 'up' : 'neutral' }}
          caption={`of ${formatINR(project.contractValue)} contract`}
          meta={
            payments.nextDue
              ? { text: `Next: ${payments.nextDue.label} · ${formatINR(payments.nextDue.amount)}`, tone: payments.nextDue.status === 'overdue' ? 'danger' : 'muted' }
              : { text: 'Fully paid' }
          }
          chart={
            <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-slate-100">
              <span className="h-full origin-left animate-grow-x rounded-full bg-success-500 motion-reduce:animate-none" style={{ width: `${receivedPct}%`, animationDelay: '250ms' }} />
              <span
                className="h-full origin-left animate-grow-x rounded-full bg-brand-300 motion-reduce:animate-none"
                style={{ width: `${(payments.invoiced / project.contractValue) * 100}%`, animationDelay: '450ms' }}
                title="Invoiced, not yet paid"
              />
            </div>
          }
          onClick={() => onOpen?.('payments')}
        />
        <SummaryCard
          index={4}
          title="Open Tasks"
          icon="calendar"
          tone={overdueTasks ? 'danger' : 'brand'}
          value={tasks.length}
          delta={overdueTasks ? { text: `${overdueTasks} overdue`, tone: 'down' } : { text: 'on time', tone: 'up' }}
          caption={missingDocs ? `${missingDocs} required ${missingDocs === 1 ? 'document' : 'documents'} missing` : 'All required documents in'}
          chart={
            <div className="grid grid-cols-3 gap-1.5 text-center">
              {[
                ['Overdue', overdueTasks, overdueTasks ? 'bg-danger-50 text-danger-700' : 'bg-slate-50 text-slate-500'],
                ['Upcoming', tasks.length - overdueTasks, 'bg-brand-50 text-brand-700'],
                ['Docs missing', missingDocs, missingDocs ? 'bg-warning-50 text-warning-700' : 'bg-slate-50 text-slate-500'],
              ].map(([label, v, tone]) => (
                <span key={label} className={cx('rounded-lg px-1.5 py-1.5', tone)}>
                  <span className="block text-sm font-semibold tabular-nums">{v}</span>
                  <span className="block truncate text-[10px] opacity-80">{label}</span>
                </span>
              ))}
            </div>
          }
          onClick={() => onOpen?.('tasks')}
        />
      </div>
  );
}

/** Planned against actual dates for every stage. */
export function StageTimeline({ view, className = 'h-full' }) {
  const { project, stages } = view;
  return (
          <Card accent="indigo" icon="columns" title="Stage Timeline" subtitle="Planned against actual dates for every stage" flush className={className}>
            <div className={t.wrap}>
              <table className={t.table}>
                <thead>
                  <tr>
                    <th className={t.th}>Stage</th>
                    <th className={t.th}>Planned</th>
                    <th className={t.th}>Actual</th>
                    <th className={cx(t.th, '!text-right')}>Days</th>
                    <th className={t.th}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {stages.map((st) => {
                    const b = STAGE_BADGE[st.status];
                    const over = st.actualDays != null && st.plannedDays != null && st.actualDays > st.plannedDays;
                    return (
                      <tr key={st.key} className={st.key === project.currentStage ? 'bg-brand-50/40' : undefined}>
                        <td className={t.td}>
                          <div className={cx(t.main, st.status === 'not_started' && '!font-normal !text-slate-500')}>{st.label}</div>
                          {st.docsTotal > 0 && st.startedOn && (
                            <div className={cx(t.sub, st.status === 'completed' && st.docsUploaded < st.docsTotal && '!text-danger-600')}>
                              Docs {st.docsUploaded}/{st.docsTotal}
                            </div>
                          )}
                        </td>
                        <td className={cx(t.td, 'whitespace-nowrap text-xs text-slate-500')}>
                          {shortDate(st.plannedStart)} – {shortDate(st.dueDate)}
                        </td>
                        <td className={cx(t.td, 'whitespace-nowrap text-xs text-slate-700')}>
                          {st.startedOn ? `${shortDate(st.startedOn)} – ${st.completedOn ? shortDate(st.completedOn) : 'now'}` : <span className="text-slate-300">—</span>}
                        </td>
                        <td className={cx(t.td, t.num, 'text-xs')}>
                          {st.actualDays != null ? (
                            <>
                              <span className={cx('font-semibold', over ? 'text-warning-700' : 'text-slate-900')}>{st.actualDays}</span>
                              <span className="text-slate-400">/{st.plannedDays}</span>
                            </>
                          ) : (
                            <span className="text-slate-400">{st.plannedDays}</span>
                          )}
                        </td>
                        <td className={t.td}>
                          <Badge tone={b.tone}>{st.status === 'delayed' ? `${st.overdueBy}d late` : b.label}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
  );
}

/** Milestones with invoice status and Raise Invoice. */
/** `onRecordPayment(milestone)` adds Record payment to invoiced milestones. */
export function PaymentPlan({ view, pendingIds, onRaiseInvoice, onRecordPayment, onViewInvoice }) {
  const { project, payments } = view;
  return (
        <Card accent="emerald" icon="rupee" title="Payment Plan" subtitle={`Received ${formatINR(payments.received)} · Outstanding ${formatINR(payments.outstanding)}`}>
          <div className="mb-4 flex h-2 overflow-hidden rounded-full bg-slate-100">
            <span className="h-full bg-success-500" style={{ width: `${(payments.received / project.contractValue) * 100}%` }} />
            <span className="h-full bg-brand-400" style={{ width: `${(payments.invoiced / project.contractValue) * 100}%` }} />
          </div>
          <ul className="-my-1.5 divide-y divide-slate-100">
            {payments.milestones.map((m) => {
              const b = PAY_BADGE[m.status];
              const pending = pendingIds?.has(m.id);
              const got = (m.receipts ?? []).reduce((n, x) => n + x.amount, 0);
              const part = got > 0 && m.status !== 'paid';
              return (
                <li key={m.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-slate-900">{m.label}</div>
                    <div className={cx('text-xs', m.status === 'overdue' ? 'text-danger-600' : 'text-slate-500')}>
                      {m.status === 'paid' ? 'Paid' : m.status === 'scheduled' ? 'Expected' : 'Due'} {formatDate(m.status === 'paid' && m.paidOn ? m.paidOn : m.dueDate)}
                      {m.invoiceNo &&
                        (onViewInvoice ? (
                          <>
                            {' · '}
                            <button type="button" onClick={() => onViewInvoice(m)} title="View invoice" className="text-slate-400 underline decoration-slate-300 underline-offset-2 hover:text-brand-700">
                              {m.invoiceNo}
                            </button>
                          </>
                        ) : (
                          <span className="text-slate-400"> · {m.invoiceNo}</span>
                        ))}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="font-semibold tabular-nums text-slate-900">{formatINR(m.amount)}</span>
                    {part && <span className="text-[11px] tabular-nums text-success-700">{formatINR(got)} received</span>}
                    {m.status === 'invoiced' && onRecordPayment ? (
                      <Button variant="xs" onClick={() => onRecordPayment(m)}>
                        Record payment
                      </Button>
                    ) : m.invoiceStatus === 'not_invoiced' ? (
                      <Button variant="xs" disabled={pending} onClick={() => onRaiseInvoice?.(m)}>
                        {pending ? 'Raising…' : 'Raise Invoice'}
                      </Button>
                    ) : (
                      <Badge tone={b.tone}>{b.label}</Badge>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
  );
}

/** Stage documents and (solar) Electricity Board forms. */
export function ProjectDocuments({ view, onUpload, onGenerateForm }) {
  const { stages, forms } = view;
  return (
        <Card accent="amber" icon="doc" title={forms ? 'Documents & Electricity Board Forms' : 'Documents'} subtitle="Required files for each stage reached so far">
          {forms && (
            <div className="mb-4 grid grid-cols-3 gap-2">
              {forms.map((f) => {
                const b = FORM_BADGE[f.status];
                return (
                  <div key={f.type} className="rounded-lg bg-slate-50 px-3 py-2.5">
                    <div className="text-xs font-semibold text-slate-900">{f.label}</div>
                    <div className="mb-1.5 text-[11px] text-slate-500">{f.purpose}</div>
                    {f.status === 'to_generate' ? (
                      <Button variant="xs" className="w-full" onClick={() => onGenerateForm?.(f.type)}>Generate</Button>
                    ) : (
                      <Chip tone={b.tone}>{b.label}</Chip>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <ul className="-my-1.5 divide-y divide-slate-100">
            {stages
              .filter((st) => st.startedOn && st.docsTotal > 0)
              .map((st) => (
                <li key={st.key} className="py-3">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold uppercase tracking-wider text-slate-400">{st.label}</span>
                    <span className="shrink-0 text-xs tabular-nums text-slate-400">{st.docsUploaded}/{st.docsTotal}</span>
                  </div>
                  <ul className="flex flex-col gap-1.5">
                    {st.documents.map((d) => {
                      const missing = !d.uploaded && st.status === 'completed';
                      return (
                        <li key={d.label} className="flex items-center gap-2 text-[13px]">
                          <span
                            className={cx(
                              'grid h-5 w-5 shrink-0 place-items-center rounded-full',
                              d.uploaded ? 'bg-success-50 text-success-600' : missing ? 'bg-danger-50 text-danger-600' : 'bg-slate-100 text-slate-400',
                            )}
                          >
                            <Icon name={d.uploaded ? 'handshake' : missing ? 'alert' : 'clock'} size={11} />
                          </span>
                          <span className={cx('min-w-0 flex-1 truncate', d.uploaded ? 'text-slate-700' : missing ? 'font-medium text-danger-700' : 'text-slate-500')}>
                            {d.label}
                          </span>
                          {!d.uploaded && (
                            <button type="button" onClick={() => onUpload?.(st)} className="shrink-0 text-xs font-medium text-brand-700 hover:text-brand-800">
                              Upload
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
          </ul>
        </Card>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function shortDate(iso) {
  if (!iso) return '—';
  const [, m, d] = iso.split('-').map(Number);
  return `${String(d).padStart(2, '0')} ${MONTHS[m - 1]}`;
}

/** Horizontal stage tracker: done, current (blue / red when late), upcoming. Scrolls on narrow screens. */
function StageStepper({ stages }) {
  const scroller = useRef(null);
  // On narrow screens, start the scroll at the current stage instead of stage 1.
  useEffect(() => {
    const box = scroller.current;
    const cur = box?.querySelector('[data-current="true"]');
    if (box && cur && box.scrollWidth > box.clientWidth) {
      box.scrollLeft = cur.offsetLeft - box.clientWidth / 2 + cur.offsetWidth / 2;
    }
  }, [stages]);
  return (
    <div ref={scroller} className="-mx-5 mt-6 overflow-x-auto px-5 pb-1 sm:-mx-6 sm:px-6">
      <ol className="grid" style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(96px, 1fr))` }}>
        {stages.map((st, i) => {
          const done = st.status === 'completed';
          const late = st.status === 'delayed';
          const active = st.status === 'in_progress' || (late && st.startedOn);
          const lineDone = i > 0 && (done || active);
          return (
            <li key={st.key} data-current={Boolean(active)} className="relative flex flex-col items-center px-1 text-center">
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={cx('absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2', lineDone ? 'bg-success-400' : 'bg-slate-200')}
                  style={{ right: 'calc(50% + 14px)', width: 'calc(100% - 28px)' }}
                />
              )}
              <span
                className={cx(
                  'relative z-[1] grid h-7 w-7 place-items-center rounded-full text-[11px] font-semibold',
                  done && 'bg-success-500 text-white',
                  active && !late && 'bg-brand-600 text-white ring-4 ring-brand-100',
                  late && active && 'bg-danger-500 text-white ring-4 ring-danger-100',
                  late && !active && 'bg-white text-danger-500 ring-2 ring-inset ring-danger-300',
                  !done && !active && !late && 'bg-white text-slate-400 ring-2 ring-inset ring-slate-200',
                )}
              >
                {done ? <Icon name="handshake" size={13} /> : i + 1}
              </span>
              <span className={cx('mt-2 line-clamp-2 text-[11px] leading-tight', active ? 'font-semibold text-slate-900' : done ? 'text-slate-600' : 'text-slate-400')}>
                {st.label}
              </span>
              <span className={cx('mt-0.5 text-[10px] tabular-nums', late ? 'font-medium text-danger-600' : 'text-slate-400')}>
                {done ? shortDate(st.completedOn) : late ? `${st.overdueBy}d late` : `due ${shortDate(st.dueDate)}`}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function ProjectViewSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true">
      <div className={cx(surface, 'p-6')}>
        <div className="flex items-center gap-4">
          <Skeleton className="h-12 w-12 rounded-xl" />
          <div className="flex-1">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="mt-2 h-3 w-1/2" />
          </div>
        </div>
        <div className="mt-8 flex gap-6">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-7 w-7 rounded-full" />)}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <SummaryCard key={i} loading />)}
      </div>
    </div>
  );
}
