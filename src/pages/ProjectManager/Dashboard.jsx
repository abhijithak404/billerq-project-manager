/**
 * Project Manager › Dashboard (Tailwind CSS v3, default palette) — Phase 1 scope.
 *
 * Props
 *  role               'admin' | 'manager' | 'project_manager' | 'staff' | 'agent'
 *  industry           'solar' | 'ro' — chosen in the app's top bar (IndustrySwitcher); defaults to the company's first
 *  onIndustryCounts   ({ solar, ro }) => void      active project counts, for the top-bar menu
 *  currentUser        { id, name } (required for 'project_manager' scoping)
 *  fetchDashboard     (params) => Promise<API response>; defaults to the mock
 *  onNavigate         (path, query) => void; wire to your router (e.g. navigate(`${path}?${qs}`))
 *  onCreateProject    ({ industry }) => void       override the built-in New Project wizard (e.g. route to your own page)
 *  onProjectCreated   ({ project, milestones, tasks, activity }) => Promise|void   save a project made in the wizard
 *  onConvertQuotation ({ industry }) => void       pick an accepted quotation to convert
 *  onOpenMyTasks, onRequestAddon   () => void
 *  onConvertToProject (quotation) => void          default: new-project form prefilled from the quotation
 *  onRaiseInvoice     (milestone) => Promise|void
 *  onAddExpense       (expense) => Promise|void     save a new project expense
 *  onApproveExpense   (expense) => Promise|void     approve a pending expense (Admin / Manager)
 *  onEditExpense, onRemoveExpense, onAttachBill    expense panel changes (see ExpensesPage)
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ActivityTimeline from './components/ActivityTimeline';
import AddExpenseDialog from './components/AddExpenseDialog';
import AttentionStrip from './components/AttentionStrip';
import ExpensePanel from './components/ExpensePanel';
import DelayedProjectsTable from './components/DelayedProjectsTable';
import ExpensesOverview from './components/ExpensesOverview';
import HandoverPanel from './components/HandoverPanel';
import KsebPaperwork from './components/KsebPaperwork';
import MissingDocuments from './components/MissingDocuments';
import NewProjectWizard from './components/newProject/NewProjectWizard';
import PaymentsDueTable from './components/PaymentsDueTable';
import ProjectSwitcher from './components/ProjectSwitcher';
import ProjectView from './components/ProjectView';
import QuotationsToConvert from './components/QuotationsToConvert';
import StageChart from './components/StageChart';
import StageStatusDonut from './components/StageStatusDonut';
import SummaryCard, { ON_COLOR } from './components/SummaryCard';
import { barsFor } from './theme';
import UpcomingTasks from './components/UpcomingTasks';
import { MiniBars, Sparkline } from './components/charts';
import { Button, EmptyState, Icon, cx, focusRing, rise, selectArrow, surface } from './components/ui';
import { expenseActions } from './data/expenseActions';
import { active, expenseStore, useExpenseChanges, withChanges } from './data/expenseStore';
import { useExpenseCategories } from './data/expenseCategories';
import { fetchProjectDashboard } from './data/mockProjectDashboard';
import { INDUSTRIES } from './data/stages';
import { formatDate, today } from './utils/date';
import { formatINR, formatINRCompact, pluralize } from './utils/format';
import {
  APPROVE_ROLES,
  CONVERT_ROLES,
  DASHBOARD_ROLES,
  DATE_RANGES,
  buildDashboard,
  buildProjectView,
  industryCounts,
  projectOptions,
  resolveIndustry,
} from './utils/selectors';

// Industry is not a filter: it comes from the top bar, and the dashboard never mixes industries.
const DEFAULT_FILTERS = { managerId: 'all', area: 'all', dateRange: 'all', from: '', to: '' };
const INDUSTRY_ICON = { solar: 'sun', ro: 'drop' };
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const defaultNavigate = (path, query) => {
  // eslint-disable-next-line no-console
  console.info('[ProjectDashboard] navigate', path, query);
};

// Layout: 4 / 2 / 1 summary columns; table rows go side by side at xl, list rows at lg.
const page = 'flex min-w-0 flex-col gap-6 text-sm text-slate-900 antialiased';
const gridSummary = 'grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4';
// Lower widgets go into balanced columns; the last card in each column stretches so every column ends level.
const COLUMN_GRID = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3' };

/** 1, 2 or 3 columns for the lower widgets, following the xl / lg breakpoints. */
function useColumnCount() {
  const get = () => {
    if (typeof window === 'undefined' || !window.matchMedia) return 3;
    if (window.matchMedia('(min-width: 1280px)').matches) return 3;
    if (window.matchMedia('(min-width: 1024px)').matches) return 2;
    return 1;
  };
  const [n, setN] = useState(get);
  useEffect(() => {
    const onResize = () => setN(get());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return n;
}

/** Greedy split: tallest widgets first, each into the currently shortest column. Keeps original order inside a column. */
function balance(items, cols) {
  const buckets = Array.from({ length: cols }, () => ({ h: 0, items: [] }));
  [...items]
    .map((it, i) => ({ ...it, i }))
    .sort((a, b) => b.h - a.h)
    .forEach((it) => {
      const target = buckets.reduce((min, b) => (b.h < min.h ? b : min), buckets[0]);
      target.items.push(it);
      target.h += it.h + 20;
    });
  return buckets.map((b) => b.items.sort((x, y) => x.i - y.i));
}
const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const gridTwoThirds = 'grid grid-cols-1 gap-5 xl:grid-cols-3 [&>*]:min-w-0';
const gridHalves = 'grid grid-cols-1 gap-5 xl:grid-cols-2 [&>*]:min-w-0';
const pageCard = surface;
const projectPath = (p) => `/project-manager/projects/${p.id ?? p}`;

export default function ProjectDashboard({
  role = 'admin',
  industry: industryProp,
  onIndustryCounts,
  currentUser,
  fetchDashboard = fetchProjectDashboard,
  onNavigate = defaultNavigate,
  onCreateProject,
  onProjectCreated,
  onConvertQuotation,
  onConvertToProject,
  onOpenMyTasks,
  onRequestAddon,
  onRaiseInvoice,
  onAddExpense,
  onApproveExpense,
  onEditExpense,
  onRemoveExpense,
  onAttachBill,
}) {
  const canView = DASHBOARD_ROLES.includes(role);
  const isPM = role === 'project_manager';
  const canConvert = CONVERT_ROLES.includes(role);
  const canApprove = APPROVE_ROLES.includes(role);

  const [{ loading, error, data }, setResult] = useState({ loading: true, error: null, data: null });
  const [reloadKey, setReloadKey] = useState(0);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [invoiced, setInvoiced] = useState({}); // milestoneId -> true (optimistic)
  const [pending, setPending] = useState(() => new Set());
  const [taskTab, setTaskTab] = useState('upcoming');
  const [projectId, setProjectId] = useState(null); // null = all projects (overview)
  const [projectTaskTab, setProjectTaskTab] = useState('upcoming');
  const [expensePeriod, setExpensePeriod] = useState('this_month');
  const expenseChanges = useExpenseChanges(); // optimistic adds / approvals, shared with the Expenses page
  const expenseCategories = useExpenseCategories(); // breakdowns follow renamed / recoloured categories
  const [expenseDialog, setExpenseDialog] = useState(null); // null | { projectId }
  const [expenseView, setExpenseView] = useState(null); // null | { rows, id }: expense panel over a list
  const [wizard, setWizard] = useState(null); // null | { quotation }
  const [created, setCreated] = useState({ projects: [], milestones: [], tasks: [], activity: [], quotationIds: [] });
  const columnCount = useColumnCount();
  const [highlight, setHighlight] = useState(null);
  const highlightTimer = useRef();

  useEffect(() => {
    if (!canView) return undefined;
    let alive = true;
    setResult((r) => ({ ...r, loading: true, error: null }));
    fetchDashboard({ role, userId: currentUser?.id })
      .then((res) => alive && setResult({ loading: false, error: null, data: res.data }))
      .catch((err) => alive && setResult({ loading: false, error: err, data: null }));
    return () => {
      alive = false;
    };
  }, [fetchDashboard, role, currentUser?.id, canView, reloadKey]);

  // A Project Manager's manager filter is locked to themselves.
  useEffect(() => {
    setFilters((f) => ({ ...f, managerId: 'all' }));
    setProjectId(null);
  }, [role, currentUser?.id]);

  useEffect(() => () => clearTimeout(highlightTimer.current), []);

  // API data plus this session's optimistic changes (invoices raised, expenses added / approved).
  const merged = useMemo(() => {
    if (!data) return null;
    return {
      ...data,
      milestones: data.milestones.map((m) => (invoiced[m.id] ? { ...m, invoiceStatus: 'invoiced' } : m)),
      expenses: active(withChanges(data.expenses, expenseChanges)), // cancelled expenses don't count
      // Projects created in the wizard this session.
      projects: [...created.projects, ...data.projects],
      milestones: [...created.milestones, ...data.milestones].map((m) => (invoiced[m.id] ? { ...m, invoiceStatus: 'invoiced' } : m)),
      tasks: [...created.tasks, ...data.tasks],
      activity: [...created.activity, ...data.activity],
      quotations: (data.quotations ?? []).filter((q) => !created.quotationIds.includes(q.id)),
      customers: [
        ...created.projects.filter((p) => !(data.customers ?? []).some((c) => c.id === p.customer.id)).map((p) => ({ ...p.customer, area: p.area })),
        ...(data.customers ?? []),
      ],
    };
  }, [data, invoiced, expenseChanges, created]);

  const view = useMemo(() => {
    if (!merged) return null;
    return buildDashboard(merged, { ...filters, industry: industryProp, expensePeriod }, { role, userId: currentUser?.id });
  }, [merged, filters, industryProp, expensePeriod, role, currentUser?.id, expenseCategories]); // eslint-disable-line react-hooks/exhaustive-deps

  const managers = useMemo(() => (data?.users ?? []).filter((u) => u.role === 'project_manager'), [data]);
  const industry = data ? resolveIndustry(data, industryProp) : industryProp;
  const industryLabel = industry ? INDUSTRIES[industry].label : '';
  const counts = useMemo(() => (merged ? industryCounts(merged, { role, userId: currentUser?.id }) : null), [merged, role, currentUser?.id]);
  useEffect(() => {
    if (counts) onIndustryCounts?.(counts);
  }, [counts, onIndustryCounts]);
  // Changing industry in the top bar goes back to that industry's overview.
  useEffect(() => {
    setProjectId(null);
  }, [industry]);

  // Project switcher: every project in this industry the user can see, and the selected one's view.
  const options = useMemo(
    () => (merged && industry ? projectOptions(merged, industry, { role, userId: currentUser?.id }) : []),
    [merged, industry, role, currentUser?.id],
  );
  const projectView = useMemo(() => {
    if (!merged || !projectId) return null;
    return buildProjectView(merged, projectId, { role, userId: currentUser?.id });
  }, [merged, projectId, role, currentUser?.id, expenseCategories]); // eslint-disable-line react-hooks/exhaustive-deps
  const expensePeople = useMemo(() => (data?.users ?? []).filter((u) => u.role !== 'agent'), [data]);
  const showProject = Boolean(projectId && (loading || projectView));
  // Open the project's task list on Overdue when that's all it has.
  const viewedId = projectView?.project.id;
  useEffect(() => {
    if (!projectView) return;
    const open = projectView.tasks.filter((tk) => !tk.daysLate).length;
    setProjectTaskTab(!open && projectView.overdueTasks ? 'overdue' : 'upcoming');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewedId]);
  const selectProject = (id) => {
    setProjectId(id);
    setProjectTaskTab('upcoming');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setFilter = (key) => (e) => {
    const value = e?.target ? e.target.value : e;
    setFilters((f) => ({ ...f, [key]: value }));
  };

  const go = useCallback(
    (path, extra = {}) => {
      const query = { industry };
      if (filters.managerId !== 'all') query.manager = filters.managerId;
      if (filters.area !== 'all') query.area = filters.area;
      onNavigate(path, { ...query, ...extra });
    },
    [filters, industry, onNavigate],
  );

  /** Scroll to a widget and flash a ring around it (used by the attention strip). */
  const jumpTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlight(id);
    clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setHighlight(null), 1800);
  };

  const raiseInvoice = async (milestone) => {
    setPending((s) => new Set(s).add(milestone.id));
    try {
      await onRaiseInvoice?.(milestone);
      setInvoiced((m) => ({ ...m, [milestone.id]: true }));
    } finally {
      setPending((s) => {
        const next = new Set(s);
        next.delete(milestone.id);
        return next;
      });
    }
  };

  const saveExpense = async (draft) => {
    const expense = {
      ...draft,
      id: `new-${Date.now()}`,
      createdAt: Date.now(),
      loggedBy: currentUser?.id,
      status: canApprove ? 'approved' : 'pending',
      history: canApprove ? [{ action: 'approved', by: currentUser?.id, at: new Date().toISOString() }] : [],
    };
    expenseStore.add(expense);
    setExpenseDialog(null);
    await onAddExpense?.(expense);
  };
  const expenseAct = expenseActions(currentUser?.id, { onApproveExpense, onEditExpense, onRemoveExpense, onAttachBill });
  const approveExpense = (expense) => expenseAct.approve([expense]);

  // Two ways to start a project in the current industry.
  const createProject = () => (onCreateProject ? onCreateProject({ industry }) : setWizard({}));
  const convertQuotation = () =>
    onConvertQuotation ? onConvertQuotation({ industry }) : onNavigate('/quotations', { industry, status: 'accepted', converted: 0 });
  const convertToProject = onConvertToProject ?? ((q) => setWizard({ quotation: q }));
  const saveNewProject = async (records) => {
    setCreated((c) => ({
      projects: [records.project, ...c.projects],
      milestones: [...records.milestones, ...c.milestones],
      tasks: [...records.tasks, ...c.tasks],
      activity: [...records.activity, ...c.activity],
      quotationIds: wizard?.quotation ? [...c.quotationIds, wizard.quotation.id] : c.quotationIds,
    }));
    setWizard(null);
    await onProjectCreated?.(records);
    selectProject(records.project.id);
  };
  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  // ---------------------------------------------------------------- access by role
  if (!canView) {
    return (
      <div className={page}>
        <div className={pageCard}>
          <EmptyState size="page" icon="lock" title="The Project Dashboard is for managers" message="Your assigned project work is in My Tasks.">
            <Button variant="primary" onClick={() => (onOpenMyTasks ? onOpenMyTasks() : onNavigate('/my-tasks', {}))}>
              Go to My Tasks
            </Button>
          </EmptyState>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------- add-on switched off
  if (data && data.company?.addons?.projectManagement === false) {
    return (
      <div className={page}>
        <AddonLocked
          isAdmin={role === 'admin'}
          onRequest={onRequestAddon ?? (() => onNavigate('/settings/subscription', { addon: 'project-management' }))}
        />
      </div>
    );
  }

  const header = (
    <PageHeader
      filters={filters}
      setFilter={setFilter}
      managers={managers}
      areas={data?.areas ?? []}
      industry={industry}
      projectMode={showProject}
      onBack={() => selectProject(null)}
      switcher={
        <ProjectSwitcher
          className="w-full sm:w-80"
          options={options}
          value={projectId}
          onChange={selectProject}
          disabled={loading || !options.length}
        />
      }
      companyName={data?.company?.name}
      isPM={isPM}
      currentUser={currentUser}
      disabled={loading || !view?.hasAnyProjects}
      onReset={resetFilters}
      newProject={
        <Button variant="primary" onClick={() => createProject()} className="w-full sm:w-auto">
          <Icon name="plus" size={15} /> New Project
        </Button>
      }
    />
  );

  // ---------------------------------------------------------------- error
  if (error) {
    return (
      <div className={page}>
        {header}
        <div className={pageCard}>
          <EmptyState size="page" icon="alert" title="Couldn't load the dashboard" message={error.message || 'Please try again.'}>
            <Button onClick={() => setReloadKey((k) => k + 1)}>
              <Icon name="refresh" size={14} /> Retry
            </Button>
          </EmptyState>
        </div>
      </div>
    );
  }

  const wizardEl = (
    <NewProjectWizard
      open={Boolean(wizard)}
      onClose={() => setWizard(null)}
      onCreate={saveNewProject}
      data={merged}
      industry={industry}
      role={role}
      currentUser={currentUser}
      quotation={wizard?.quotation}
      canConvert={canConvert}
      onManageTemplates={() => onNavigate('/project-manager/settings/templates', { industry })}
    />
  );

  // ---------------------------------------------------------------- no projects at all
  if (!loading && view && !view.hasAnyProjects) {
    return (
      <div className={page}>
        {header}
        <div className={pageCard}>
          <EmptyState
            size="page"
            icon="folder"
            icon={INDUSTRY_ICON[industry] ?? 'folder'}
            title={isPM ? `No ${industryLabel} projects assigned to you yet` : `No ${industryLabel} projects yet`}
            message={
              isPM
                ? 'Projects you manage will show up here with their stages, payments and tasks.'
                : industry === 'solar'
                  ? 'Track every rooftop installation from site survey and Electricity Board paperwork to net meter and handover. Start a blank project, or convert an accepted quotation.'
                  : 'Track every RO plant from water test and capacity design to commissioning and handover. Start a blank project, or convert an accepted quotation.'
            }
          >
            <Button variant="primary" onClick={createProject}>
              <Icon name="plus" size={14} /> New {industryLabel} project
            </Button>
            {canConvert && (
              <Button onClick={convertQuotation}>
                <Icon name="convert" size={14} /> Convert a quotation
              </Button>
            )}
          </EmptyState>
        </div>
        {wizardEl}
      </div>
    );
  }

  const s = view?.summary;
  const a = view?.attention;
  const showKseb = industry === 'solar';
  const wrap = (id, node, i) => (
    <div
      key={id}
      id={id}
      className={cx(
        'flex scroll-mt-20 flex-col rounded-2xl transition-shadow duration-300 [&>*]:flex-1',
        i != null && rise(i).className,
        highlight === id && 'ring-2 ring-brand-500 ring-offset-4 ring-offset-slate-50',
      )}
      style={i != null ? rise(i).style : undefined}
    >
      {node}
    </div>
  );

  const attentionItems = [
    { key: 'quotations', label: 'Quotations to convert', hint: 'Accepted quotations without a project', count: a?.quotations, icon: 'convert', tone: 'info', onClick: () => jumpTo('pm-quotations') },
    { key: 'forms', label: 'Electricity Board forms to generate', hint: 'Annexure forms due at the current stage', count: a?.formsToGenerate, icon: 'doc', tone: 'warning', onClick: () => jumpTo('pm-kseb') },
    { key: 'docs', label: 'Missing documents', hint: 'Closed stages without their required files', count: a?.missingDocs, icon: 'file', tone: 'danger', onClick: () => jumpTo('pm-docs') },
    { key: 'handover', label: 'Ready for handover', hint: 'Projects at their final stage', count: a?.readyForHandover, icon: 'shield', tone: 'info', onClick: () => jumpTo('pm-handover') },
    { key: 'tasks', label: 'Overdue tasks', hint: 'Open tasks past their due date', count: a?.overdueTasks, icon: 'clock', tone: 'danger', onClick: () => { setTaskTab('overdue'); jumpTo('pm-tasks'); } },
    { key: 'expenses', label: 'Expenses to approve', hint: 'Expenses logged by staff waiting for approval', count: a?.expensesToApprove, icon: 'receipt', tone: 'warning', onClick: () => go('/project-manager/expenses', { tab: 'pending', period: 'all' }) },
    { key: 'invoices', label: 'Invoices to raise', hint: 'Milestones due this week without an invoice', count: a?.invoicesToRaise, icon: 'rupee', tone: 'warning', onClick: () => jumpTo('pm-payments') },
  ];

  // Lower widgets. Which ones appear depends on role and industry; `h` is a rough height used to balance columns.
  const n = (rows, cap) => Math.min(rows?.length ?? 0, cap);
  const TASK_LIMIT = 5;
  const ACTIVITY_LIMIT = 8;
  const lowerWidgets = [
    ['pm-tasks', 190 + 92 * Math.max(1, n(taskTab === 'overdue' ? view?.overdueTasks : view?.upcomingTasks, TASK_LIMIT)), (
      <UpcomingTasks
        loading={loading}
        upcoming={view?.upcomingTasks}
        overdue={view?.overdueTasks}
        tab={taskTab}
        onTabChange={setTaskTab}
        onViewAll={(tab) => go('/project-manager/tasks', { due: tab === 'overdue' ? 'overdue' : 'next_7_days' })}
        onTaskClick={(t) => onNavigate(projectPath(t.projectId), { tab: 'tasks', task: t.id })}
        limit={TASK_LIMIT}
      />
    )],
    ['pm-handover', 150 + 78 * n(view?.handover.ready, 9) + 76 * n(view?.handover.recent, 3), (
      <HandoverPanel
        loading={loading}
        ready={view?.handover.ready}
        recent={view?.handover.recent}
        onStart={(p) => onNavigate(projectPath(p), { tab: 'handover' })}
        onOpen={(p) => selectProject(p.id)}
      />
    )],
    showKseb && ['pm-kseb', 250 + 56 * Math.max(1, n(view?.kseb?.actions, 4)), (
      <KsebPaperwork
        loading={loading}
        summary={view?.kseb?.summary}
        actions={view?.kseb?.actions}
        onGenerate={(f) => onNavigate(projectPath(f.projectId), { tab: 'forms', form: f.type })}
        onOpen={(f) => onNavigate(projectPath(f.projectId), { tab: 'forms', form: f.type })}
      />
    )],
    canConvert && ['pm-quotations', 110 + 68 * Math.max(2, n(view?.quotations, 5)), (
      <QuotationsToConvert loading={loading} rows={view?.quotations ?? []} onConvert={convertToProject} onViewAll={convertQuotation} />
    )],
    ['pm-docs', 110 + 74 * Math.max(2, n(view?.missingDocs, 5)), (
      <MissingDocuments
        loading={loading}
        rows={view?.missingDocs}
        onUpload={(d) => onNavigate(projectPath(d.project), { tab: 'documents', stage: d.stageKey })}
        onViewAll={() => go('/project-manager/projects', { missingDocuments: 1 })}
      />
    )],
    ['pm-activity', 110 + 76 * Math.max(2, n(view?.activity, ACTIVITY_LIMIT)), (
      <ActivityTimeline loading={loading} items={view?.activity?.slice(0, ACTIVITY_LIMIT)} subtitle="Latest changes across projects" />
    )],
  ]
    .filter(Boolean)
    .map(([id, h, node]) => ({ id, h, node }));
  const lowerColumns = balance(lowerWidgets, Math.min(columnCount, lowerWidgets.length));

  // The panel reads each row fresh (edits, approvals and cancellations show at once), in the
  // order the list had when it was opened.
  const usersById = Object.fromEntries((data?.users ?? []).map((u) => [u.id, u]));
  const openExpense = (rows, e) => setExpenseView({ rows, id: e.id });
  const expenseRows = expenseView
    ? (() => {
        const all = withChanges(data?.expenses, expenseChanges);
        const projectsById = Object.fromEntries((merged?.projects ?? []).map((p) => [p.id, p]));
        return expenseView.rows
          .map((r) => all.find((x) => x.id === r.id))
          .filter(Boolean)
          .map((e) => ({ ...e, project: projectsById[e.projectId], payer: usersById[e.paidBy] }));
      })()
    : [];
  const expensePanelEl = expenseView && (
    <ExpensePanel
      items={expenseRows}
      startId={expenseView.id}
      who={{ role, userId: currentUser?.id }}
      canApprove={canApprove}
      canManageCategories={canApprove}
      projects={options.map((o) => ({ id: o.id, label: `${o.customer} · ${o.projectNo}` }))}
      people={expensePeople}
      usersById={usersById}
      onClose={() => setExpenseView(null)}
      onApprove={approveExpense}
      onSave={expenseAct.save}
      onRemove={expenseAct.remove}
      onAttach={expenseAct.attach}
    />
  );

  const expenseDialogEl = (
    <AddExpenseDialog
      open={Boolean(expenseDialog)}
      onClose={() => setExpenseDialog(null)}
      onSave={saveExpense}
      projects={options}
      people={expensePeople}
      defaultProjectId={expenseDialog?.projectId}
      currentUserId={currentUser?.id}
      autoApproved={canApprove}
      canManageCategories={canApprove}
    />
  );

  // ---------------------------------------------------------------- one project
  if (showProject) {
    const p = projectView?.project;
    return (
      <div className={page}>
        {header}
        <ProjectView
          view={projectView}
          loading={loading}
          pendingIds={pending}
          taskTab={projectTaskTab}
          onTaskTabChange={setProjectTaskTab}
          onOpen={(tab) => onNavigate(projectPath(p), tab ? { tab } : {})}
          onRaiseInvoice={raiseInvoice}
          onUpload={(st) => onNavigate(projectPath(p), { tab: 'documents', stage: st.key })}
          onGenerateForm={(type) => onNavigate(projectPath(p), { tab: 'forms', form: type })}
          onTaskClick={(tk) => onNavigate(projectPath(p), { tab: 'tasks', task: tk.id })}
          canApprove={canApprove}
          onApproveExpense={approveExpense}
          onAddExpense={() => setExpenseDialog({ projectId: p?.id })}
          onOpenExpense={openExpense}
        />
        {expenseDialogEl}
        {expensePanelEl}
        {wizardEl}
      </div>
    );
  }

  const tr = view?.trends;
  return (
    <div className={page} key={loading ? 'loading' : 'ready'}>
      {header}

      {!loading && view && view.filteredCount === 0 && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-warning-50 px-4 py-3 text-[13px] text-warning-900 ring-1 ring-inset ring-warning-200/70">
          No projects match these filters.{' '}
          <button type="button" className={cx('font-medium text-brand-700 hover:underline', focusRing)} onClick={resetFilters}>
            Clear filters
          </button>
        </div>
      )}

      {/* KPIs with mini charts */}
      <div className={gridSummary}>
        <SummaryCard
          index={0}
          loading={loading}
          title="Active Projects"
          tone="brand"
          icon="folder"
          value={s?.active.count}
          delta={tr && (tr.activeDelta ? { text: `${tr.activeDelta > 0 ? '+' : ''}${tr.activeDelta} in 4 wks`, tone: tr.activeDelta > 0 ? 'up' : 'down' } : { text: 'steady' })}
          caption={
            s?.active.startedThisMonth
              ? `${s.active.startedThisMonth} started this month · ${s.active.fromQuotation} from quotations`
              : 'None started this month'
          }
          meta={s && { text: `${formatINRCompact(s.active.value)} in contract value` }}
          chart={tr && <Sparkline values={tr.activeSeries} height={48} {...ON_COLOR.spark} />}
          onClick={() => go('/project-manager/projects', { status: 'active' })}
        />
        <SummaryCard
          index={1}
          loading={loading}
          title="Delayed Projects"
          icon="alert"
          tone={s?.delayed.count ? 'danger' : 'success'}
          value={s?.delayed.count}
          delta={s && (s.delayed.count ? { text: `${pluralize(s.delayed.stagesOverdue, 'stage')} late`, tone: 'down' } : { text: 'on schedule', tone: 'up' })}
          caption={s?.delayed.longest ? `Longest delay ${pluralize(s.delayed.longest, 'day')}` : 'Every stage on schedule'}
          meta={{ text: 'Days overdue, worst first' }}
          chart={tr && tr.delayedDays.length > 0 && <MiniBars values={tr.delayedDays} highlight={0} height={48} {...ON_COLOR.bars} {...barsFor('danger')} />}
          onClick={() => go('/project-manager/projects', { status: 'delayed' })}
        />
        <SummaryCard
          index={2}
          loading={loading}
          title="Payments Due This Week"
          tone="brand"
          icon="rupee"
          value={s?.payments.total}
          format={(n) => (n >= 1e7 ? formatINRCompact(n) : formatINR(n))}
          delta={s && (s.payments.overdueCount ? { text: `${formatINRCompact(s.payments.overdueAmount)} overdue`, tone: 'down' } : { text: 'none overdue', tone: 'up' })}
          caption={`${pluralize(s?.payments.count ?? 0, 'milestone')} this week`}
          chart={tr && <MiniBars values={tr.paymentsByDay} highlight={tr.todayIndex} labels={WEEKDAY_LETTERS} height={36} {...ON_COLOR.bars} />}
          onClick={() => go('/project-manager/payments', { due: 'this_week' })}
        />
        <SummaryCard
          index={3}
          loading={loading}
          title="Completed This Month"
          icon="check"
          tone="success"
          value={s?.completedThisMonth.count}
          delta={s?.completedThisMonth.avgDays ? { text: `avg ${s.completedThisMonth.avgDays}d`, tone: 'neutral' } : undefined}
          caption="projects handed over"
          meta={{ text: 'Stages closed per week' }}
          chart={tr && <MiniBars values={tr.closedPerWeek} highlight={tr.closedPerWeek.length - 1} height={48} {...ON_COLOR.bars} {...barsFor('success')} />}
          onClick={() => go('/project-manager/projects', { status: 'completed', handedOver: 'this_month' })}
        />
      </div>

      {/* What needs doing */}
      <div {...rise(4)}>
        <AttentionStrip loading={loading} items={attentionItems} />
      </div>

      {/* Stages: chart + health, same height */}
      <div className={gridTwoThirds}>
        <div className={cx('flex xl:col-span-2 [&>*]:flex-1', rise(5).className)} style={rise(5).style}>
          <StageChart loading={loading} groups={view?.stageGroups} onBarClick={({ stage }) => go('/project-manager/board', { stage })} />
        </div>
        <StageStatusDonut
          {...rise(6)}
          loading={loading}
          counts={view?.stageStatus}
          projectCount={view?.activeCount ?? 0}
          delayedCount={s?.delayed.count ?? 0}
          groups={view?.stageGroups}
        />
      </div>

      {/* Delays & payments: both top 5, same height */}
      <div className={gridHalves}>
        <div className={cx('flex [&>*]:flex-1', rise(7).className)} style={rise(7).style}>
          <DelayedProjectsTable
            loading={loading}
            rows={view?.delayedRows}
            onViewAll={() => go('/project-manager/projects', { status: 'delayed' })}
            onRowClick={(p) => selectProject(p.id)}
          />
        </div>
        {wrap('pm-payments', (
          <PaymentsDueTable
            loading={loading}
            rows={view?.payments}
            pendingIds={pending}
            onRaiseInvoice={raiseInvoice}
            onViewAll={() => go('/project-manager/payments', { due: 'this_week' })}
          />
        ), 8)}
      </div>

      {/* Expenses */}
      {wrap('pm-expenses', (
        <ExpensesOverview
          loading={loading}
          data={view?.expenses}
          period={expensePeriod}
          onPeriodChange={setExpensePeriod}
          canApprove={canApprove}
          onApprove={approveExpense}
          onAdd={() => setExpenseDialog({})}
          onViewAll={(tab) => go('/project-manager/expenses', { period: expensePeriod, ...(tab && { tab }) })}
          onOpenExpense={openExpense}
          onOpenProject={(proj) => selectProject(proj.id)}
        />
      ), 9)}

      {/* Operations: balanced columns that end level */}
      <div className={cx('grid gap-5', COLUMN_GRID[lowerColumns.length])}>
        {lowerColumns.map((col, c) => (
          <div key={c} className="flex min-w-0 flex-col gap-5 [&>*:last-child]:flex-1">
            {col.map((w) => wrap(w.id, w.node, 10 + w.i))}
          </div>
        ))}
      </div>

      {expensePanelEl}
      {expenseDialogEl}
      {wizardEl}
    </div>
  );
}

const control =
  'h-9 rounded-lg border-0 bg-white px-3 text-[13px] text-slate-700 shadow-sm ring-1 ring-inset ring-slate-200 transition-shadow hover:ring-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-slate-50 disabled:text-slate-400 disabled:shadow-none';
const selectCls = cx(control, selectArrow, 'w-full sm:w-auto sm:min-w-[140px]');

function PageHeader({ filters, setFilter, managers, areas, industry, companyName, isPM, currentUser, disabled, onReset, newProject, switcher, projectMode, onBack }) {
  const dirty = filters.managerId !== 'all' || filters.area !== 'all' || filters.dateRange !== 'all';
  const now = today();

  return (
    <header className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <nav className="flex items-center gap-1 text-xs font-medium text-slate-400" aria-label="Breadcrumb">
            <span>Project Manager</span>
            <Icon name="chevron" size={12} />
            <span aria-current="page" className="text-slate-600">Dashboard</span>
          </nav>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">
            Project Dashboard
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-500">
            {industry && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700">
                <Icon name={INDUSTRY_ICON[industry]} size={12} /> {INDUSTRIES[industry].label}
              </span>
            )}
            <span>
              {WEEKDAYS[now.getDay()]}, {formatDate(now)}
              {companyName && <span className="hidden sm:inline"> · {companyName}</span>}
            </span>
          </p>
        </div>
        {newProject}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
          {switcher}
          {projectMode ? (
            <button
              type="button"
              onClick={onBack}
              className={cx('inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800', focusRing)}
            >
              <Icon name="grid" size={14} /> Back to all projects
            </button>
          ) : (
          <>
          <span aria-hidden="true" className="hidden h-6 w-px bg-slate-200 sm:block" />
          <label className="w-full sm:w-auto">
            <span className="sr-only">Project Manager</span>
            {isPM ? (
              <select disabled value="me" className={selectCls}>
                <option value="me">PM: {currentUser?.name ?? 'Me'}</option>
              </select>
            ) : (
              <select value={filters.managerId} onChange={setFilter('managerId')} disabled={disabled} className={selectCls}>
                <option value="all">All managers</option>
                {managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            )}
          </label>

          <label className="w-full sm:w-auto">
            <span className="sr-only">Area</span>
            <select value={filters.area} onChange={setFilter('area')} disabled={disabled} className={selectCls}>
              <option value="all">All areas</option>
              {areas.map((ar) => <option key={ar} value={ar}>{ar}</option>)}
            </select>
          </label>

          <label className="w-full sm:w-auto" title="Filters by project start date">
            <span className="sr-only">Date range</span>
            <select value={filters.dateRange} onChange={setFilter('dateRange')} disabled={disabled} className={selectCls}>
              {DATE_RANGES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
          </label>

          {filters.dateRange === 'custom' && (
            <div className="flex w-full items-center gap-1.5 text-slate-500 sm:w-auto">
              <input type="date" aria-label="From" value={filters.from} max={filters.to || undefined} onChange={setFilter('from')} className={cx(control, 'min-w-0 flex-1')} />
              <span>–</span>
              <input type="date" aria-label="To" value={filters.to} min={filters.from || undefined} onChange={setFilter('to')} className={cx(control, 'min-w-0 flex-1')} />
            </div>
          )}

          {dirty && (
            <button
              type="button"
              onClick={onReset}
              className={cx('inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800', focusRing)}
            >
              Clear filters
            </button>
          )}
          </>
          )}
      </div>
    </header>
  );
}

const ADDON_FEATURES = [
  ['convert', 'Convert accepted quotations into projects'],
  ['list', 'Solar rooftop and RO plant stage templates you can edit'],
  ['check', 'Tasks, checklists and staff assignment for every stage'],
  ['doc', 'Electricity Board Annexure-1, 2 and 3 filled in from the project'],
  ['rupee', 'Payment milestones that raise invoices at the right stage'],
  ['shield', 'Handover that creates the service account, warranty and AMC'],
];

function AddonLocked({ isAdmin, onRequest }) {
  return (
    <div className={cx(pageCard, 'px-4 py-10 sm:px-10')}>
      <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
        <span className="mb-3 grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-600">
          <Icon name="lock" size={24} />
        </span>
        <span className="mb-2 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">Paid add-on</span>
        <h2 className="text-xl font-semibold text-slate-900">Project Management</h2>
        <p className="mt-1.5 max-w-lg text-[13px] text-slate-500">
          {isAdmin
            ? 'Run every solar and RO plant installation from the accepted quotation to handover and AMC, in one place.'
            : 'Project Management is not switched on for your company. Ask your admin to activate the add-on.'}
        </p>
        {isAdmin && (
          <>
            <ul className="mt-6 grid w-full gap-2.5 text-left sm:grid-cols-2">
              {ADDON_FEATURES.map(([icon, text]) => (
                <li key={text} className="flex items-start gap-2.5 rounded-md border border-slate-200 px-3 py-2.5 text-[13px] text-slate-700">
                  <Icon name={icon === 'list' ? 'folder' : icon} size={15} className="mt-0.5 text-brand-600" />
                  {text}
                </li>
              ))}
            </ul>
            <div className="mt-6">
              <Button variant="primary" onClick={onRequest}>Request activation</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
