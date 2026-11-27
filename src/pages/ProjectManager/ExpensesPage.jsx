/**
 * Project Manager › Expenses: every cost logged against the industry's projects, with
 * filters, approval and bill follow-up in bulk, and CSV export. The Dashboard keeps a
 * summary and links here with a filter already applied.
 *
 * Props
 *  role             'admin' | 'manager' | 'project_manager' | 'staff' | 'agent'
 *                   admin / manager: every expense, can approve
 *                   project_manager: expenses on their own projects
 *                   staff: only expenses they paid (to log and follow up their own)
 *                   agent: no access
 *  industry         'solar' | 'ro'
 *  currentUser      { id, name }
 *  initialTab       'all' | 'pending' | 'no_bill' | 'mine'
 *  initialPeriod    'this_month' | 'last_30' | 'last_90' | 'this_year' | 'all'
 *  initialProjectId open filtered to one project
 *  fetchDashboard   (params) => Promise<API response>; same data as the dashboard
 *  onNavigate       (path, query) => void
 *  onAddExpense, onApproveExpense   (expense | expenses) => Promise|void
 *  onAttachBill     (expense, bill) => Promise|void   upload a bill (photo / PDF) to an expense
 *  onEditExpense    (expense, changes, reason) => Promise|void
 *  onRemoveExpense  (expense, 'delete' | 'cancel', reason) => Promise|void
 *
 * Edit rules (utils/expenseRules.js): a pending expense can be changed by whoever logged it or
 * an approver; an approved one only by an approver, with a reason. Approved expenses are
 * cancelled (kept on record, not counted) rather than deleted.
 */
import { useEffect, useMemo, useState } from 'react';
import AddExpenseDialog from './components/AddExpenseDialog';
import ExpensePanel from './components/ExpensePanel';
import { CategoryChip } from './components/ExpenseParts';
import { Badge, Button, EmptyState, Icon, Segmented, Skeleton, cx, focusRing, rise, selectArrow, surface, table as t } from './components/ui';
import { categoryStore, PAYMENT_MODES, useExpenseCategories } from './data/expenseCategories';
import { expenseActions } from './data/expenseActions';
import { active, expenseStore, useExpenseChanges, withChanges } from './data/expenseStore';
import { fetchProjectDashboard } from './data/mockProjectDashboard';
import { INDUSTRIES } from './data/stages';
import { addDays, formatDate, parseDate, startOfMonth, startOfYear, today } from './utils/date';
import { billFromFile } from './utils/bills';
import { canEditExpense, loggedBy } from './utils/expenseRules';
import { formatINR } from './utils/format';
import { APPROVE_ROLES, DASHBOARD_ROLES, projectOptions, resolveIndustry, scopeProjects } from './utils/selectors';

const PAGE_SIZE = 15;
const MODE = Object.fromEntries(PAYMENT_MODES.map((m) => [m.value, m.label]));
const PERIODS = [
  { value: 'this_month', label: 'This month' },
  { value: 'last_30', label: 'Last 30 days' },
  { value: 'last_90', label: 'Last 90 days' },
  { value: 'this_year', label: 'This year' },
  { value: 'all', label: 'All time' },
];
const periodStart = (period, now) =>
  ({ this_month: startOfMonth(now), last_30: addDays(now, -29), last_90: addDays(now, -89), this_year: startOfYear(now) })[period] ?? null;

const DEFAULT_FILTERS = { projectId: 'all', category: 'all', paidBy: 'all', mode: 'all' };
const control = cx(
  'h-9 rounded-lg border-0 bg-white pl-3 text-[13px] text-slate-700 shadow-sm ring-1 ring-inset ring-slate-200 transition-shadow hover:ring-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500',
  selectArrow,
);

