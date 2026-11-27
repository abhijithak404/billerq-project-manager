/**
 * Project Manager › Payments: every payment milestone across the industry's projects, from
 * scheduled to paid. Raise invoices (one or many), record payments (full or part), send
 * reminders, and see how long invoices have been waiting.
 *
 * Props
 *  role           admin / manager: everything, can record payments; project_manager: own projects
 *  industry, currentUser
 *  initialQuery   from links, e.g. { due: 'this_week' } or { tab: 'overdue' }
 *  fetchDashboard (params) => Promise<API response>
 *  onNavigate     (path, query) => void
 *  onRaiseInvoice (milestone) => Promise|void       BillerQ creates the invoice
 *  onRecordPayment (milestone, receipt) => Promise|void
 *  onSendReminder (milestone) => Promise|void       BillerQ's SMS / WhatsApp reminder
 */
import { useEffect, useMemo, useState } from 'react';
import InvoicePanel from './components/InvoicePanel';
import RecordPaymentDialog from './components/RecordPaymentDialog';
import { Badge, Button, EmptyState, Icon, Segmented, Skeleton, cx, focusRing, rise, selectArrow, surface, table as t } from './components/ui';
import { fetchProjectDashboard } from './data/mockProjectDashboard';
import { sessionStore, useSession, withSession } from './data/sessionStore';
import { INDUSTRIES } from './data/stages';
import { addDays, endOfWeek, formatDate, parseDate, today } from './utils/date';
import { formatINR, formatINRCompact } from './utils/format';
import { APPROVE_ROLES, DASHBOARD_ROLES, paymentRows, resolveIndustry } from './utils/selectors';

const PAGE_SIZE = 15;
const STATUS = {
  overdue: { tone: 'danger', label: 'Overdue' },
  due: { tone: 'warning', label: 'To invoice' },
  invoiced: { tone: 'info', label: 'Invoiced' },
  scheduled: { tone: 'neutral', label: 'Scheduled' },
  paid: { tone: 'success', label: 'Paid' },
};
const TABS = {
  open: (r) => r.status === 'overdue' || r.status === 'due' || r.status === 'invoiced',
  overdue: (r) => r.status === 'overdue',
  due: (r) => r.status === 'due',
  invoiced: (r) => r.status === 'invoiced',
  scheduled: (r) => r.status === 'scheduled',
  paid: (r) => r.status === 'paid',
  all: () => true,
};
const PERIODS = [
  { value: 'any', label: 'Any due date' },
  { value: 'this_week', label: 'Due this week' },
  { value: 'next_30', label: 'Due in 30 days' },
];
const DEFAULT_FILTERS = { projectId: 'all', managerId: 'all', area: 'all', period: 'any' };
const control = cx(
  'h-9 w-full rounded-lg border-0 bg-white pl-3 text-[13px] text-slate-700 shadow-sm ring-1 ring-inset ring-slate-200 transition-shadow hover:ring-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500',
  selectArrow,
);
const projectPath = (id) => `/project-manager/projects/${id}`;

