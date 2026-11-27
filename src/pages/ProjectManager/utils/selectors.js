// Pure functions that turn the API payload into what each widget renders.
// Kept separate from the page so they can be unit-tested or moved server-side.
import { categoryStore } from '../data/expenseCategories';
import { INDUSTRIES, KSEB_FORMS, STAGES } from '../data/stages';
import {
  addDays,
  diffDays,
  endOfWeek,
  parseDate,
  startOfMonth,
  startOfWeek,
  startOfYear,
  today as getToday,
} from './date';

export const DASHBOARD_ROLES = ['admin', 'manager', 'project_manager'];
/** Roles that approve project expenses. */
export const APPROVE_ROLES = ['admin', 'manager'];
/** Roles that can convert quotations and see the company-wide pipeline. */
export const CONVERT_ROLES = ['admin', 'manager'];

/** Admin/Manager see everything; a Project Manager sees only the projects they manage. */
export function scopeProjects(projects, role, userId) {
  if (role === 'project_manager') return projects.filter((p) => p.managerId === userId);
  if (DASHBOARD_ROLES.includes(role)) return projects;
  return [];
}

export const DATE_RANGES = [
  { value: 'all', label: 'All time' },
  { value: 'this_month', label: 'This month' },
  { value: 'last_30', label: 'Last 30 days' },
  { value: 'last_90', label: 'Last 90 days' },
  { value: 'this_year', label: 'This year' },
  { value: 'custom', label: 'Custom range' },
];

export function resolveDateRange({ dateRange, from, to }, now = getToday()) {
  switch (dateRange) {
    case 'this_month':
      return [startOfMonth(now), now];
    case 'last_30':
      return [addDays(now, -29), now];
    case 'last_90':
      return [addDays(now, -89), now];
    case 'this_year':
      return [startOfYear(now), now];
    case 'custom':
      return [from ? parseDate(from) : null, to ? parseDate(to) : null];
    default:
      return [null, null];
  }
}

/** Industries the company runs, falling back to both. */
export const companyIndustriesOf = (data) => data?.company?.industries ?? Object.keys(INDUSTRIES);

/** The dashboard always shows one industry: the selected one if the company has it, else its first. */
export const resolveIndustry = (data, wanted) => {
  const list = companyIndustriesOf(data);
  return list.includes(wanted) ? wanted : list[0];
};

/** Active project counts per industry for the industry tabs (role scope, no other filters). */
export function industryCounts(data, { role, userId }) {
  const scoped = scopeProjects(data.projects, role, userId);
  return Object.fromEntries(
    companyIndustriesOf(data).map((ind) => [ind, scoped.filter((p) => p.industry === ind && p.status === 'active').length]),
  );
}

/** Date range filters on project start date. */
export function applyFilters(projects, filters, now = getToday()) {
  const [from, to] = resolveDateRange(filters, now);
  return projects.filter((p) => {
    if (filters.industry !== 'all' && p.industry !== filters.industry) return false;
    if (filters.managerId !== 'all' && p.managerId !== filters.managerId) return false;
    if (filters.area !== 'all' && p.area !== filters.area) return false;
    const started = parseDate(p.startedOn);
    if (from && started < from) return false;
    if (to && started > to) return false;
    return true;
  });
}

const isOverdue = (stage, now) => stage.status !== 'completed' && parseDate(stage.dueDate) < now;

export function effectiveStageStatus(stage, now = getToday()) {
  return isOverdue(stage, now) ? 'delayed' : stage.status;
}

export function projectDelay(project, now = getToday()) {
  if (project.status !== 'active') return { overdueStages: 0, daysOverdue: 0 };
  const overdue = project.stages.filter((s) => isOverdue(s, now));
  const daysOverdue = overdue.reduce((max, s) => Math.max(max, diffDays(now, s.dueDate)), 0);
  return { overdueStages: overdue.length, daysOverdue };
}

export function milestoneStatus(m, now = getToday()) {
  if (m.invoiceStatus === 'paid') return 'paid';
  if (m.invoiceStatus === 'scheduled') return 'scheduled';
  if (m.invoiceStatus === 'invoiced') return 'invoiced';
  return parseDate(m.dueDate) < now ? 'overdue' : 'due';
}

const sum = (rows, fn) => rows.reduce((acc, r) => acc + fn(r), 0);
const avg = (nums) => (nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null);