export default function ExpensesPage({
  role = 'admin',
  industry: industryProp,
  currentUser,
  initialTab = 'all',
  initialPeriod = 'this_month',
  initialProjectId,
  fetchDashboard = fetchProjectDashboard,
  onNavigate = () => {},
  onAddExpense,
  onApproveExpense,
  onAttachBill,
  onEditExpense,
  onRemoveExpense,
}) {
  const isStaff = role === 'staff';
  const canView = DASHBOARD_ROLES.includes(role) || isStaff;
  const canApprove = APPROVE_ROLES.includes(role);
  const userId = currentUser?.id;

  const [{ loading, error, data }, setResult] = useState({ loading: true, error: null, data: null });
  const [reload, setReload] = useState(0);
  const [tab, setTab] = useState(isStaff ? 'all' : initialTab);
  const [period, setPeriod] = useState(initialPeriod);
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS, projectId: initialProjectId ?? 'all' });
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState({ key: 'date', dir: 'desc' });
  const [pageNo, setPageNo] = useState(1);
  const [selected, setSelected] = useState(() => new Set());
  const [dialog, setDialog] = useState(false);
  const [viewing, setViewing] = useState(null); // { ids, id, edit }: the list as it was when the panel opened
  const changes = useExpenseChanges();
  const categories = useExpenseCategories();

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

  const industry = data ? resolveIndustry(data, industryProp) : industryProp;

  // Projects this person can see expenses for. Staff log against any project in the industry,
  // but only see their own entries.
  const projects = useMemo(() => {
    if (!data) return [];
    const scoped = isStaff ? data.projects : scopeProjects(data.projects, role, userId);
    return scoped.filter((p) => p.industry === industry);
  }, [data, isStaff, role, userId, industry]);
  const projectsById = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p])), [projects]);
  const usersById = useMemo(() => Object.fromEntries((data?.users ?? []).map((u) => [u.id, u])), [data]);

  // Every visible expense in the period, before the tab / filters.
  const now = today();
  const inPeriod = useMemo(() => {
    if (!data) return [];
    const start = periodStart(period, now);
    return withChanges(data.expenses, changes)
      .filter((e) => projectsById[e.projectId] && (!isStaff || e.paidBy === userId || loggedBy(e) === userId))
      .filter((e) => !start || parseDate(e.date) >= start)
      .map((e) => ({ ...e, project: projectsById[e.projectId], payer: usersById[e.paidBy] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, changes, projectsById, usersById, period, isStaff, userId]);

  const matchesFilters = (e) =>
    (filters.projectId === 'all' || e.projectId === filters.projectId) &&
    (filters.category === 'all' || e.category === filters.category) &&
    (filters.paidBy === 'all' || e.paidBy === filters.paidBy) &&
    (filters.mode === 'all' || e.paymentMode === filters.mode) &&
    (!query.trim() ||
      [e.description, e.project.customer.name, e.project.projectNo, e.payer?.name]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(query.trim().toLowerCase())));
  const matching = useMemo(() => inPeriod.filter(matchesFilters), [inPeriod, filters, query]); // eslint-disable-line react-hooks/exhaustive-deps
  // Cancelled expenses don't count; they only show on their own tab.
  const filtered = useMemo(() => active(matching), [matching]);
  const cancelledRows = matching.filter((e) => e.status === 'cancelled');

  const TAB_TEST = {
    all: () => true,
    pending: (e) => e.status === 'pending',
    no_bill: (e) => !e.billAttached,
    mine: (e) => e.paidBy === userId,
  };
  const rows = useMemo(() => {
    const list = tab === 'cancelled' ? cancelledRows : filtered.filter(TAB_TEST[tab] ?? TAB_TEST.all);
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) =>
      sort.key === 'amount'
        ? (a.amount - b.amount) * dir
        : (parseDate(a.date) - parseDate(b.date)) * dir || ((a.createdAt ?? 0) - (b.createdAt ?? 0)) * dir,
    );
  }, [filtered, matching, tab, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  // Back to page 1 and a clean selection whenever the list changes shape.
  useEffect(() => {
    setPageNo(1);
    setSelected(new Set());
  }, [tab, period, filters, query, sort, industry]);

  const sum = (list) => list.reduce((n, e) => n + e.amount, 0);
  const pending = filtered.filter(TAB_TEST.pending);
  const noBill = filtered.filter(TAB_TEST.no_bill);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(pageNo, pages);
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selectedRows = rows.filter((e) => selected.has(e.id));
  const dirty = query || Object.keys(DEFAULT_FILTERS).some((k) => filters[k] !== DEFAULT_FILTERS[k]);

  const payers = useMemo(
    () => [...new Set(inPeriod.map((e) => e.paidBy))].map((id) => usersById[id]).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name)),
    [inPeriod, usersById],
  );
  // Who can be named as having paid: staff only themselves.
  const expensePeople = useMemo(
    () => (isStaff ? [usersById[userId]].filter(Boolean) : (data?.users ?? []).filter((u) => u.role !== 'agent')),
    [isStaff, usersById, userId, data],
  );
  const projectChoices = useMemo(() => (data && industry ? projectOptions(data, industry, { role: isStaff ? 'admin' : role, userId }) : []), [data, industry, isStaff, role, userId]);

  // ------------------------------------------------------------------ actions
  const who = { role, userId };
  const actions = expenseActions(userId, { onApproveExpense, onEditExpense, onRemoveExpense, onAttachBill });
  const approve = (list) => {
    setSelected(new Set());
    return actions.approve(list);
  };
  const attachBill = actions.attach;
  const openPanel = (e, edit = false) => setViewing({ ids: rows.map((r) => r.id), id: e.id, edit });
  // Rows open the panel, except when the click was on a control inside the row.
  const rowClick = (e) => (ev) => {
    if (ev.target.closest('button, a, input, label, select')) return;
    openPanel(e);
  };
  const save = async (draft) => {
    const expense = {
      ...draft,
      id: `new-${Date.now()}`,
      createdAt: Date.now(),
      loggedBy: userId,
      status: canApprove ? 'approved' : 'pending',
      history: canApprove ? [{ action: 'approved', by: userId, at: new Date().toISOString() }] : [],
    };
    expenseStore.add(expense);
    setDialog(false);
    await onAddExpense?.(expense);
  };
  const exportCsv = (list) => {
    const head = ['Date', 'Project no', 'Customer', 'Category', 'Description', 'Paid by', 'Mode', 'Amount', 'Bill', 'Status'];
    const cat = Object.fromEntries(categoryStore.list().map((c) => [c.key, c.label]));
    const lines = list.map((e) => [
      e.date,
      e.project.projectNo,
      e.project.customer.name,
      cat[e.category] ?? e.category,
      e.description,
      e.payer?.name ?? '',
      MODE[e.paymentMode] ?? e.paymentMode,
      e.amount,
      e.billAttached ? 'Yes' : 'No',
      e.status,
    ]);
    const csv = [head, ...lines].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `expenses-${industry}-${period}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };
  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const allOnPage = pageRows.length > 0 && pageRows.every((e) => selected.has(e.id));
  const toggleAll = () =>
    setSelected((s) => {
      const n = new Set(s);
      pageRows.forEach((e) => (allOnPage ? n.delete(e.id) : n.add(e.id)));
      return n;
    });

  // ------------------------------------------------------------------ render
  const header = (
    <header className={cx('flex flex-wrap items-end justify-between gap-4', rise(0).className)} style={rise(0).style}>
      <div className="min-w-0">
        <nav className="flex items-center gap-1 text-xs font-medium text-slate-400" aria-label="Breadcrumb">
          <button type="button" onClick={() => onNavigate('/project-manager/dashboard')} className="hover:text-slate-600">
            Project Manager
          </button>
          <Icon name="chevron" size={12} />
          <span aria-current="page" className="text-slate-600">Expenses</span>
        </nav>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">Expenses</h1>
        <p className="mt-1 text-[13px] text-slate-500">
          {isStaff ? 'Expenses you paid for on projects' : `Every cost logged against ${industry ? INDUSTRIES[industry].label : ''} projects`}
        </p>
      </div>
      <div className="flex w-full gap-2 sm:w-auto">
        {!isStaff && (
          <Button onClick={() => onNavigate('/project-manager/settings/expense-categories')} className="flex-1 sm:flex-none" title="Expense categories">
            <Icon name="settings" size={14} /> Categories
          </Button>
        )}
        <Button onClick={() => exportCsv(rows)} disabled={loading || !rows.length} className="flex-1 sm:flex-none">
          <Icon name="upload" size={14} className="rotate-180" /> Export
        </Button>
        <Button variant="primary" onClick={() => setDialog(true)} disabled={loading || !projectChoices.length} className="flex-1 sm:flex-none">
          <Icon name="plus" size={15} /> Add expense
        </Button>
      </div>
    </header>
  );

  if (!canView) {
    return (
      <div className="flex flex-col gap-6">
        <div className={surface}>
          <EmptyState size="page" icon="lock" title="Expenses aren't available for your role" message="Ask your manager if you need to log a project cost." />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <div className={surface}>
          <EmptyState size="page" icon="alert" title="Couldn't load expenses" message="Check your connection and try again.">
            <Button onClick={() => setReload((n) => n + 1)}>
              <Icon name="refresh" size={14} /> Try again
            </Button>
          </EmptyState>
        </div>
      </div>
    );
  }

  const tabs = [
    { value: 'all', label: 'All', count: filtered.length },
    !isStaff && { value: 'pending', label: 'Pending approval', count: pending.length },
    { value: 'no_bill', label: 'Without bill', count: noBill.length },
    !isStaff && { value: 'mine', label: 'Paid by me' },
    (cancelledRows.length > 0 || tab === 'cancelled') && { value: 'cancelled', label: 'Cancelled', count: cancelledRows.length },
  ].filter(Boolean);

  return (
    <div className="flex min-w-0 flex-col gap-5 text-sm text-slate-900 antialiased">
      {header}

      {/* Summary: tap a number to filter by it */}
      <div className={cx('grid grid-cols-2 gap-3 lg:grid-cols-4', rise(1).className)} style={rise(1).style}>
        <Stat label="Total spent" value={formatINR(sum(filtered))} sub={`${filtered.length} entries`} loading={loading} onClick={() => setTab('all')} active={tab === 'all'} />
        {isStaff ? (
          <Stat label="Waiting for approval" value={formatINR(sum(pending))} sub={`${pending.length} entries`} loading={loading} dot={pending.length ? 'bg-warning-500' : null} />
        ) : (
          <Stat
            label="Pending approval"
            value={formatINR(sum(pending))}
            sub={`${pending.length} entries`}
            loading={loading}
            dot={pending.length ? 'bg-warning-500' : null}
            onClick={() => setTab('pending')}
            active={tab === 'pending'}
          />
        )}
        <Stat
          label="Without bill"
          value={formatINR(sum(noBill))}
          sub={`${noBill.length} entries`}
          loading={loading}
          dot={noBill.length ? 'bg-danger-500' : null}
          onClick={() => setTab('no_bill')}
          active={tab === 'no_bill'}
        />
        <Stat
          label={isStaff ? 'Projects' : 'Projects with spend'}
          value={new Set(filtered.map((e) => e.projectId)).size}
          sub={`of ${projects.length} in ${industry ? INDUSTRIES[industry].label : ''}`}
          loading={loading}
        />
      </div>

      <section className={cx(surface, 'min-w-0 overflow-hidden', rise(2).className)} style={rise(2).style}>
        {/* Toolbar */}
        <div className="flex flex-col gap-3 p-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="-mx-1 max-w-full overflow-x-auto px-1">
              <Segmented label="Show" value={tab} onChange={setTab} options={tabs} disabled={loading} />
            </div>
            <select aria-label="Period" value={period} onChange={(e) => setPeriod(e.target.value)} className={cx(control, 'w-full sm:w-40')} disabled={loading}>
              {PERIODS.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center">
            <label className="relative col-span-2 md:w-64">
              <span className="sr-only">Search expenses</span>
              <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search description, customer, person"
                disabled={loading}
                className="h-9 w-full rounded-lg border-0 bg-white pl-9 pr-3 text-[13px] text-slate-900 shadow-sm ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>
            <FilterSelect label="Project" value={filters.projectId} onChange={(v) => setFilters((f) => ({ ...f, projectId: v }))} disabled={loading} className="md:w-52">
              <option value="all">All projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.customer.name} · {p.projectNo}</option>
              ))}
            </FilterSelect>
            <FilterSelect label="Category" value={filters.category} onChange={(v) => setFilters((f) => ({ ...f, category: v }))} disabled={loading} className="md:w-44">
              <option value="all">All categories</option>
              {categories.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                  {c.archived ? ' (archived)' : ''}
                </option>
              ))}
            </FilterSelect>
            {!isStaff && (
              <FilterSelect label="Paid by" value={filters.paidBy} onChange={(v) => setFilters((f) => ({ ...f, paidBy: v }))} disabled={loading} className="md:w-40">
                <option value="all">Anyone</option>
                {payers.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </FilterSelect>
            )}
            <FilterSelect label="Payment mode" value={filters.mode} onChange={(v) => setFilters((f) => ({ ...f, mode: v }))} disabled={loading} className="md:w-36">
              <option value="all">Any mode</option>
              {PAYMENT_MODES.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </FilterSelect>
            {dirty && (
              <button
                type="button"
                onClick={() => {
                  setFilters(DEFAULT_FILTERS);
                  setQuery('');
                }}
                className={cx('col-span-2 inline-flex h-9 items-center justify-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 md:col-span-1', focusRing)}
              >
                <Icon name="x" size={13} /> Clear
              </button>
            )}
          </div>
        </div>

        {/* Bulk actions */}
        {selectedRows.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-brand-100 bg-brand-50/60 px-4 py-2.5 text-[13px] sm:px-5" role="region" aria-label="Selected expenses">
            <span className="font-medium text-slate-900">
              {selectedRows.length} selected · <span className="tabular-nums">{formatINR(sum(selectedRows))}</span>
            </span>
            <span className="flex-1" />
            {canApprove && selectedRows.some((e) => e.status === 'pending') && (
              <Button variant="primary" className="!h-8" onClick={() => approve(selectedRows)}>
                <Icon name="check" size={14} /> Approve {selectedRows.filter((e) => e.status === 'pending').length}
              </Button>
            )}
            <Button className="!h-8" onClick={() => exportCsv(selectedRows)}>Export</Button>
            <button type="button" onClick={() => setSelected(new Set())} className={cx('h-8 rounded-lg px-2 text-slate-500 hover:bg-white hover:text-slate-800', focusRing)}>
              Clear
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col gap-3 border-t border-slate-100 p-5" aria-busy="true">
            {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : rows.length === 0 ? (
          <div className="border-t border-slate-100">
            <EmptyState
              icon="receipt"
              title={inPeriod.length ? 'No expenses match' : 'No expenses in this period'}
              message={inPeriod.length ? 'Try another tab, or clear the filters.' : 'Pick a longer period, or log the first one.'}
            >
              {inPeriod.length ? (
                <Button
                  onClick={() => {
                    setTab('all');
                    setFilters(DEFAULT_FILTERS);
                    setQuery('');
                  }}
                >
                  Show all
                </Button>
              ) : (
                <Button onClick={() => setPeriod('all')}>All time</Button>
              )}
            </EmptyState>
          </div>
        ) : (
          <>
            {/* Table (md and up) */}
            <div className={cx(t.wrap, 'hidden md:block')}>
              <table className={t.table}>
                <thead>
                  <tr>
                    <th className={cx(t.th, 'w-10 !pr-0')}>
                      <Check checked={allOnPage} onChange={toggleAll} label="Select all on this page" />
                    </th>
                    <SortTh label="Date" k="date" sort={sort} setSort={setSort} />
                    <th className={t.th}>Expense</th>
                    <th className={t.th}>Project</th>
                    {!isStaff && <th className={cx(t.th, 'hidden xl:table-cell')}>Paid by</th>}
                    <SortTh label="Amount" k="amount" sort={sort} setSort={setSort} right />
                    <th className={t.th}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((e) => (
                    <tr key={e.id} onClick={rowClick(e)} className={cx('group cursor-pointer transition-colors', selected.has(e.id) ? 'bg-brand-50/50' : 'hover:bg-slate-50/80')}>
                      <td className={cx(t.td, '!pr-0')}>
                        <Check checked={selected.has(e.id)} onChange={() => toggle(e.id)} label={`Select ${e.description}`} />
                      </td>
                      <td className={cx(t.td, 'whitespace-nowrap text-xs text-slate-500')}>{formatDate(e.date)}</td>
                      <td className={cx(t.td, 'min-w-[180px]')}>
                        <div className="leading-snug text-slate-800">{e.description}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <CategoryChip category={e.category} />
                          {!isStaff && e.payer && <span className="text-[11px] text-slate-400 xl:hidden">{e.payer.name}</span>}
                        </div>
                      </td>
                      <td className={t.td}>
                        <button
                          type="button"
                          onClick={() => setFilters((f) => ({ ...f, projectId: e.projectId }))}
                          title="Show only this project"
                          className="text-left hover:text-brand-700"
                        >
                          <div className="max-w-[140px] truncate font-medium text-slate-900 2xl:max-w-[220px]">{e.project.customer.name}</div>
                          <div className={t.mono}>{e.project.projectNo}</div>
                        </button>
                      </td>
                      {!isStaff && (
                        <td className={cx(t.td, 'hidden whitespace-nowrap text-xs xl:table-cell')}>
                          <div className="text-slate-700">{e.payer?.name ?? '—'}</div>
                          <div className="text-slate-400">{MODE[e.paymentMode] ?? e.paymentMode}</div>
                        </td>
                      )}
                      <td className={cx(t.td, t.num, 'font-semibold text-slate-900')}>{formatINR(e.amount)}</td>
                      <td className={t.td}>
                        <RowStatus e={e} canApprove={canApprove} canEdit={canEditExpense(e, who)} onApprove={() => approve([e])} onView={() => openPanel(e)} onEdit={() => openPanel(e, true)} onAttach={(f) => attachBill(e, billFromFile(f))} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cards (phones) */}
            <ul className="divide-y divide-slate-100 border-t border-slate-100 md:hidden">
              {pageRows.map((e) => (
                <li key={e.id} onClick={rowClick(e)} className={cx('flex cursor-pointer gap-3 px-4 py-3 active:bg-slate-50', selected.has(e.id) && 'bg-brand-50/50')}>
                  <div className="pt-0.5">
                    <Check checked={selected.has(e.id)} onChange={() => toggle(e.id)} label={`Select ${e.description}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 text-[13px] leading-snug text-slate-800">{e.description}</div>
                      <div className="shrink-0 font-semibold tabular-nums text-slate-900">{formatINR(e.amount)}</div>
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-500">
                      {e.project.customer.name} · {formatDate(e.date)}
                      {!isStaff && e.payer && ` · ${e.payer.name}`}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <CategoryChip category={e.category} />
                      <span className="flex-1" />
                      <RowStatus e={e} canApprove={canApprove} canEdit={canEditExpense(e, who)} onApprove={() => approve([e])} onView={() => openPanel(e)} onEdit={() => openPanel(e, true)} onAttach={(f) => attachBill(e, billFromFile(f))} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* Footer: total and pages */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-[13px] sm:px-5">
              <span className="text-slate-500">
                {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, rows.length)} of {rows.length} ·{' '}
                <span className="font-medium tabular-nums text-slate-900">{formatINR(sum(rows))}</span>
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

      {viewing && (
        <ExpensePanel
          items={viewing.ids.map((id) => inPeriod.find((r) => r.id === id)).filter(Boolean)}
          startId={viewing.id}
          startEditing={viewing.edit}
          who={who}
          canApprove={canApprove}
          canManageCategories={canApprove}
          projects={projectChoices.map((p) => ({ id: p.id, label: `${p.customer} · ${p.projectNo}` }))}
          people={expensePeople}
          usersById={usersById}
          onClose={() => setViewing(null)}
          onApprove={(e) => approve([e])}
          onSave={actions.save}
          onRemove={actions.remove}
          onAttach={attachBill}
        />
      )}

      <AddExpenseDialog
        open={dialog}
        onClose={() => setDialog(false)}
        onSave={save}
        projects={projectChoices.filter((p) => p.status !== 'completed')}
        people={expensePeople}
        defaultProjectId={filters.projectId !== 'all' ? filters.projectId : undefined}
        currentUserId={userId}
        autoApproved={canApprove}
        canManageCategories={canApprove}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------- parts

