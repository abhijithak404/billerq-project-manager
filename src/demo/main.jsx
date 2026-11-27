// Demo harness only — not part of the module. Lets you switch role and simulate states.
import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import ProjectDashboard from '../pages/ProjectManager/Dashboard';
import TemplatesSettings from '../pages/ProjectManager/TemplatesSettings';
import ExpensesPage from '../pages/ProjectManager/ExpensesPage';
import ProjectsPage from '../pages/ProjectManager/ProjectsPage';
import PaymentsPage from '../pages/ProjectManager/PaymentsPage';
import ProjectDetailPage from '../pages/ProjectManager/ProjectDetailPage';
import ExpenseCategoriesSettings from '../pages/ProjectManager/ExpenseCategoriesSettings';
import { Icon, cx } from '../pages/ProjectManager/components/ui';
import IndustrySwitcher from '../pages/ProjectManager/components/IndustrySwitcher';
import { DEMO_INDUSTRIES, fetchProjectDashboard } from '../pages/ProjectManager/data/mockProjectDashboard';
import './index.css';
import logoUrl from './assets/billerq-logo.svg';
import markUrl from './assets/billerq-mark.svg';

const ROLES = [
  { value: 'admin', label: 'Admin', user: { id: 'u0', name: 'Anil Kumar' } },
  { value: 'manager', label: 'Manager', user: { id: 'u9', name: 'Meera Krishnan' } },
  { value: 'project_manager', label: 'Project Manager (Arun Menon)', user: { id: 'u1', name: 'Arun Menon' } },
  { value: 'project_manager', label: 'Project Manager (new, no projects)', user: { id: 'u7', name: 'Jithin Paul' }, key: 'pm-new' },
  { value: 'staff', label: 'Staff', user: { id: 's1', name: 'Rahul K' } },
  { value: 'agent', label: 'Agent', user: { id: 's5', name: 'Shibu Joseph' } },
];