export const EXPENSE_PERIODS = [
  { value: 'this_month', label: 'This month' },
  { value: 'last_30', label: '30 days' },
  { value: 'all', label: 'All time' },
];

function periodRange(period, now) {
  if (period === 'this_month') {
    const start = startOfMonth(now);
    const prevStart = startOfMonth(addDays(start, -1));
    return { start, end: now, prev: [prevStart, addDays(prevStart, diffDays(now, start))], prevLabel: 'same days last month' };
  }
  if (period === 'last_30') return { start: addDays(now, -29), end: now, prev: [addDays(now, -59), addDays(now, -30)], prevLabel: 'previous 30 days' };
  return { start: null, end: now, prev: null };
}

/** Latest first: by expense date, then most recently logged (`createdAt`), then largest. */
const byNewest = (a, b) =>
  parseDate(b.date) - parseDate(a.date) || (b.createdAt ?? 0) - (a.createdAt ?? 0) || b.amount - a.amount;

/** Expenses grouped by category, largest first, with each category's share. */
export function byCategory(rows) {
  const total = sum(rows, (e) => e.amount);
  return categoryStore.list().map((c) => {
    const items = rows.filter((e) => e.category === c.key);
    const amount = sum(items, (e) => e.amount);
    return { ...c, amount, count: items.length, pct: total ? (amount / total) * 100 : 0 };
  })
    .filter((c) => c.count > 0)
    .sort((a, b) => b.amount - a.amount);
}

/** Overview of project expenses for the visible projects over a period. */
export function expenseOverview(expenses = [], projectsById, usersById, period = 'this_month', now = getToday()) {
  const { start, end, prev, prevLabel } = periodRange(period, now);
  const inRange = (e, a, b) => {
    const d = parseDate(e.date);
    return (!a || d >= a) && d <= b;
  };
  const mine = expenses.filter((e) => projectsById[e.projectId]);
  const rows = mine
    .filter((e) => inRange(e, start, end))
    .map((e) => ({ ...e, project: projectsById[e.projectId], payer: usersById[e.paidBy] }))
    .sort(byNewest);
  const total = sum(rows, (e) => e.amount);
  const prevTotal = prev ? sum(mine.filter((e) => inRange(e, prev[0], prev[1])), (e) => e.amount) : null;

  const perProject = {};
  rows.forEach((e) => {
    perProject[e.projectId] = (perProject[e.projectId] ?? 0) + e.amount;
  });
  const topProjects = Object.entries(perProject)
    .map(([id, amount]) => ({ project: projectsById[id], amount, pctOfContract: (amount / projectsById[id].contractValue) * 100 }))
    .sort((a, b) => b.amount - a.amount);

  const pending = rows.filter((e) => e.status === 'pending');
  const noBill = rows.filter((e) => !e.billAttached);
  const small = rows.filter((e) => e.amount < 500);
  return {
    period,
    total,
    count: rows.length,
    prevTotal,
    prevLabel,
    change: prevTotal ? ((total - prevTotal) / prevTotal) * 100 : null,
    categories: byCategory(rows),
    topProjects,
    projectCount: topProjects.length,
    pending: { count: pending.length, amount: sum(pending, (e) => e.amount) },
    noBill: { count: noBill.length, amount: sum(noBill, (e) => e.amount) },
    small: { count: small.length, amount: sum(small, (e) => e.amount) },
    recent: rows.slice(0, 6),
    pendingRows: pending,
  };
}

/** A task counts as live once its stage has started (tasks without a stage always do). */
export function stageStarted(project, task) {
  if (!task.stageKey) return true;
  const st = project?.stages.find((x) => x.key === task.stageKey);
  return !st || Boolean(st.startedOn);
}