function Stat({ label, value, sub, dot, loading, onClick, active }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-pressed={onClick ? active : undefined}
      className={cx(
        surface,
        'min-w-0 px-4 py-3.5 text-left',
        onClick && 'cursor-pointer',
        active && '!ring-2 !ring-brand-500/60',
        onClick && focusRing,
      )}
    >
      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        {dot && <span className={cx('h-1.5 w-1.5 rounded-full', dot)} />}
        {label}
      </div>
      {loading ? (
        <Skeleton className="mt-2 h-6 w-2/3" />
      ) : (
        <div className="mt-1 truncate text-xl font-semibold tracking-tight tabular-nums text-slate-900">{value}</div>
      )}
      <div className="mt-0.5 truncate text-xs text-slate-400">{loading ? ' ' : sub}</div>
    </Tag>
  );
}

function FilterSelect({ label, value, onChange, children, disabled, className = '' }) {
  return (
    <label className={cx('min-w-0', className)}>
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} className={cx(control, 'w-full', value !== 'all' && '!bg-brand-50 !text-brand-700 !ring-brand-200')}>
        {children}
      </select>
    </label>
  );
}

function SortTh({ label, k, sort, setSort, right }) {
  const active = sort.key === k;
  return (
    <th className={cx(t.th, right && '!text-right')} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        onClick={() => setSort({ key: k, dir: active && sort.dir === 'desc' ? 'asc' : 'desc' })}
        className={cx('inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-800', active && 'text-slate-800', focusRing)}
      >
        {label}
        <Icon name="chevron" size={11} className={cx('transition', active ? (sort.dir === 'desc' ? 'rotate-90' : '-rotate-90') : 'rotate-90 opacity-30')} />
      </button>
    </th>
  );
}

