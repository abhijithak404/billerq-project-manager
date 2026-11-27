/**
 * Project Manager › Projects: every project in the selected industry, with status tabs,
 * filters and sorting. A row opens the project page (/project-manager/projects/:id).
 *
 * Props
 *  role           'admin' | 'manager' see all; 'project_manager' sees their own; others blocked
 *  industry       'solar' | 'ro'
 *  currentUser    { id, name }
 *  initialQuery   filters from a link, e.g. { status: 'delayed' } or { missingDocuments: 1 }
 *  fetchDashboard (params) => Promise<API response>; same data as the dashboard
 *  onNavigate     (path, query) => void
 *  onProjectCreated (records) => Promise|void   save a project made in the New Project wizard
 */
import { useEffect, useMemo, useState } from 'react';
import NewProjectWizard from './components/newProject/NewProjectWizard';
import { Badge, Button, EmptyState, Icon, Segmented, Skeleton, cx, focusRing, rise, selectArrow, surface, table as t } from './components/ui';
import { active, useExpenseChanges, withChanges } from './data/expenseStore';
import { fetchProjectDashboard } from './data/mockProjectDashboard';
import { sessionStore, useSession, withSession } from './data/sessionStore';
import { INDUSTRIES, STAGES } from './data/stages';
import { formatDate, parseDate, startOfMonth, today } from './utils/date';
import { formatINR, formatINRCompact, initials } from './utils/format';
import { CONVERT_ROLES, DASHBOARD_ROLES, projectRows, resolveIndustry } from './utils/selectors';

const PAGE_SIZE = 15;
const SORTS = [
  { value: 'attention', label: 'Most delayed first' },
  { value: 'newest', label: 'Newest first' },
  { value: 'handover', label: 'Handover soonest' },
  { value: 'value', label: 'Highest value' },
  { value: 'progress', label: 'Least progress' },
];
const control = cx(
  'h-9 w-full rounded-lg border-0 bg-white pl-3 text-[13px] text-slate-700 shadow-sm ring-1 ring-inset ring-slate-200 transition-shadow hover:ring-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500',
  selectArrow,
);
const DEFAULT_FILTERS = { stage: 'all', managerId: 'all', area: 'all' };
const projectPath = (id) => `/project-manager/projects/${id}`;