export function buildDashboard(data, filters, { role, userId }, now = getToday()) {
  const usersById = Object.fromEntries(data.users.map((u) => [u.id, u]));
  const companyIndustries = companyIndustriesOf(data);
  const industry = resolveIndustry(data, filters.industry);
  filters = { ...filters, industry };
  const scoped = scopeProjects(data.projects, role, userId).filter((p) => p.industry === industry);
  const projects = applyFilters(scoped, filters, now);
  const projectsById = Object.fromEntries(projects.map((p) => [p.id, p]));
  const monthStart = startOfMonth(now);
  const weekStart = startOfWeek(now);
  const weekEnd = endOfWeek(now);
  const stageOf = (p, key) => p.stages.find((s) => s.key === key);

  const active = projects.filter((p) => p.status === 'active');
  const withDelay = active.map((p) => ({ project: p, ...projectDelay(p, now) }));
  const delayed = withDelay.filter((d) => d.overdueStages > 0).sort((a, b) => b.daysOverdue - a.daysOverdue);
  const delayedIds = new Set(delayed.map((d) => d.project.id));

  // ---------------------------------------------------------------- payments: "to collect this week"
  // (utils/terms.js): overdue, to invoice or awaiting payment, due up to this Sunday. Same set as
  // the Payments page's Open tab filtered to "Due this week".
  const outstandingOf = (m) => Math.max(0, m.amount - sum(m.receipts ?? [], (r) => r.amount));
  const payments = data.milestones
    .filter((m) => projectsById[m.projectId] && m.invoiceStatus !== 'paid' && m.invoiceStatus !== 'scheduled')
    .filter((m) => parseDate(m.dueDate) <= weekEnd)
    .map((m) => ({ ...m, project: projectsById[m.projectId], status: milestoneStatus(m, now), outstanding: outstandingOf(m) }))
    .sort((a, b) => parseDate(a.dueDate) - parseDate(b.dueDate));

  const completedThisMonth = projects.filter(
    (p) => p.status === 'completed' && p.handedOverOn && parseDate(p.handedOverOn) >= monthStart,
  );

  // ---------------------------------------------------------------- stages: count + time spent
  const stageGroups = [industry].map((ind) => ({
    industry: ind,
    label: INDUSTRIES[ind].label,
    stages: STAGES[ind].map((s) => {
      const here = active.filter((p) => p.industry === ind && p.currentStage === s.key);
      const durations = projects
        .filter((p) => p.industry === ind)
        .map((p) => stageOf(p, s.key))
        .filter((st) => st?.status === 'completed' && st.startedOn && st.completedOn)
        .map((st) => diffDays(st.completedOn, st.startedOn));
      const avgDays = avg(durations);
      return {
        key: s.key,
        label: s.label,
        count: here.length,
        delayed: here.filter((p) => delayedIds.has(p.id)).length,
        plannedDays: s.days,
        avgDays: avgDays == null ? null : Math.round(avgDays * 10) / 10,
        samples: durations.length,
      };
    }),
  }));

  const stageStatus = { not_started: 0, in_progress: 0, completed: 0, delayed: 0 };
  active.forEach((p) => p.stages.forEach((s) => {
    stageStatus[effectiveStageStatus(s, now)] += 1;
  }));

  // ---------------------------------------------------------------- tasks
  const withRefs = (t) => ({ ...t, project: projectsById[t.projectId], assignee: usersById[t.assigneeId] });
  const openTasks = data.tasks.filter((t) => projectsById[t.projectId] && t.status !== 'done' && stageStarted(projectsById[t.projectId], t));
  const horizon = addDays(now, 6);
  const byDue = (a, b) => parseDate(a.dueDate) - parseDate(b.dueDate);
  const upcomingTasks = openTasks
    .filter((t) => parseDate(t.dueDate) >= now && parseDate(t.dueDate) <= horizon)
    .sort(byDue)
    .map(withRefs);
  const overdueTasks = openTasks
    .filter((t) => parseDate(t.dueDate) < now)
    .sort(byDue)
    .map((t) => ({ ...withRefs(t), daysLate: diffDays(now, t.dueDate) }));

  // ---------------------------------------------------------------- activity
  const activity = data.activity
    .filter((a) => projectsById[a.projectId])
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 10)
    .map((a) => ({ ...a, project: projectsById[a.projectId], user: usersById[a.userId] }));

  // ---------------------------------------------------------------- Electricity Board paperwork (solar)
  const showKseb = industry === 'solar';
  const forms = (data.forms ?? []).filter((f) => projectsById[f.projectId]);
  const ksebSummary = Object.entries(KSEB_FORMS).map(([type, meta]) => {
    const rows = forms.filter((f) => f.type === type);
    return {
      type,
      ...meta,
      toGenerate: rows.filter((f) => f.status === 'to_generate').length,
      awaiting: rows.filter((f) => f.status === 'awaiting').length,
      approved: rows.filter((f) => f.status === 'approved').length,
    };
  });
  const ksebActions = forms
    .filter((f) => f.status !== 'approved')
    .map((f) => ({
      ...f,
      project: projectsById[f.projectId],
      form: KSEB_FORMS[f.type],
      waitingDays: f.generatedOn ? diffDays(now, f.generatedOn) : null,
    }))
    .sort((a, b) => (a.status === b.status ? (b.waitingDays ?? 0) - (a.waitingDays ?? 0) : a.status === 'to_generate' ? -1 : 1));

  // ---------------------------------------------------------------- required documents
  const missingDocs = projects
    .flatMap((p) =>
      p.stages
        .filter((s) => s.status === 'completed')
        .flatMap((s) =>
          (s.documents ?? [])
            .filter((d) => !d.uploaded)
            .map((d) => ({ id: `${p.id}:${s.key}:${d.label}`, project: p, stageKey: s.key, stageLabel: s.label, docLabel: d.label, closedOn: s.completedOn })),
        ),
    )
    .sort((a, b) => parseDate(b.closedOn) - parseDate(a.closedOn));

  // ---------------------------------------------------------------- handover
  const readyForHandover = active
    .filter((p) => {
      const last = p.stages[p.stages.length - 1].key; // projects can skip or add stages
      return p.currentStage === last;
    })
    .map((p) => {
      const st = stageOf(p, p.currentStage);
      const docs = st.documents ?? [];
      return {
        project: p,
        daysInStage: diffDays(now, st.startedOn),
        docsReady: docs.filter((d) => d.uploaded).length,
        docsTotal: docs.length,
        openTasks: openTasks.filter((t) => t.projectId === p.id).length,
      };
    });
  const recentHandovers = projects
    .filter((p) => p.status === 'completed' && p.handover)
    .sort((a, b) => parseDate(b.handedOverOn) - parseDate(a.handedOverOn))
    .slice(0, 3);

  // ---------------------------------------------------------------- quotations to convert
  const canConvert = CONVERT_ROLES.includes(role);
  const quotations = canConvert
    ? (data.quotations ?? [])
        .filter((q) => q.industry === industry)
        .filter((q) => filters.area === 'all' || q.area === filters.area)
        .map((q) => ({ ...q, waitingDays: diffDays(now, q.acceptedOn), preparedByUser: usersById[q.preparedBy] }))
        .sort((a, b) => b.waitingDays - a.waitingDays)
    : null;

  const startedThisMonth = projects.filter((p) => parseDate(p.startedOn) >= monthStart);

  // Series for the KPI mini charts.
  const WEEKS = 8;
  const weekEnds = Array.from({ length: WEEKS }, (_, i) => addDays(weekEnd, -7 * (WEEKS - 1 - i)));
  const activeAt = (d) =>
    projects.filter((p) => parseDate(p.startedOn) <= d && (!p.handedOverOn || parseDate(p.handedOverOn) > d)).length;
  const activeSeries = weekEnds.map((d) => activeAt(d < now ? d : now));
  const closedDates = projects.flatMap((p) => p.stages.filter((st) => st.completedOn).map((st) => parseDate(st.completedOn)));
  const closedPerWeek = weekEnds.map((d) => closedDates.filter((c) => c <= d && c > addDays(d, -7)).length);
  const paymentsByDay = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekStart, i);
    return sum(payments.filter((m) => diffDays(m.dueDate, d) === 0), (m) => m.amount);
  });
  const expenses = expenseOverview(data.expenses, projectsById, usersById, filters.expensePeriod ?? 'this_month', now);
  const allPending = (data.expenses ?? []).filter((e) => projectsById[e.projectId] && e.status === 'pending').length;
  const completedDurations = completedThisMonth.map((p) => diffDays(p.handedOverOn, p.startedOn));
  const overduePayments = payments.filter((m) => m.status === 'overdue');

  return {
    hasAnyProjects: scoped.length > 0,
    filteredCount: projects.length,
    companyIndustries,
    industry,
    trends: {
      activeSeries,
      activeDelta: activeSeries[WEEKS - 1] - activeSeries[WEEKS - 5],
      closedPerWeek,
      delayedDays: delayed.map((d) => d.daysOverdue).slice(0, 10),
      paymentsByDay,
      todayIndex: diffDays(now, weekStart),
    },
    summary: {
      active: {
        count: active.length,
        startedThisMonth: startedThisMonth.length,
        fromQuotation: startedThisMonth.filter((p) => p.source === 'quotation').length,
        manual: startedThisMonth.filter((p) => p.source === 'manual').length,
        value: sum(active, (p) => p.contractValue),
      },
      delayed: {
        count: delayed.length,
        stagesOverdue: sum(delayed, (d) => d.overdueStages),
        longest: delayed[0]?.daysOverdue ?? 0,
      },
      payments: {
        total: sum(payments, (m) => m.outstanding),
        count: payments.length,
        overdueAmount: sum(overduePayments, (m) => m.outstanding),
        overdueCount: overduePayments.length,
      },
      completedThisMonth: {
        count: completedThisMonth.length,
        avgDays: completedDurations.length ? Math.round(avg(completedDurations)) : null,
      },
    },
    attention: {
      quotations: quotations?.length ?? null,
      formsToGenerate: showKseb ? ksebActions.filter((f) => f.status === 'to_generate').length : null,
      missingDocs: missingDocs.length,
      readyForHandover: readyForHandover.length,
      overdueTasks: overdueTasks.length,
      invoicesToRaise: payments.filter((m) => m.invoiceStatus === 'not_invoiced').length,
      expensesToApprove: APPROVE_ROLES.includes(role) ? allPending : null,
    },
    expenses,
    stageGroups,
    stageStatus,
    activeCount: active.length,
    delayedRows: delayed.map((d) => ({
      ...d,
      stageLabel: stageOf(d.project, d.project.currentStage)?.label,
      manager: usersById[d.project.managerId],
    })),
    payments,
    upcomingTasks,
    overdueTasks,
    activity,
    kseb: showKseb ? { summary: ksebSummary, actions: ksebActions } : null,
    missingDocs,
    handover: { ready: readyForHandover, recent: recentHandovers },
    quotations,
  };
}

