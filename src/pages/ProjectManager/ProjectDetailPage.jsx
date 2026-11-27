/**
 * Project Manager › Projects › one project (/project-manager/projects/:id), in tabs:
 * Overview · Stages · Payments · Tasks · Documents · Expenses · Activity.
 *
 * Props
 *  projectId      the project to show
 *  initialTab     'overview' | 'stages' | 'payments' | 'tasks' | 'documents' | 'expenses' | 'activity'
 *                 (dashboard links also send 'forms' → documents and 'handover' → overview)
 *  role, currentUser, fetchDashboard, onNavigate
 *  onRaiseInvoice (milestone) => Promise|void · onRecordPayment (milestone, receipt) => Promise|void (Admin / Manager)
 *  onTaskChange (task, patch) => Promise|void   a task ticked done / undone, reassigned or re-dated
 *  onTaskAdded (task) => Promise|void           a task added to a stage
 *  onUploadDocument (stage) => void · onGenerateForm (formType) => void   hand off to BillerQ's document flows
 *  onAddExpense, onApproveExpense, onEditExpense, onRemoveExpense, onAttachBill   as on the Expenses page
 */
import { useEffect, useMemo, useState } from 'react';
import ActivityTimeline from './components/ActivityTimeline';
import AddExpenseDialog from './components/AddExpenseDialog';
import ExpensePanel from './components/ExpensePanel';
import ProjectExpenses from './components/ProjectExpenses';
import InvoicePanel from './components/InvoicePanel';
import RecordPaymentDialog from './components/RecordPaymentDialog';
import { PaymentPlan, ProjectDocuments, ProjectHero, ProjectKpis, ProjectViewSkeleton } from './components/ProjectView';
import StageTasks from './components/StageTasks';
import UpcomingTasks from './components/UpcomingTasks';
import { Button, EmptyState, Icon, Segmented, cx, rise, surface } from './components/ui';
import { expenseActions } from './data/expenseActions';
import { active, expenseStore, useExpenseChanges, withChanges } from './data/expenseStore';
import { fetchProjectDashboard } from './data/mockProjectDashboard';
import { sessionStore, useSession, withSession } from './data/sessionStore';
import { toISODate, today } from './utils/date';
import { formatINR } from './utils/format';
import { APPROVE_ROLES, DASHBOARD_ROLES, buildProjectView, projectOptions } from './utils/selectors';

const TAB_ALIASES = { forms: 'documents', handover: 'overview', tasks: 'tasks' };
const TABS = ['overview', 'stages', 'payments', 'tasks', 'documents', 'expenses', 'activity'];