export default function ProjectsPage({ role = 'admin', industry: industryProp, currentUser, initialQuery = {}, fetchDashboard = fetchProjectDashboard, onNavigate = () => {}, onProjectCreated }) {
  const canView = DASHBOARD_ROLES.includes(role);
  const isPM = role === 'project_manager';
  const userId = currentUser?.id;

  const [{ loading, error, data }, setResult] = useState({ loading: true, error: null, data: null });
  const [reload, setReload] = useState(0);
  const [tab, setTab] = useState(initialQuery.status ?? 'all');
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS, ...(initialQuery.stage && { stage: initialQuery.stage }), ...(initialQuery.manager && { managerId: initialQuery.manager }), ...(initialQuery.area && { area: initialQuery.area }) });
  // Narrower filters that only arrive from dashboard links; shown as removable chips.
  const [flags, setFlags] = useState({ missingDocuments: Boolean(Number(initialQuery.missingDocuments)), handedOverThisMonth: initialQuery.handedOver === 'this_month' });
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('attention');
  const [pageNo, setPageNo] = useState(1);
  const [wizard, setWizard] = useState(false);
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
  const industry = merged ? resolveIndustry(merged, industryProp) : industryProp;
  const all = useMemo(() => (merged && industry ? projectRows(merged, industry, { role, userId }) : []), [merged, industry, role, userId]);
  const managers = useMemo(() => [...new Map(all.filter((r) => r.manager).map((r) => [r.manager.id, r.manager])).values()].sort((a, b) => a.name.localeCompare(b.name)), [all]);
  const areas = useMemo(() => [...new Set(all.map((r) => r.project.area))].sort(), [all]);

  const now = today();
  const monthStart = startOfMonth(now);
  const matches = (r) =>
    (filters.stage === 'all' || (r.status !== 'completed' && r.project.currentStage === filters.stage)) &&
    (filters.managerId === 'all' || r.project.managerId === filters.managerId) &&
    (filters.area === 'all' || r.project.area === filters.area) &&
    (!flags.missingDocuments || r.missingDocs > 0) &&
    (!flags.handedOverThisMonth || (r.project.handedOverOn && parseDate(r.project.handedOverOn) >= monthStart)) &&
    (!query.trim() ||
      [r.project.customer.name, r.project.projectNo, r.project.title, r.project.area, r.project.customer.phone]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(query.trim().toLowerCase())));
  const filtered = all.filter(matches);
  const TABS = {
    all: () => true,
    active: (r) => r.status !== 'completed',
    delayed: (r) => r.status === 'delayed',
    completed: (r) => r.status === 'completed',
  };
  const rows = useMemo(() => {
    const list = filtered.filter(TABS[tab] ?? TABS.all);
    const by = {
      attention: (a, b) => (b.status === 'delayed') - (a.status === 'delayed') || b.daysOverdue - a.daysOverdue || (a.status === 'completed') - (b.status === 'completed') || a.project.projectNo.localeCompare(b.project.projectNo),
      newest: (a, b) => parseDate(b.project.startedOn) - parseDate(a.project.startedOn),
      handover: (a, b) => (a.status === 'completed') - (b.status === 'completed') || parseDate(a.handoverDue) - parseDate(b.handoverDue),
      value: (a, b) => b.project.contractValue - a.project.contractValue,
      progress: (a, b) => a.progress.pct - b.progress.pct,
    }[sort];
    return [...list].sort(by);
  }, [filtered, tab, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setPageNo(1), [tab, filters, flags, query, sort, industry]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(pageNo, pages);
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const dirty = query || Object.keys(DEFAULT_FILTERS).some((k) => filters[k] !== DEFAULT_FILTERS[k]) || flags.missingDocuments || flags.handedOverThisMonth;
  const clearAll = () => {
    setFilters(DEFAULT_FILTERS);
    setFlags({ missingDocuments: false, handedOverThisMonth: false });
    setQuery('');
  };
  const count = (k) => filtered.filter(TABS[k]).length;
  const open = (r) => onNavigate(projectPath(r.id));

  const header = (
    <header className={cx('flex flex-wrap items-end justify-between gap-4', rise(0).className)} style={rise(0).style}>
      <div className="min-w-0">
        <nav className="flex items-center gap-1 text-xs font-medium text-slate-400" aria-label="Breadcrumb">
          <button type="button" onClick={() => onNavigate('/project-manager/dashboard')} className="hover:text-slate-600">
            Project Manager
          </button>
          <Icon name="chevron" size={12} />
          <span aria-current="page" className="text-slate-600">Projects</span>
        </nav>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">Projects</h1>
        <p className="mt-1 text-[13px] text-slate-500">
          {loading ? ' ' : `${all.length} ${industry ? INDUSTRIES[industry].label : ''} ${all.length === 1 ? 'project' : 'projects'}${isPM ? ' you manage' : ''}`}
        </p>
      </div>
      <Button variant="primary" onClick={() => setWizard(true)} disabled={loading || !merged} className="w-full sm:w-auto">
        <Icon name="plus" size={15} /> New Project
      </Button>
    </header>
  );

  if (!canView) {
    return (
      <div className={surface}>
        <EmptyState size="page" icon="lock" title="Projects are for managers" message="Your assigned project work is in My Tasks.">
          <Button variant="primary" onClick={() => onNavigate('/my-tasks', {})}>Go to My Tasks</Button>
        </EmptyState>
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <div className={surface}>
          <EmptyState size="page" icon="alert" title="Couldn't load projects" message="Check your connection and try again.">
            <Button onClick={() => setReload((n) => n + 1)}>
              <Icon name="refresh" size={14} /> Try again
            </Button>
          </EmptyState>
        </div>
      </div>
    );
  }

  const stageDefs = industry ? STAGES[industry] : [];

  return (
    <div className="flex min-w-0 flex-col gap-5 text-sm text-slate-900 antialiased">
      {header}

      <section className={cx(surface, 'min-w-0 overflow-hidden', rise(1).className)} style={rise(1).style}>
        {/* Toolbar */}
        <div className="flex flex-col gap-3 p-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="-mx-1 max-w-full overflow-x-auto px-1">
              <Segmented
                label="Status"
                value={tab}
                onChange={setTab}
                disabled={loading}
                options={[
                  { value: 'all', label: 'All', count: loading ? null : count('all') },
                  { value: 'active', label: 'Active', count: loading ? null : count('active') },
                  { value: 'delayed', label: 'Delayed', count: loading ? null : count('delayed'), countTone: 'danger' },
                  { value: 'completed', label: 'Handed over', count: loading ? null : count('completed') },
                ]}
              />
            </div>
            <label className="w-full sm:w-48">
              <span className="sr-only">Sort</span>
              <select value={sort} onChange={(e) => setSort(e.target.value)} className={control} disabled={loading}>
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center">
            <label className="relative col-span-2 md:w-64">
              <span className="sr-only">Search projects</span>
              <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Customer, project no, phone"
                disabled={loading}
                className="h-9 w-full rounded-lg border-0 bg-white pl-9 pr-3 text-[13px] text-slate-900 shadow-sm ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>
            <Filter label="Current stage" value={filters.stage} onChange={(v) => setFilters((f) => ({ ...f, stage: v }))} disabled={loading} className="md:w-52">
              <option value="all">Any stage</option>
              {stageDefs.map((s) => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </Filter>
            {!isPM && (
              <Filter label="Project manager" value={filters.managerId} onChange={(v) => setFilters((f) => ({ ...f, managerId: v }))} disabled={loading} className="md:w-44">
                <option value="all">All managers</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </Filter>
            )}
            <Filter label="Area" value={filters.area} onChange={(v) => setFilters((f) => ({ ...f, area: v }))} disabled={loading} className="md:w-36">
              <option value="all">All areas</option>
              {areas.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </Filter>
            {flags.missingDocuments && <FlagChip onRemove={() => setFlags((f) => ({ ...f, missingDocuments: false }))}>Missing documents</FlagChip>}
            {flags.handedOverThisMonth && <FlagChip onRemove={() => setFlags((f) => ({ ...f, handedOverThisMonth: false }))}>Handed over this month</FlagChip>}
            {dirty && (
              <button type="button" onClick={clearAll} className={cx('col-span-2 inline-flex h-9 items-center justify-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 md:col-span-1', focusRing)}>
                <Icon name="x" size={13} /> Clear
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col gap-3 border-t border-slate-100 p-5" aria-busy="true">
            {Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : rows.length === 0 ? (
          <div className="border-t border-slate-100">
            {all.length === 0 ? (
              <EmptyState icon="folder" title={isPM ? 'No projects assigned to you yet' : 'No projects yet'} message="Start one from a blank template or an accepted quotation.">
                <Button variant="primary" onClick={() => setWizard(true)}>
                  <Icon name="plus" size={14} /> New Project
                </Button>
              </EmptyState>
            ) : (
              <EmptyState icon="search" title="No projects match" message="Try another tab, or clear the filters.">
                <Button
                  onClick={() => {
                    clearAll();
                    setTab('all');
                  }}
                >
                  Show all
                </Button>
              </EmptyState>
            )}
          </div>
        ) : (
          <>
            {/* Table (xl and up) */}
            <div className={cx(t.wrap, 'hidden xl:block')}>
              <table className={t.table}>
                <thead>
                  <tr>
                    <th className={t.th}>Project</th>
                    <th className={t.th}>Stage</th>
                    <th className={cx(t.th, 'w-36')}>Progress</th>
                    <th className={cx(t.th, 'w-40')}>Payments</th>
                    {!isPM && <th className={t.th}>Manager</th>}
                    <th className={t.th}>Handover</th>
                    <th className={cx(t.th, 'w-8')} aria-label="Open" />
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((r) => (
                    <tr key={r.id} onClick={() => open(r)} className="group cursor-pointer transition-colors hover:bg-slate-50/80">
                      <td className={t.td}>
                        <a
                          href={projectPath(r.id)}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            open(r);
                          }}
                          className="block max-w-[260px] truncate font-medium text-slate-900 group-hover:text-brand-700"
                        >
                          {r.project.customer.name}
                        </a>
                        <div className={t.sub}>
                          <span className="tabular-nums">{r.project.projectNo}</span> · {r.project.capacity.value} {r.project.capacity.unit} · {r.project.area}
                        </div>
                      </td>
                      <td className={t.td}>
                        <StageCell r={r} />
                      </td>
                      <td className={t.td}>
                        <ProgressCell r={r} />
                      </td>
                      <td className={t.td}>
                        <PaymentCell r={r} />
                      </td>
                      {!isPM && (
                        <td className={cx(t.td, 'whitespace-nowrap')}>
                          <span className="inline-flex items-center gap-2 text-xs text-slate-700">
                            <span className="grid h-6 w-6 place-items-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600">{initials(r.manager?.name)}</span>
                            {r.manager?.name ?? '—'}
                          </span>
                        </td>
                      )}
                      <td className={cx(t.td, 'whitespace-nowrap text-xs')}>
                        {r.status === 'completed' ? (
                          <span className="text-success-700">{formatDate(r.project.handedOverOn)}</span>
                        ) : (
                          <span className={r.status === 'delayed' ? 'text-slate-700' : 'text-slate-500'}>{r.handoverDue ? formatDate(r.handoverDue) : '—'}</span>
                        )}
                      </td>
                      <td className={cx(t.td, '!pl-0')}>
                        <Icon name="chevron" size={15} className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cards (below xl) */}
            <ul className="grid gap-px border-t border-slate-100 bg-slate-100 sm:grid-cols-2 xl:hidden">
              {pageRows.map((r) => (
                <li key={r.id} className="bg-white">
                  <button type="button" onClick={() => open(r)} className={cx('flex w-full flex-col gap-3 p-4 text-left transition hover:bg-slate-50', focusRing)}>
                    <div className="flex w-full items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-slate-900">{r.project.customer.name}</div>
                        <div className="truncate text-xs text-slate-500">
                          {r.project.projectNo} · {r.project.capacity.value} {r.project.capacity.unit} · {r.project.area}
                        </div>
                      </div>
                      <span className="shrink-0 text-[13px] font-semibold tabular-nums text-slate-900">{formatINRCompact(r.project.contractValue)}</span>
                    </div>
                    <StageCell r={r} />
                    <div className="grid w-full grid-cols-2 gap-3">
                      <ProgressCell r={r} />
                      <PaymentCell r={r} />
                    </div>
                  </button>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-[13px] sm:px-5">
              <span className="text-slate-500">
                {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, rows.length)} of {rows.length} · contract value{' '}
                <span className="font-medium tabular-nums text-slate-900">{formatINR(rows.reduce((n, r) => n + r.project.contractValue, 0))}</span>
              </span>
              {pages > 1 && (
                <div className="flex items-center gap-1">
                  <PageBtn onClick={() => setPageNo(page - 1)} disabled={page === 1} label="Previous page">
                    <Icon name="chevron" size={14} className="rotate-180" />
                  </PageBtn>
                  <span className="px-2 tabular-nums text-slate-600">
                    {page} / {pages}
                  </span>
                  <PageBtn onClick={() => setPageNo(page + 1)} disabled={page === pages} label="Next page">
                    <Icon name="chevron" size={14} />
                  </PageBtn>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {merged && (
        <NewProjectWizard
          open={wizard}
          onClose={() => setWizard(false)}
          onCreate={async (records) => {
            sessionStore.addProject(records);
            setWizard(false);
            await onProjectCreated?.(records);
            onNavigate(projectPath(records.project.id));
          }}
          onManageTemplates={() => onNavigate('/project-manager/settings/templates', { industry })}
          data={merged}
          industry={industry}
          role={role}
          currentUser={currentUser}
          canConvert={CONVERT_ROLES.includes(role)}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------- cells

function StageCell({ r }) {
  if (r.status === 'completed') {
    return (
      <div>
        <Badge tone="success">Handed over</Badge>
      </div>
    );
  }
  const c = r.current;
  return (
    <div className="min-w-0">
      <div className="max-w-[240px] truncate text-[13px] font-medium text-slate-800" title={c?.label}>{c?.label ?? '—'}</div>
      <div className="mt-0.5 text-xs">
        {r.status === 'delayed' ? (
          <span className="font-medium text-danger-700">{r.daysOverdue} days late</span>
        ) : c?.actualDays != null ? (
          <span className="text-slate-500">
            Day {c.actualDays} of {c.plannedDays}
          </span>
        ) : (
          <span className="text-slate-500">Starting</span>
        )}
        {r.missingDocs > 0 && <span className="text-warning-700"> · {r.missingDocs} {r.missingDocs === 1 ? 'doc' : 'docs'} missing</span>}
      </div>
    </div>
  );
}

function ProgressCell({ r }) {
  const tone = r.status === 'completed' ? 'bg-success-500' : r.status === 'delayed' ? 'bg-danger-500' : 'bg-brand-500';
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-medium tabular-nums text-slate-900">{r.progress.pct}%</span>
        <span className="tabular-nums text-slate-400">
          {r.progress.done}/{r.progress.total}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <span className={cx('block h-full rounded-full', tone)} style={{ width: `${Math.max(r.progress.pct, 2)}%` }} />
      </div>
    </div>
  );
}

function PaymentCell({ r }) {
  return (
    <div className="min-w-0" title={`${formatINR(r.received)} received of ${formatINR(r.project.contractValue)}`}>
      <div className="flex items-baseline justify-between gap-2 whitespace-nowrap text-xs">
        <span className="font-medium tabular-nums text-slate-900">{formatINRCompact(r.received)}</span>
        <span className="tabular-nums text-slate-400">of {formatINRCompact(r.project.contractValue)}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <span className="block h-full rounded-full bg-success-500" style={{ width: `${Math.max(r.receivedPct, r.received ? 2 : 0)}%` }} />
      </div>
    </div>
  );
}

function Filter({ label, value, onChange, children, disabled, className = '' }) {
  return (
    <label className={cx('min-w-0', className)}>
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} className={cx(control, value !== 'all' && '!bg-brand-50 !text-brand-700 !ring-brand-200')}>
        {children}
      </select>
    </label>
  );
}

function FlagChip({ children, onRemove }) {
  return (
    <span className="col-span-2 inline-flex h-9 items-center gap-1.5 justify-self-start rounded-lg bg-brand-50 pl-3 pr-1 text-[13px] font-medium text-brand-700 ring-1 ring-inset ring-brand-200 md:col-span-1">
      {children}
      <button type="button" onClick={onRemove} aria-label={`Remove filter: ${children}`} className={cx('grid h-7 w-7 place-items-center rounded-md hover:bg-brand-100', focusRing)}>
        <Icon name="x" size={12} />
      </button>
    </span>
  );
}

function PageBtn({ children, onClick, disabled, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cx('grid h-8 w-8 place-items-center rounded-lg text-slate-600 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-transparent', focusRing)}
    >
      {children}
    </button>
  );
}