export default function PaymentsPage({ role = 'admin', industry: industryProp, currentUser, initialQuery = {}, fetchDashboard = fetchProjectDashboard, onNavigate = () => {}, onRaiseInvoice, onRecordPayment, onSendReminder }) {
  const canView = DASHBOARD_ROLES.includes(role);
  const canRecord = APPROVE_ROLES.includes(role);
  const isPM = role === 'project_manager';
  const userId = currentUser?.id;

  const [{ loading, error, data }, setResult] = useState({ loading: true, error: null, data: null });
  const [reload, setReload] = useState(0);
  const [tab, setTab] = useState(initialQuery.tab ?? 'open');
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS, ...(initialQuery.due === 'this_week' && { period: 'this_week' }), ...(initialQuery.projectId && { projectId: initialQuery.projectId }) });
  const [query, setQuery] = useState('');
  const [pageNo, setPageNo] = useState(1);
  const [selected, setSelected] = useState(() => new Set());
  const [pending, setPending] = useState(() => new Set()); // milestone ids being invoiced
  const [recording, setRecording] = useState(null); // milestone row
  const [viewingInvoice, setViewingInvoice] = useState(null); // milestone id
  const [flash, setFlash] = useState(null);
  const session = useSession();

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
  useEffect(() => {
    if (!flash) return undefined;
    const tm = setTimeout(() => setFlash(null), 4000);
    return () => clearTimeout(tm);
  }, [flash]);

  const merged = useMemo(() => withSession(data, session), [data, session]);
  const industry = merged ? resolveIndustry(merged, industryProp) : industryProp;
  const { rows: all, summary } = useMemo(() => (merged && industry ? paymentRows(merged, industry, { role, userId }) : { rows: [], summary: null }), [merged, industry, role, userId]);
  const projects = useMemo(() => [...new Map(all.map((r) => [r.project.id, r.project])).values()].sort((a, b) => a.customer.name.localeCompare(b.customer.name)), [all]);
  const managers = useMemo(() => [...new Map(all.filter((r) => r.manager).map((r) => [r.manager.id, r.manager])).values()].sort((a, b) => a.name.localeCompare(b.name)), [all]);
  const areas = useMemo(() => [...new Set(all.map((r) => r.project.area))].sort(), [all]);

  const now = today();
  const inPeriod = (r) => {
    if (filters.period === 'any') return true;
    const end = filters.period === 'this_week' ? endOfWeek(now) : addDays(now, 30);
    return r.status !== 'paid' && parseDate(r.dueDate) <= end;
  };
  const filtered = all.filter(
    (r) =>
      (filters.projectId === 'all' || r.projectId === filters.projectId) &&
      (filters.managerId === 'all' || r.project.managerId === filters.managerId) &&
      (filters.area === 'all' || r.project.area === filters.area) &&
      inPeriod(r) &&
      (!query.trim() ||
        [r.project.customer.name, r.project.projectNo, r.label, r.invoiceNo]
          .filter(Boolean)
          .some((v) => v.toLowerCase().includes(query.trim().toLowerCase()))),
  );
  const rows = useMemo(() => {
    const list = filtered.filter(TABS[tab] ?? TABS.open);
    const rank = { overdue: 0, due: 1, invoiced: 2, scheduled: 3, paid: 4 };
    return [...list].sort((a, b) =>
      tab === 'paid'
        ? parseDate(b.paidOn ?? b.dueDate) - parseDate(a.paidOn ?? a.dueDate)
        : rank[a.status] - rank[b.status] || parseDate(a.dueDate) - parseDate(b.dueDate),
    );
  }, [filtered, tab]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setPageNo(1);
    setSelected(new Set());
  }, [tab, filters, query, industry]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(pageNo, pages);
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selectedRows = rows.filter((r) => selected.has(r.id));
  const toInvoice = selectedRows.filter((r) => r.status === 'due' || r.status === 'overdue');
  const dirty = query || Object.keys(DEFAULT_FILTERS).some((k) => filters[k] !== DEFAULT_FILTERS[k]);
  const count = (k) => filtered.filter(TABS[k]).length;
  const sum = (list, f = (r) => r.outstanding) => list.reduce((n, r) => n + f(r), 0);

  // ------------------------------------------------------------------ actions
  const raise = async (list) => {
    const ids = list.map((r) => r.id);
    setPending((s) => new Set([...s, ...ids]));
    try {
      for (const r of list) {
        await onRaiseInvoice?.(r);
        sessionStore.markInvoiced(r.id);
      }
      setSelected(new Set());
      setFlash(list.length === 1 ? `Invoice raised for ${list[0].project.customer.name}: ${list[0].label}` : `${list.length} invoices raised`);
    } finally {
      setPending((s) => new Set([...s].filter((id) => !ids.includes(id))));
    }
  };
  const remind = async (r) => {
    sessionStore.markReminded(r.id);
    await onSendReminder?.(r);
  };
  const saveReceipt = async (receipt) => {
    const m = recording;
    sessionStore.recordPayment(m, receipt);
    setRecording(null);
    setFlash(receipt.amount >= m.outstanding ? `${m.label} for ${m.project.customer.name} is paid` : `Part payment of ${formatINR(receipt.amount)} recorded`);
    await onRecordPayment?.(m, receipt);
  };
  const exportCsv = (list) => {
    const head = ['Due date', 'Project no', 'Customer', 'Milestone', 'Amount', 'Received', 'Outstanding', 'Status', 'Invoice no', 'Invoiced on', 'Paid on'];
    const lines = list.map((r) => [r.dueDate, r.project.projectNo, r.project.customer.name, r.label, r.amount, r.received, r.outstanding, STATUS[r.status].label, r.invoiceNo ?? '', r.invoicedOn ?? '', r.paidOn ?? '']);
    const csv = [head, ...lines].map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: url, download: `payments-${industry}.csv` }).click();
    URL.revokeObjectURL(url);
  };
  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const allOnPage = pageRows.length > 0 && pageRows.every((r) => selected.has(r.id));
  const toggleAll = () =>
    setSelected((s) => {
      const n = new Set(s);
      pageRows.forEach((r) => (allOnPage ? n.delete(r.id) : n.add(r.id)));
      return n;
    });
  const open = (r) => onNavigate(projectPath(r.projectId), { tab: 'payments' });
  const rowClick = (r) => (e) => !e.target.closest('button, a, input, label') && open(r);

  // ------------------------------------------------------------------ render
  const header = (
    <header className={cx('flex flex-wrap items-end justify-between gap-4', rise(0).className)} style={rise(0).style}>
      <div className="min-w-0">
        <nav className="flex items-center gap-1 text-xs font-medium text-slate-400" aria-label="Breadcrumb">
          <button type="button" onClick={() => onNavigate('/project-manager/dashboard')} className="hover:text-slate-600">
            Project Manager
          </button>
          <Icon name="chevron" size={12} />
          <span aria-current="page" className="text-slate-600">Payments</span>
        </nav>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">Payments</h1>
        <p className="mt-1 text-[13px] text-slate-500">Milestones across {industry ? INDUSTRIES[industry].label : ''} projects, from scheduled to paid</p>
      </div>
      <Button onClick={() => exportCsv(rows)} disabled={loading || !rows.length} className="w-full sm:w-auto">
        <Icon name="upload" size={14} className="rotate-180" /> Export
      </Button>
    </header>
  );

  if (!canView) {
    return (
      <div className={surface}>
        <EmptyState size="page" icon="lock" title="Payments are for managers" message="Ask your manager about a project's payments." />
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <div className={surface}>
          <EmptyState size="page" icon="alert" title="Couldn't load payments" message="Check your connection and try again.">
            <Button onClick={() => setReload((n) => n + 1)}>
              <Icon name="refresh" size={14} /> Try again
            </Button>
          </EmptyState>
        </div>
      </div>
    );
  }

  const s = summary;
  const ageingMax = s ? Math.max(1, ...s.ageing.map((b) => b.amount)) : 1;

  return (
    <div className="flex min-w-0 flex-col gap-5 text-sm text-slate-900 antialiased">
      {header}

      {/* Summary: tap to filter */}
      <div className={cx('grid grid-cols-2 gap-3 xl:grid-cols-4', rise(1).className)} style={rise(1).style}>
        <Stat label="Overdue" dot="bg-danger-500" value={s && formatINR(s.overdue.amount)} sub={s && `${s.overdue.count} not invoiced past due`} loading={loading} active={tab === 'overdue'} onClick={() => setTab('overdue')} />
        <Stat
          label="To invoice this week"
          dot="bg-warning-500"
          value={s && formatINR(s.dueThisWeek.amount)}
          sub={s && `${s.dueThisWeek.count} milestones`}
          loading={loading}
          active={tab === 'due' && filters.period === 'this_week'}
          onClick={() => {
            setTab('due');
            setFilters((f) => ({ ...f, period: 'this_week' }));
          }}
        />
        <Stat label="Invoiced, awaiting payment" dot="bg-brand-500" value={s && formatINR(s.invoiced.amount)} loading={loading} active={tab === 'invoiced'} onClick={() => setTab('invoiced')}>
          {s && (
            <div className="mt-2 flex flex-col gap-1" aria-label="Invoice ageing">
              {s.ageing.map((b) => (
                <div key={b.key} className="flex items-center gap-2 text-[11px]">
                  <span className="w-16 shrink-0 text-slate-500">{b.label}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <span className={cx('block h-full rounded-full', b.key === '30_plus' ? 'bg-danger-500' : b.key === '16_30' ? 'bg-warning-500' : 'bg-brand-400')} style={{ width: `${(b.amount / ageingMax) * 100}%` }} />
                  </span>
                  <span className={cx('w-14 shrink-0 text-right tabular-nums', b.key === '30_plus' && b.amount ? 'font-medium text-danger-700' : 'text-slate-600')}>{formatINRCompact(b.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </Stat>
        <Stat label="Collected this month" dot="bg-success-500" value={s && formatINR(s.collected.amount)} sub={s && `${s.collected.count} payments`} loading={loading} active={tab === 'paid'} onClick={() => setTab('paid')} />
      </div>

      {flash && (
        <div role="status" className="flex animate-pop items-center gap-2 rounded-xl bg-success-50 px-4 py-2.5 text-[13px] font-medium text-success-800 ring-1 ring-inset ring-success-200">
          <Icon name="check" size={15} /> {flash}
        </div>
      )}

      <section className={cx(surface, 'min-w-0 overflow-hidden', rise(2).className)} style={rise(2).style}>
        {/* Toolbar */}
        <div className="flex flex-col gap-3 p-4 sm:px-5">
          <div className="-mx-1 max-w-full overflow-x-auto px-1">
            <Segmented
              label="Status"
              value={tab}
              onChange={setTab}
              disabled={loading}
              options={[
                { value: 'open', label: 'Open', count: loading ? null : count('open') },
                { value: 'overdue', label: 'Overdue', count: loading ? null : count('overdue'), countTone: 'danger' },
                { value: 'due', label: 'To invoice', count: loading ? null : count('due') },
                { value: 'invoiced', label: 'Invoiced', count: loading ? null : count('invoiced') },
                { value: 'scheduled', label: 'Scheduled', count: loading ? null : count('scheduled') },
                { value: 'paid', label: 'Paid', count: loading ? null : count('paid') },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center">
            <label className="relative col-span-2 md:w-64">
              <span className="sr-only">Search payments</span>
              <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Customer, project or invoice no"
                disabled={loading}
                className="h-9 w-full rounded-lg border-0 bg-white pl-9 pr-3 text-[13px] text-slate-900 shadow-sm ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>
            <Filter label="Due" value={filters.period} defaultValue="any" onChange={(v) => setFilters((f) => ({ ...f, period: v }))} disabled={loading} className="md:w-40">
              {PERIODS.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </Filter>
            <Filter label="Project" value={filters.projectId} onChange={(v) => setFilters((f) => ({ ...f, projectId: v }))} disabled={loading} className="md:w-52">
              <option value="all">All projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.customer.name} · {p.projectNo}</option>
              ))}
            </Filter>
            {!isPM && (
              <Filter label="Project manager" value={filters.managerId} onChange={(v) => setFilters((f) => ({ ...f, managerId: v }))} disabled={loading} className="md:w-40">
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
          <div className="flex flex-wrap items-center gap-2 border-t border-brand-100 bg-brand-50/60 px-4 py-2.5 text-[13px] sm:px-5" role="region" aria-label="Selected milestones">
            <span className="font-medium text-slate-900">
              {selectedRows.length} selected · <span className="tabular-nums">{formatINR(sum(selectedRows, (r) => r.amount))}</span>
            </span>
            <span className="flex-1" />
            {toInvoice.length > 0 && (
              <Button variant="primary" className="!h-8" onClick={() => raise(toInvoice)} disabled={toInvoice.some((r) => pending.has(r.id))}>
                <Icon name="doc" size={14} /> Raise {toInvoice.length} {toInvoice.length === 1 ? 'invoice' : 'invoices'}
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
            {Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-11 w-full" />)}
          </div>
        ) : rows.length === 0 ? (
          <div className="border-t border-slate-100">
            <EmptyState
              icon={tab === 'overdue' ? 'check' : 'rupee'}
              title={tab === 'overdue' ? 'Nothing overdue' : 'No milestones here'}
              message={dirty ? 'Try clearing the filters.' : tab === 'overdue' ? 'Every milestone past its due date has been invoiced.' : 'Try another tab.'}
            >
              {dirty && (
                <Button
                  onClick={() => {
                    setFilters(DEFAULT_FILTERS);
                    setQuery('');
                  }}
                >
                  Clear filters
                </Button>
              )}
            </EmptyState>
          </div>
        ) : (
          <>
            <div className={cx(t.wrap, 'hidden lg:block')}>
              <table className={t.table}>
                <thead>
                  <tr>
                    <th className={cx(t.th, 'w-10 !pr-0')}>
                      <input type="checkbox" checked={allOnPage} onChange={toggleAll} aria-label="Select all on this page" className="h-4 w-4 cursor-pointer rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
                    </th>
                    <th className={t.th}>Milestone</th>
                    <th className={t.th}>Project</th>
                    <th className={t.th}>Due</th>
                    <th className={cx(t.th, '!text-right')}>Amount</th>
                    <th className={t.th}>Status</th>
                    <th className={t.th}>
                      <span className="sr-only">Action</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((r) => (
                    <tr key={r.id} onClick={rowClick(r)} className={cx('group cursor-pointer transition-colors', selected.has(r.id) ? 'bg-brand-50/50' : 'hover:bg-slate-50/80')}>
                      <td className={cx(t.td, '!pr-0')}>
                        <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Select ${r.label} for ${r.project.customer.name}`} className="h-4 w-4 cursor-pointer rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
                      </td>
                      <td className={t.td}>
                        <div className="font-medium text-slate-900">{r.label}</div>
                        <div className={t.sub}>{r.percent}% of contract</div>
                      </td>
                      <td className={t.td}>
                        <div className="max-w-[200px] truncate font-medium text-slate-800 group-hover:text-brand-700">{r.project.customer.name}</div>
                        <div className={t.mono}>{r.project.projectNo}</div>
                      </td>
                      <td className={cx(t.td, 'whitespace-nowrap')}>
                        <DueCell r={r} />
                      </td>
                      <td className={cx(t.td, t.num)}>
                        <AmountCell r={r} />
                      </td>
                      <td className={t.td}>
                        <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                        {r.invoiceNo && <InvoiceLink r={r} onOpen={() => setViewingInvoice(r.id)} className="mt-1" />}
                      </td>
                      <td className={cx(t.td, 'whitespace-nowrap')}>
                        <Actions r={r} canRecord={canRecord} pending={pending.has(r.id)} onRaise={() => raise([r])} onRecord={() => setRecording(r)} onRemind={() => remind(r)} onInvoice={() => setViewingInvoice(r.id)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cards (below lg) */}
            <ul className="divide-y divide-slate-100 border-t border-slate-100 lg:hidden">
              {pageRows.map((r) => (
                <li key={r.id} onClick={rowClick(r)} className={cx('flex cursor-pointer gap-3 px-4 py-3.5', selected.has(r.id) && 'bg-brand-50/50')}>
                  <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Select ${r.label} for ${r.project.customer.name}`} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-slate-900">{r.project.customer.name}</div>
                        <div className="truncate text-xs text-slate-500">
                          {r.label} · {r.project.projectNo}
                        </div>
                      </div>
                      <AmountCell r={r} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                        <DueCell r={r} inline />
                      </div>
                      <Actions r={r} canRecord={canRecord} pending={pending.has(r.id)} onRaise={() => raise([r])} onRecord={() => setRecording(r)} onRemind={() => remind(r)} onInvoice={() => setViewingInvoice(r.id)} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-[13px] sm:px-5">
              <span className="text-slate-500">
                {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, rows.length)} of {rows.length} ·{' '}
                {tab === 'paid' ? 'received' : 'outstanding'}{' '}
                <span className="font-medium tabular-nums text-slate-900">{formatINR(tab === 'paid' ? sum(rows, (r) => r.received) : sum(rows))}</span>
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

      {viewingInvoice && all.find((r) => r.id === viewingInvoice) && (
        <InvoicePanel
          milestone={all.find((r) => r.id === viewingInvoice)}
          company={merged?.company}
          onClose={() => setViewingInvoice(null)}
          onRecordPayment={
            canRecord
              ? () => {
                  setRecording(all.find((r) => r.id === viewingInvoice));
                  setViewingInvoice(null);
                }
              : undefined
          }
        />
      )}
      {recording && <RecordPaymentDialog milestone={recording} onClose={() => setRecording(null)} onSave={saveReceipt} />}
    </div>
  );
}

// ---------------------------------------------------------------------------- parts

function DueCell({ r, inline }) {
  let note = null;
  if (r.status === 'overdue') note = <span className="font-medium text-danger-700">{r.daysOverdue} {r.daysOverdue === 1 ? 'day' : 'days'} late</span>;
  else if (r.status === 'invoiced')
    note = <span className={cx(r.ageDays > 30 ? 'font-medium text-danger-700' : r.ageDays > 15 ? 'text-warning-700' : 'text-slate-500')}>Invoiced {r.ageDays === 0 ? 'today' : `${r.ageDays}d ago`}</span>;
  else if (r.status === 'paid') note = <span className="text-success-700">Paid {r.paidOn ? formatDate(r.paidOn) : ''}</span>;
  else if (r.status === 'scheduled') note = <span className="text-slate-400">When stage is reached</span>;
  if (inline) return <span className="text-xs">{r.status === 'paid' ? note : <>{formatDate(r.dueDate)} · {note ?? 'due'}</>}</span>;
  return (
    <>
      <div className="text-xs text-slate-700">{r.status === 'paid' ? formatDate(r.dueDate) : formatDate(r.dueDate)}</div>
      {note && <div className="mt-0.5 text-[11px]">{note}</div>}
    </>
  );
}

function AmountCell({ r }) {
  const part = r.received > 0 && r.status !== 'paid';
  return (
    <div className="shrink-0 text-right">
      <div className="font-semibold tabular-nums text-slate-900">{formatINR(r.amount)}</div>
      {part && <div className="text-[11px] tabular-nums text-success-700">{formatINR(r.received)} received</div>}
    </div>
  );
}

function Actions({ r, canRecord, pending, onRaise, onRecord, onRemind, onInvoice }) {
  if (r.status === 'due' || r.status === 'overdue') {
    return (
      <Button variant="xs" onClick={onRaise} disabled={pending}>
        {pending ? 'Raising…' : 'Raise invoice'}
      </Button>
    );
  }
  if (r.status === 'invoiced') {
    const reminded = r.remindedOn === new Date().toISOString().slice(0, 10);
    return (
      <div className="flex items-center gap-1">
        {canRecord && (
          <Button variant="xs" onClick={onRecord}>
            Record payment
          </Button>
        )}
        <button
          type="button"
          onClick={onRemind}
          disabled={reminded}
          title={reminded ? 'Reminder sent today' : 'Send payment reminder'}
          aria-label={reminded ? `Reminder sent today to ${r.project.customer.name}` : `Send payment reminder to ${r.project.customer.name}`}
          className={cx('inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-xs font-medium transition', reminded ? 'text-success-700' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800', focusRing)}
        >
          <Icon name={reminded ? 'check' : 'bell'} size={13} />
          <span className={reminded ? '' : 'sr-only xl:not-sr-only'}>{reminded ? 'Reminded' : 'Remind'}</span>
        </button>
      </div>
    );
  }
  if (r.status === 'paid' && r.invoiceNo) {
    return (
      <Button variant="ghost" onClick={onInvoice}>
        <Icon name="doc" size={12} /> View invoice
      </Button>
    );
  }
  return null;
}

/** Invoice number that opens the invoice. */
function InvoiceLink({ r, onOpen, className = '' }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      title="View invoice"
      className={cx('block whitespace-nowrap text-xs tabular-nums text-slate-400 underline decoration-slate-300 underline-offset-2 hover:text-brand-700 hover:decoration-brand-400', focusRing, className)}
    >
      {r.invoiceNo}
    </button>
  );
}

function Stat({ label, dot, value, sub, loading, onClick, active, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(surface, 'min-w-0 px-4 py-3.5 text-left', active && '!ring-2 !ring-brand-500/60', focusRing)}
    >
      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <span className={cx('h-1.5 w-1.5 rounded-full', dot)} />
        {label}
      </div>
      {loading ? <Skeleton className="mt-2 h-6 w-2/3" /> : <div className="mt-1 truncate text-xl font-semibold tracking-tight tabular-nums text-slate-900">{value}</div>}
      {!loading && sub && <div className="mt-0.5 truncate text-xs text-slate-400">{sub}</div>}
      {!loading && children}
    </button>
  );
}

function Filter({ label, value, onChange, children, disabled, className = '', defaultValue = 'all' }) {
  return (
    <label className={cx('min-w-0', className)}>
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} className={cx(control, value !== defaultValue && '!bg-brand-50 !text-brand-700 !ring-brand-200')}>
        {children}
      </select>
    </label>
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