export default function ProjectDetailPage({
  projectId,
  initialTab = 'overview',
  role = 'admin',
  currentUser,
  fetchDashboard = fetchProjectDashboard,
  onNavigate = () => {},
  onRaiseInvoice,
  onRecordPayment,
  onUploadDocument,
  onTaskChange,
  onTaskAdded,
  onGenerateForm,
  onAddExpense,
  onApproveExpense,
  onEditExpense,
  onRemoveExpense,
  onAttachBill,
}) {
  const canView = DASHBOARD_ROLES.includes(role);
  const canApprove = APPROVE_ROLES.includes(role);
  const userId = currentUser?.id;
  const startTab = TAB_ALIASES[initialTab] ?? (TABS.includes(initialTab) ? initialTab : 'overview');

  const [{ loading, error, data }, setResult] = useState({ loading: true, error: null, data: null });
  const [reload, setReload] = useState(0);
  const [tab, setTab] = useState(startTab);
  const [taskTab, setTaskTab] = useState('upcoming');
  const [pending, setPending] = useState(() => new Set());
  const [expenseDialog, setExpenseDialog] = useState(false);
  const [expenseView, setExpenseView] = useState(null); // { rows, id }
  const [recording, setRecording] = useState(null); // milestone
  const [viewingInvoice, setViewingInvoice] = useState(null); // milestone id
  const session = useSession();
  const expenseChanges = useExpenseChanges();

  useEffect(() => {
    if (!canView) return undefined;
    let alive = true;
    setResult((r) => ({ ...r, loading: true, error: null }));
    fetchDashboard({ role, userId })
      .then((res) => alive && setResult({ loading: false, error: null, data: res.data }))
      .catch((err) => alive && setResult({ loading: false, error: err, data: null }));
    return () => {
      alive = false;
    };
  }, [fetchDashboard, role, userId, canView, reload]);

  const merged = useMemo(() => {
    const base = withSession(data, session);
    return base && { ...base, expenses: active(withChanges(data.expenses, expenseChanges)) };
  }, [data, session, expenseChanges]);
  const view = useMemo(() => (merged ? buildProjectView(merged, projectId, { role, userId }) : null), [merged, projectId, role, userId]);
  const usersById = useMemo(() => Object.fromEntries((data?.users ?? []).map((u) => [u.id, u])), [data]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  // ------------------------------------------------------------------ actions
  const raiseInvoice = async (m) => {
    setPending((s) => new Set(s).add(m.id));
    try {
      await onRaiseInvoice?.(m);
      sessionStore.markInvoiced(m.id);
    } finally {
      setPending((s) => {
        const n = new Set(s);
        n.delete(m.id);
        return n;
      });
    }
  };
  const act = expenseActions(userId, { onApproveExpense, onEditExpense, onRemoveExpense, onAttachBill });
  const saveExpense = async (draft) => {
    const expense = {
      ...draft,
      id: `new-${Date.now()}`,
      createdAt: Date.now(),
      loggedBy: userId,
      status: canApprove ? 'approved' : 'pending',
      history: canApprove ? [{ action: 'approved', by: userId, at: new Date().toISOString() }] : [],
    };
    expenseStore.add(expense);
    setExpenseDialog(false);
    await onAddExpense?.(expense);
  };
  const goList = () => onNavigate('/project-manager/projects');
  const updateTask = (t, patch) => {
    sessionStore.updateTask(t.id, patch);
    return onTaskChange?.(t, patch);
  };
  const toggleTask = (t) => updateTask(t, t.status === 'done' ? { status: 'open', doneOn: null, doneBy: null } : { status: 'done', doneOn: toISODate(today()), doneBy: userId });
  const addTask = (stage, task) => {
    const t = sessionStore.addTask({ ...task, projectId, stageKey: stage.key });
    return onTaskAdded?.(t);
  };

  // ------------------------------------------------------------------ states
  const breadcrumb = (
    <nav className="flex items-center gap-1 text-xs font-medium text-slate-400" aria-label="Breadcrumb">
      <button type="button" onClick={() => onNavigate('/project-manager/dashboard')} className="hover:text-slate-600">
        Project Manager
      </button>
      <Icon name="chevron" size={12} />
      <button type="button" onClick={goList} className="hover:text-slate-600">
        Projects
      </button>
      <Icon name="chevron" size={12} />
      <span aria-current="page" className="tabular-nums text-slate-600">{view?.project.projectNo ?? '…'}</span>
    </nav>
  );

  if (!canView) {
    return (
      <div className={surface}>
        <EmptyState size="page" icon="lock" title="Projects are for managers" message="Your assigned project work is in My Tasks." />
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex flex-col gap-5">
        {breadcrumb}
        <div className={surface}>
          <EmptyState size="page" icon="alert" title="Couldn't load this project" message="Check your connection and try again.">
            <Button onClick={() => setReload((n) => n + 1)}>
              <Icon name="refresh" size={14} /> Try again
            </Button>
          </EmptyState>
        </div>
      </div>
    );
  }
  if (loading || !merged) {
    return (
      <div className="flex flex-col gap-5">
        {breadcrumb}
        <ProjectViewSkeleton />
      </div>
    );
  }
  if (!view) {
    return (
      <div className="flex flex-col gap-5">
        {breadcrumb}
        <div className={surface}>
          <EmptyState size="page" icon="folder" title="Project not found" message="It may have been removed, or it isn't one of the projects you manage.">
            <Button onClick={goList}>All projects</Button>
          </EmptyState>
        </div>
      </div>
    );
  }

  const { project, stages, tasks, activity, payments, missingDocs, expenses } = view;
  const unpaid = payments.milestones.filter((m) => m.status !== 'paid').length;
  const tabs = [
    { value: 'overview', label: 'Overview' },
    { value: 'stages', label: 'Stages', count: `${view.progress.done}/${view.progress.total}` },
    { value: 'payments', label: 'Payments', count: unpaid || null },
    { value: 'tasks', label: 'Tasks', count: tasks.length || null, countTone: view.overdueTasks ? 'danger' : undefined },
    { value: 'documents', label: 'Documents', count: missingDocs || null, countTone: 'danger' },
    { value: 'expenses', label: 'Expenses', count: expenses.rows.length || null },
    { value: 'activity', label: 'Activity' },
  ];
  const openExpense = (rows, e) => setExpenseView({ rows, id: e.id });
  const expenseRows = expenseView
    ? (() => {
        const all = withChanges(data.expenses, expenseChanges);
        return expenseView.rows
          .map((r) => all.find((x) => x.id === r.id))
          .filter(Boolean)
          .map((e) => ({ ...e, project: merged.projects.find((p) => p.id === e.projectId), payer: usersById[e.paidBy] }));
      })()
    : [];
  const options = projectOptions(merged, project.industry, { role, userId });
  const people = (data.users ?? []).filter((u) => u.role !== 'agent');
  const taskList = (limit) => (
    <UpcomingTasks
      upcoming={tasks.filter((x) => !x.daysLate)}
      overdue={tasks.filter((x) => x.daysLate)}
      tab={taskTab}
      onTabChange={setTaskTab}
      upcomingLabel="Open"
      upcomingSubtitle="Open tasks on this project"
      upcomingEmpty={['No open tasks.', 'Tasks added to this project’s stages will appear here.']}
      limit={limit}
      onViewAll={limit < 50 ? () => setTab('tasks') : undefined}
    />
  );

  return (
    <div className="flex min-w-0 flex-col gap-5 text-sm text-slate-900 antialiased">
      <div className={cx('flex flex-wrap items-center justify-between gap-3', rise(0).className)} style={rise(0).style}>
        {breadcrumb}
        <button type="button" onClick={goList} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800">
          <Icon name="chevron" size={13} className="rotate-180" /> All projects
        </button>
      </div>

      <ProjectHero view={view} />

      {/* Tabs */}
      <div className={rise(1).className} style={rise(1).style}>
        <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none]">
          <Segmented label="Project sections" value={tab} onChange={setTab} options={tabs} />
        </div>
      </div>

      {tab === 'overview' && (
        <div className="flex flex-col gap-5">
          <ProjectKpis view={view} onOpen={(t) => setTab(TAB_ALIASES[t] ?? t ?? 'overview')} />
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 [&>*]:min-w-0">
            <div className="flex xl:col-span-2 [&>*]:flex-1">
              <StageTasks key={project.id} view={view} people={people} onToggleTask={toggleTask} onUpdateTask={updateTask} onAddTask={addTask} />
            </div>
            <PaymentPlan view={view} pendingIds={pending} onRaiseInvoice={raiseInvoice} onRecordPayment={canApprove ? (m) => setRecording({ ...m, project }) : undefined} onViewInvoice={(m) => setViewingInvoice(m.id)} />
          </div>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 [&>*]:min-w-0">
            {taskList(6)}
            <ActivityTimeline items={activity.slice(0, 8)} title="Recent Activity" subtitle={`${activity.length} ${activity.length === 1 ? 'change' : 'changes'} logged`} />
          </div>
        </div>
      )}

      {tab === 'stages' && <StageTasks key={project.id} view={view} people={people} onToggleTask={toggleTask} onUpdateTask={updateTask} onAddTask={addTask} />}

      {tab === 'payments' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 [&>*]:min-w-0">
          <div className="lg:col-span-2">
            <PaymentPlan view={view} pendingIds={pending} onRaiseInvoice={raiseInvoice} onRecordPayment={canApprove ? (m) => setRecording({ ...m, project }) : undefined} onViewInvoice={(m) => setViewingInvoice(m.id)} />
          </div>
          <PaymentSummary view={view} />
        </div>
      )}

      {tab === 'tasks' && taskList(100)}

      {tab === 'documents' && <ProjectDocuments view={view} onUpload={onUploadDocument} onGenerateForm={onGenerateForm} />}

      {tab === 'expenses' && (
        <ProjectExpenses
          key={project.id}
          data={expenses}
          contractValue={project.contractValue}
          canApprove={canApprove}
          onApprove={(e) => act.approve([e])}
          onAdd={() => setExpenseDialog(true)}
          onOpenExpense={(rows, e) => openExpense(rows, e)}
          limit={20}
        />
      )}

      {tab === 'activity' && <ActivityTimeline items={activity} title="Activity" subtitle={`Everything that happened on ${project.projectNo}, newest first`} />}

      {viewingInvoice && payments.milestones.find((m) => m.id === viewingInvoice) && (
        <InvoicePanel
          milestone={{ ...payments.milestones.find((m) => m.id === viewingInvoice), project }}
          company={merged.company}
          onClose={() => setViewingInvoice(null)}
          onRecordPayment={
            canApprove
              ? () => {
                  setRecording({ ...payments.milestones.find((m) => m.id === viewingInvoice), project });
                  setViewingInvoice(null);
                }
              : undefined
          }
        />
      )}
      {recording && (
        <RecordPaymentDialog
          milestone={recording}
          onClose={() => setRecording(null)}
          onSave={async (receipt) => {
            const m = recording;
            sessionStore.recordPayment(m, receipt);
            setRecording(null);
            await onRecordPayment?.(m, receipt);
          }}
        />
      )}
      <AddExpenseDialog
        open={expenseDialog}
        onClose={() => setExpenseDialog(false)}
        onSave={saveExpense}
        projects={options}
        people={people}
        defaultProjectId={project.id}
        currentUserId={userId}
        autoApproved={canApprove}
        canManageCategories={canApprove}
      />
      {expenseView && (
        <ExpensePanel
          items={expenseRows}
          startId={expenseView.id}
          who={{ role, userId }}
          canApprove={canApprove}
          canManageCategories={canApprove}
          projects={options.map((o) => ({ id: o.id, label: `${o.customer} · ${o.projectNo}` }))}
          people={people}
          usersById={usersById}
          onClose={() => setExpenseView(null)}
          onApprove={(e) => act.approve([e])}
          onSave={act.save}
          onRemove={act.remove}
          onAttach={act.attach}
        />
      )}
    </div>
  );
}

/** Contract, received, invoiced and outstanding, next to the milestone list. */
function PaymentSummary({ view }) {
  const { project, payments } = view;
  const rows = [
    ['Contract value', project.contractValue, 'text-slate-900'],
    ['Received', payments.received, 'text-success-700'],
    ['Invoiced, not paid', payments.invoiced, 'text-brand-700'],
    ['Outstanding', payments.outstanding, 'text-slate-900'],
  ];
  return (
    <section className={cx(surface, 'p-5')}>
      <h3 className="text-[15px] font-semibold tracking-tight text-slate-900">Summary</h3>
      <dl className="mt-4 flex flex-col divide-y divide-slate-100 text-[13px]">
        {rows.map(([label, amount, tone]) => (
          <div key={label} className="flex items-center justify-between py-2.5">
            <dt className="text-slate-500">{label}</dt>
            <dd className={cx('font-semibold tabular-nums', tone)}>{formatINR(amount)}</dd>
          </div>
        ))}
      </dl>
      {payments.nextDue && (
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          Next: <span className="font-medium text-slate-900">{payments.nextDue.label}</span>
        </p>
      )}
    </section>
  );
}