function Check({ checked, onChange, label }) {
  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={onChange}
      aria-label={label}
      className="h-4 w-4 cursor-pointer rounded border-slate-300 text-brand-600 focus:ring-brand-500"
    />
  );
}

function RowStatus({ e, canApprove, canEdit, onApprove, onView, onEdit, onAttach }) {
  return (
    <div className="flex items-center gap-1">
      {e.status === 'cancelled' ? (
        <Badge tone="danger">Cancelled</Badge>
      ) : e.status === 'pending' ? (
        canApprove ? (
          <Button variant="xs" onClick={onApprove}>Approve</Button>
        ) : (
          <Badge tone="warning">Pending</Badge>
        )
      ) : (
        <Badge tone="success">Approved</Badge>
      )}
      {e.billAttached ? (
        <IconBtn icon="paperclip" label={`View bill for ${e.description}`} onClick={onView} />
      ) : (
        e.status !== 'cancelled' && (
          <label
            title="Attach a photo or PDF of the bill"
            className="inline-flex h-7 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-xs font-medium text-warning-700 transition hover:bg-warning-50 focus-within:ring-2 focus-within:ring-brand-500"
          >
            <Icon name="upload" size={12} /> Attach
            <input
              type="file"
              accept="image/*,application/pdf"
              className="sr-only"
              aria-label={`Attach bill for ${e.description}`}
              onChange={(ev) => {
                const f = ev.target.files?.[0];
                if (f) onAttach(f);
                ev.target.value = '';
              }}
            />
          </label>
        )
      )}
      {canEdit && (
        <IconBtn icon="edit" label={`Edit ${e.description}`} onClick={onEdit} className="md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100" />
      )}
    </div>
  );
}

function IconBtn({ icon, label, onClick, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={icon === 'edit' ? 'Edit' : 'View bill'}
      aria-label={label}
      className={cx('grid h-7 w-7 place-items-center rounded-md text-slate-500 transition hover:bg-brand-50 hover:text-brand-700', focusRing, className)}
    >
      <Icon name={icon} size={14} />
    </button>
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