// ---------------------------------------------------------------------------
// Single-project view
// ---------------------------------------------------------------------------

/** Projects for the switcher: current industry, role-scoped, with a status for each. */
export function projectOptions(data, industry, { role, userId }, now = getToday()) {
  return scopeProjects(data.projects, role, userId)
    .filter((p) => p.industry === industry)
    .map((p) => {
      const { daysOverdue } = projectDelay(p, now);
      const stage = p.stages.find((x) => x.key === p.currentStage);
      return {
        id: p.id,
        projectNo: p.projectNo,
        customer: p.customer.name,
        area: p.area,
        capacity: p.capacity,
        stageLabel: stage?.label ?? 'Handed over',
        status: p.status === 'completed' ? 'completed' : daysOverdue > 0 ? 'delayed' : 'on_track',
        daysOverdue,
      };
    })
    .sort((a, b) => {
      const rank = { delayed: 0, on_track: 1, completed: 2 };
      return rank[a.status] - rank[b.status] || b.daysOverdue - a.daysOverdue || a.projectNo.localeCompare(b.projectNo);
    });
}

/** Everything the dashboard shows for one project. Returns null if the project is not visible to this user. */
export function buildProjectView(data, projectId, { role, userId }, now = getToday()) {
  const project = scopeProjects(data.projects, role, userId).find((p) => p.id === projectId);
  if (!project) return null;
  const usersById = Object.fromEntries(data.users.map((u) => [u.id, u]));
  const { overdueStages, daysOverdue } = projectDelay(project, now);
  const defs = STAGES[project.industry];

  const stages = project.stages.map((st, i) => {
    const status = effectiveStageStatus(st, now);
    const planned = st.plannedDays ?? defs.find((d) => d.key === st.key)?.days ?? null;
    const actual =
      st.status === 'completed' ? diffDays(st.completedOn, st.startedOn) : st.status === 'in_progress' ? diffDays(now, st.startedOn) : null;
    const docs = st.documents ?? [];
    return {
      ...st,
      index: i,
      status,
      plannedDays: planned,
      actualDays: actual,
      overdueBy: status === 'delayed' ? diffDays(now, st.dueDate) : 0,
      docsUploaded: docs.filter((d) => d.uploaded).length,
      docsTotal: docs.length,
    };
  });
  const completedCount = stages.filter((s) => s.status === 'completed').length;
  const current = stages.find((s) => s.key === project.currentStage) ?? null;

  const milestones = data.milestones
    .filter((m) => m.projectId === project.id)
    .map((m) => ({ ...m, status: milestoneStatus(m, now) }))
    .sort((a, b) => parseDate(a.dueDate) - parseDate(b.dueDate));
  // Money in: receipts recorded against each milestone (part payments included).
  const receivedOf = (m) => (m.receipts?.length ? sum(m.receipts, (x) => x.amount) : m.status === 'paid' ? m.amount : 0);
  const received = sum(milestones, receivedOf);
  const invoiced = sum(milestones.filter((m) => m.status === 'invoiced'), (m) => m.amount - receivedOf(m));
  const nextDue = milestones.find((m) => m.status !== 'paid');

  const tasks = data.tasks
    .filter((t) => t.projectId === project.id && t.status !== 'done' && stageStarted(project, t))
    .sort((a, b) => parseDate(a.dueDate) - parseDate(b.dueDate))
    .map((t) => ({
      ...t,
      project,
      assignee: usersById[t.assigneeId],
      daysLate: parseDate(t.dueDate) < now ? diffDays(now, t.dueDate) : 0,
    }));

  // Every task on each stage (done or not), for the expandable stage timeline.
  const stageTasks = Object.fromEntries(project.stages.map((st) => [st.key, []]));
  data.tasks
    .filter((t) => t.projectId === project.id && stageTasks[t.stageKey])
    .forEach((t) => {
      const started = stageStarted(project, t);
      stageTasks[t.stageKey].push({
        ...t,
        assignee: usersById[t.assigneeId],
        taskStatus: t.status === 'done' ? 'done' : started ? 'ongoing' : 'not_started',
        daysLate: t.status !== 'done' && started && parseDate(t.dueDate) < now ? diffDays(now, t.dueDate) : 0,
      });
    });
  // Done first (in the order they were done), then open by due date.
  Object.values(stageTasks).forEach((list) =>
    list.sort((a, b) => (a.status === 'done') === (b.status === 'done') ? parseDate(a.dueDate) - parseDate(b.dueDate) || (a.createdAt ?? 0) - (b.createdAt ?? 0) : a.status === 'done' ? -1 : 1),
  );

  const forms =
    project.industry === 'solar'
      ? Object.entries(KSEB_FORMS).map(([type, meta]) => {
          const f = (data.forms ?? []).find((x) => x.projectId === project.id && x.type === type);
          return { type, ...meta, status: f?.status ?? 'not_due', generatedOn: f?.generatedOn ?? null, approvedOn: f?.approvedOn ?? null };
        })
      : null;

  const projectExpenses = (data.expenses ?? [])
    .filter((e) => e.projectId === project.id)
    .map((e) => ({ ...e, payer: usersById[e.paidBy], stage: null }))
    .sort(byNewest);
  const spent = sum(projectExpenses, (e) => e.amount);
  const pendingExp = projectExpenses.filter((e) => e.status === 'pending');
  const expenseSummary = {
    rows: projectExpenses,
    total: spent,
    pctOfContract: (spent / project.contractValue) * 100,
    categories: byCategory(projectExpenses),
    pending: { count: pendingExp.length, amount: sum(pendingExp, (e) => e.amount) },
    noBill: projectExpenses.filter((e) => !e.billAttached).length,
    thisMonth: sum(projectExpenses.filter((e) => parseDate(e.date) >= startOfMonth(now)), (e) => e.amount),
  };

  // The activity log, plus stage history so every project has a timeline even before
  // the log has entries (the real project_activity_log records these events itself).
  const at = (iso, h) => new Date(`${iso}T${String(h).padStart(2, '0')}:00:00`).toISOString();
  const derived = [
    {
      id: `d-${project.id}-created`,
      type: project.source === 'quotation' ? 'quotation_converted' : 'project_created',
      message: project.source === 'quotation' ? `Project created from quotation ${project.quotationNo}` : 'New project created',
      userId: project.managerId,
      at: at(project.startedOn, 10),
    },
    ...stages
      .filter((st) => st.status === 'completed')
      .map((st) => ({ id: `d-${project.id}-${st.key}`, type: 'stage_moved', message: `Completed ${st.label}`, userId: project.managerId, at: at(st.completedOn, 17) })),
  ];
  const logged = data.activity.filter((a) => a.projectId === project.id);
  const loggedCreation = logged.some((a) => a.type === 'project_created' || a.type === 'quotation_converted');
  const activity = [...logged, ...derived.filter((d) => !(loggedCreation && d.id.endsWith('-created')))]
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .map((a) => ({ ...a, project, user: usersById[a.userId] }));

  return {
    project,
    manager: usersById[project.managerId],
    status: project.status === 'completed' ? 'completed' : overdueStages ? 'delayed' : 'on_track',
    daysOverdue,
    overdueStages,
    stages,
    current,
    progress: { done: completedCount, total: stages.length, pct: Math.round((completedCount / stages.length) * 100) },
    daysRunning: diffDays(project.handedOverOn ?? now, project.startedOn),
    payments: { milestones, received, invoiced, outstanding: project.contractValue - received, nextDue },
    tasks,
    stageTasks,
    overdueTasks: tasks.filter((t) => t.daysLate > 0).length,
    missingDocs: stages.filter((s) => s.status === 'completed').reduce((n, s) => n + (s.docsTotal - s.docsUploaded), 0),
    expenses: expenseSummary,
    forms,
    activity,
  };
}