function App() {
  const [roleIdx, setRoleIdx] = useState(0);
  const [simulate, setSimulate] = useState('normal');
  const [industryPick, setIndustryPick] = useState('solar');
  const [industryCounts, setIndustryCounts] = useState({});
  // In BillerQ this comes from the company's settings.
  const industries = DEMO_INDUSTRIES[simulate] ?? ['solar', 'ro'];
  const industry = industries.includes(industryPick) ? industryPick : industries[0];
  const [toast, setToast] = useState(null);
  const role = ROLES[roleIdx];

  const fetchDashboard = useCallback((params) => fetchProjectDashboard({ ...params, simulate }), [simulate]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Demo routing: the two Project Manager pages that exist here; anything else is a toast.
  const [page, setPage] = useState('dashboard');
  const [pageQuery, setPageQuery] = useState({});
  const open = (name, query = {}) => {
    setPageQuery(query);
    setPage(name);
    window.scrollTo({ top: 0 });
  };
  const navigate = (path, query = {}) => {
    if (path === '/project-manager/settings/templates') return open('templates', query);
    if (path === '/project-manager/expenses') return open('expenses', query);
    if (path === '/project-manager/projects') return open('projects', query);
    if (path === '/project-manager/payments') return open('payments', query);
    if (path.startsWith('/project-manager/projects/')) return open('project', { ...query, id: path.split('/').pop() });
    if (path === '/project-manager/settings/expense-categories') return open('categories', query);
    if (path === '/project-manager/dashboard') return open('dashboard');
    const qs = new URLSearchParams(query).toString();
    setToast(`Navigate → ${path}${qs ? `?${qs}` : ''}`);
  };

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-slate-200/70 bg-white px-3 py-5 lg:flex">
        <div className="px-2.5 pb-7 pt-1">
          <img src={logoUrl} alt="BillerQ" className="h-8 w-auto" />
        </div>
        <nav className="flex flex-col gap-0.5 text-[13px] font-medium text-slate-600">
          <NavItem icon="grid">Dashboard</NavItem>
          <NavItem icon="users">Leads</NavItem>
          <NavItem icon="doc">Quotations</NavItem>
          <NavItem icon="rupee">Invoices</NavItem>
          <div className="mx-2.5 mb-1.5 mt-6 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Project Manager</div>
          <NavItem icon="grid" active={page === 'dashboard'} onClick={() => open('dashboard')}>Dashboard</NavItem>
          <NavItem icon="folder" active={page === 'projects' || page === 'project'} onClick={() => open('projects')}>Projects</NavItem>
          <NavItem icon="columns">Board</NavItem>
          <NavItem icon="rupee" active={page === 'payments'} onClick={() => open('payments')}>Payments</NavItem>
          <NavItem icon="receipt" active={page === 'expenses' || page === 'categories'} onClick={() => open('expenses')}>Expenses</NavItem>
          <NavItem icon="check">My Tasks</NavItem>
          <NavItem icon="settings" active={page === 'templates'} onClick={() => open('templates')}>Templates</NavItem>
        </nav>
        <div className="mt-auto flex items-center gap-2.5 rounded-lg px-2.5 py-2">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-xs font-semibold text-white">
            {role.user.name.split(' ').map((p) => p[0]).join('')}
          </span>
          <div className="min-w-0 text-xs">
            <div className="truncate font-medium text-slate-900">{role.user.name}</div>
            <div className="truncate text-slate-500">{role.label.replace(/ \(.*\)/, '')}</div>
          </div>
        </div>
      </aside>

      <div className="relative isolate flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-slate-200/70 bg-white/80 px-4 py-2.5 backdrop-blur sm:px-8">
          <img src={markUrl} alt="BillerQ" className="h-8 w-8 lg:hidden" />
          <IndustrySwitcher industries={industries} value={industry} onChange={setIndustryPick} counts={industryCounts} />
          <span aria-hidden="true" className="hidden h-6 w-px bg-slate-200 md:block" />
          <div className="hidden h-9 w-72 items-center gap-2 rounded-lg bg-slate-100 px-3 text-[13px] text-slate-400 md:flex">
            <Icon name="search" size={15} /> Search projects, customers…
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2 text-xs text-slate-500 [&_select]:h-8 [&_select]:rounded-lg [&_select]:border-0 [&_select]:bg-slate-100 [&_select]:px-2.5 [&_select]:appearance-none [&_select]:bg-select-chevron [&_select]:bg-no-repeat [&_select]:bg-[length:14px_14px] [&_select]:bg-[position:right_8px_center] [&_select]:pr-8 [&_select]:text-xs [&_select]:font-medium [&_select]:text-slate-700">
            <span className="rounded-md bg-warning-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-warning-800">Demo</span>
            <select aria-label="Demo role" value={roleIdx} onChange={(e) => setRoleIdx(Number(e.target.value))}>
              {ROLES.map((r, i) => <option key={r.key ?? r.label} value={i}>{r.label}</option>)}
            </select>
            <select aria-label="Demo data" value={simulate} onChange={(e) => setSimulate(e.target.value)}>
              <option value="normal">Normal (25 projects)</option>
              <option value="slow">Slow load (skeletons)</option>
              <option value="empty">No projects</option>
              <option value="solar_only">Solar-only company</option>
              <option value="water_only">Water-only company</option>
              <option value="disabled">Add-on not active</option>
              <option value="error">API error</option>
            </select>
            <span className="ml-1 hidden h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 sm:grid">
              <Icon name="bell" size={17} />
            </span>
          </div>
        </div>

        <main className="relative mx-auto w-full min-w-0 max-w-[1440px] px-4 pb-12 pt-6 sm:px-8 sm:pt-8">
          {page === 'templates' ? (
            <TemplatesSettings key={`${roleIdx}-${industry}`} industry={industry} role={role.value} onNavigate={navigate} />
          ) : page === 'payments' ? (
            <PaymentsPage
              key={`${roleIdx}-${simulate}-${industry}-${JSON.stringify(pageQuery)}`}
              role={role.value}
              industry={industry}
              currentUser={role.user}
              initialQuery={pageQuery}
              fetchDashboard={fetchDashboard}
              onNavigate={navigate}
              onRaiseInvoice={() => new Promise((r) => setTimeout(r, 400))}
              onRecordPayment={(m, receipt) => setToast(`Payment of ₹${receipt.amount.toLocaleString('en-IN')} recorded`)}
              onSendReminder={(m) => setToast(`Reminder sent to ${m.project.customer.name}`)}
            />
          ) : page === 'projects' ? (
            <ProjectsPage
              key={`${roleIdx}-${simulate}-${industry}-${JSON.stringify(pageQuery)}`}
              role={role.value}
              industry={industry}
              currentUser={role.user}
              initialQuery={pageQuery}
              fetchDashboard={fetchDashboard}
              onNavigate={navigate}
              onProjectCreated={({ project }) => setToast(`Created ${project.projectNo} · ${project.customer.name}`)}
            />
          ) : page === 'project' ? (
            <ProjectDetailPage
              key={`${roleIdx}-${simulate}-${pageQuery.id}-${pageQuery.tab ?? ''}`}
              projectId={pageQuery.id}
              initialTab={pageQuery.tab}
              role={role.value}
              currentUser={role.user}
              fetchDashboard={fetchDashboard}
              onNavigate={navigate}
              onRaiseInvoice={(m) => new Promise((r) => setTimeout(() => { setToast(`Invoice raised for ${m.label}`); r(); }, 600))}
              onRecordPayment={(m, receipt) => setToast(`Payment of ₹${receipt.amount.toLocaleString('en-IN')} recorded`)}
              onUploadDocument={(st) => setToast(`Open BillerQ upload for ${st.label}`)}
              onTaskChange={(t, patch) => setToast(patch.status === 'done' ? `Done: ${t.title}` : patch.status === 'open' ? `Reopened: ${t.title}` : `Updated: ${t.title}`)}
              onTaskAdded={(t) => setToast(`Task added: ${t.title}`)}
              onGenerateForm={(type) => setToast(`Generate ${type.replace('_', ' ')}`)}
              onAddExpense={(e) => setToast(`Expense saved: ₹${e.amount.toLocaleString('en-IN')} · ${e.description}`)}
              onApproveExpense={(e) => setToast(`Approved: ${e.description ?? 'expenses'}`)}
              onEditExpense={(e) => setToast(`Saved changes to ${e.description}`)}
              onRemoveExpense={(e, mode) => setToast(mode === 'delete' ? `Deleted: ${e.description}` : `Cancelled: ${e.description}`)}
              onAttachBill={(e, bill) => setToast(`Bill attached: ${bill.name}`)}
            />
          ) : page === 'categories' ? (
            <ExpenseCategoriesSettings key={roleIdx} role={role.value} fetchDashboard={fetchDashboard} onNavigate={navigate} />
          ) : page === 'expenses' ? (
            <ExpensesPage
              key={`${roleIdx}-${simulate}-${industry}-${JSON.stringify(pageQuery)}`}
              role={role.value}
              industry={industry}
              currentUser={role.user}
              fetchDashboard={fetchDashboard}
              onNavigate={navigate}
              initialTab={pageQuery.tab}
              initialPeriod={pageQuery.period}
              initialProjectId={pageQuery.projectId}
              onAddExpense={(e) => setToast(`Expense saved: ₹${e.amount.toLocaleString('en-IN')} · ${e.description}`)}
              onApproveExpense={(e) => setToast(Array.isArray(e) ? `Approved ${e.filter((x) => x.status === 'pending').length} expenses` : `Approved: ${e.description}`)}
              onAttachBill={(e, bill) => setToast(`Bill attached: ${bill.name}`)}
              onEditExpense={(e, changes) => setToast(`Saved changes to ${e.description}`)}
              onRemoveExpense={(e, mode) => setToast(mode === 'delete' ? `Deleted: ${e.description}` : `Cancelled: ${e.description}`)}
            />
          ) : (
          <ProjectDashboard
            key={`${roleIdx}-${simulate}`}
            role={role.value}
            industry={industry}
            onIndustryCounts={setIndustryCounts}
            currentUser={role.user}
            fetchDashboard={fetchDashboard}
            onNavigate={navigate}
            onRaiseInvoice={(m) => new Promise((r) => setTimeout(() => { setToast(`Invoice raised for ${m.label}`); r(); }, 600))}
            onAddExpense={(e) => setToast(`Expense saved: ₹${e.amount.toLocaleString('en-IN')} · ${e.description}`)}
            onApproveExpense={(e) => setToast(`Approved: ${e.description}`)}
            onEditExpense={(e, changes) => setToast(`Saved changes to ${e.description}`)}
            onRemoveExpense={(e, mode) => setToast(mode === 'delete' ? `Deleted: ${e.description}` : `Cancelled: ${e.description}`)}
            onAttachBill={(e, bill) => setToast(`Bill attached: ${bill.name}`)}
            onProjectCreated={({ project }) => setToast(`Created ${project.projectNo} · ${project.customer.name}`)}
          />
          )}
        </main>
      </div>
      {toast && <div className="fixed bottom-5 left-1/2 max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-3 text-[13px] font-medium text-white shadow-xl shadow-slate-900/20" role="status">{toast}</div>}
    </div>
  );
}

function NavItem({ icon, active, children, onClick }) {
  return (
    <a
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      className={cx(
        onClick ? 'cursor-pointer' : 'cursor-default',
        'relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 transition',
        active
          ? 'bg-brand-50 font-semibold text-brand-700 before:absolute before:-left-3 before:top-2 before:bottom-2 before:w-1 before:rounded-r-full before:bg-brand-600'
          : 'hover:translate-x-0.5 hover:bg-slate-50 hover:text-slate-900',
      )}
    >
      <Icon name={icon} size={17} className={active ? 'text-brand-600' : 'text-slate-400 transition-colors group-hover:text-slate-600'} />
      {children}
    </a>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