/**
 * One summary row per project the user can see in an industry, for the Projects list.
 * Reuses buildProjectView so the list and the project page always agree.
 */
export function projectRows(data, industry, { role, userId }, now = getToday()) {
  return scopeProjects(data.projects, role, userId)
    .filter((p) => p.industry === industry)
    .map((p) => {
      const v = buildProjectView(data, p.id, { role, userId }, now);
      return {
        id: p.id,
        project: p,
        manager: v.manager,
        status: v.status,
        daysOverdue: v.daysOverdue,
        current: v.current,
        progress: v.progress,
        received: v.payments.received,
        receivedPct: Math.round((v.payments.received / p.contractValue) * 100),
        nextDue: v.payments.nextDue ? { ...v.payments.nextDue } : null,
        missingDocs: v.missingDocs,
        overdueTasks: v.overdueTasks,
        openTasks: v.tasks.length,
        // Expected handover: due date of the last stage.
        handoverDue: v.stages[v.stages.length - 1]?.dueDate ?? null,
      };
    });
}

/** Ageing buckets for unpaid invoices, by days since the invoice went out. */
export const AGEING = [
  { key: '0_15', label: '0–15 days', test: (d) => d <= 15 },
  { key: '16_30', label: '16–30 days', test: (d) => d > 15 && d <= 30 },
  { key: '30_plus', label: '30+ days', test: (d) => d > 30 },
];

/**
 * Every payment milestone on the projects a user can see in an industry, for the Payments
 * page, plus the summary strip (overdue, due this week, invoiced and ageing, collected).
 */
export function paymentRows(data, industry, { role, userId }, now = getToday()) {
  const projects = scopeProjects(data.projects, role, userId).filter((p) => p.industry === industry);
  const byId = Object.fromEntries(projects.map((p) => [p.id, p]));
  const usersById = Object.fromEntries(data.users.map((u) => [u.id, u]));
  const weekEnd = endOfWeek(now);
  const monthStart = startOfMonth(now);

  const rows = data.milestones
    .filter((m) => byId[m.projectId])
    .map((m) => {
      const project = byId[m.projectId];
      const status = milestoneStatus(m, now);
      const received = sum(m.receipts ?? [], (r) => r.amount);
      return {
        ...m,
        project,
        manager: usersById[project.managerId],
        status,
        received,
        outstanding: Math.max(0, m.amount - received),
        daysOverdue: status === 'overdue' ? diffDays(now, m.dueDate) : 0,
        // Days an invoice has been waiting for payment.
        ageDays: status === 'invoiced' && m.invoicedOn ? Math.max(0, diffDays(now, m.invoicedOn)) : null,
        dueThisWeek: status !== 'paid' && status !== 'scheduled' && parseDate(m.dueDate) <= weekEnd,
      };
    });

  const pick = (st) => rows.filter((r) => r.status === st);
  const invoiced = pick('invoiced');
  const collected = rows.flatMap((r) => (r.receipts ?? []).filter((x) => parseDate(x.date) >= monthStart));
  return {
    rows,
    summary: {
      overdue: { count: pick('overdue').length, amount: sum(pick('overdue'), (r) => r.outstanding) },
      dueThisWeek: { count: rows.filter((r) => r.status === 'due' && r.dueThisWeek).length, amount: sum(rows.filter((r) => r.status === 'due' && r.dueThisWeek), (r) => r.outstanding) },
      invoiced: { count: invoiced.length, amount: sum(invoiced, (r) => r.outstanding) },
      ageing: AGEING.map((b) => ({ ...b, amount: sum(invoiced.filter((r) => b.test(r.ageDays ?? 0)), (r) => r.outstanding), count: invoiced.filter((r) => b.test(r.ageDays ?? 0)).length })),
      collected: { count: collected.length, amount: sum(collected, (x) => x.amount) },
    },
  };
}
