// This session's project changes (projects created in the wizard, invoices raised, payments
// recorded, reminders sent, tasks
// ticked / added / reassigned), shared by
// the Dashboard and the Projects pages. In BillerQ these are API calls; the store holds the
// optimistic result until the next fetch. Expense changes live in expenseStore.js.
import { useSyncExternalStore } from 'react';

let state = { projects: [], milestones: [], tasks: [], activity: [], quotationIds: [], quotationNos: [], milestonePatches: {}, taskPatches: {} };
let invoiceSeq = 500;
const todayISO = () => new Date().toISOString().slice(0, 10);
const listeners = new Set();
const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

const patchMilestone = (id, patch) => set({ milestonePatches: { ...state.milestonePatches, [id]: { ...state.milestonePatches[id], ...patch } } });

export const sessionStore = {
  subscribe(l) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => state,
  /** Records from the New Project wizard ({ project, milestones, tasks, activity }). */
  addProject(records, quotationId) {
    set({
      projects: [records.project, ...state.projects],
      milestones: [...records.milestones, ...state.milestones],
      tasks: [...records.tasks, ...state.tasks],
      activity: [...records.activity, ...state.activity],
      quotationIds: quotationId ? [...state.quotationIds, quotationId] : state.quotationIds,
      // A quotation picked inside the wizard is known by its number.
      quotationNos: records.project.quotationNo ? [...state.quotationNos, records.project.quotationNo] : state.quotationNos,
    });
  },
  /** Invoice raised for a milestone (BillerQ returns the invoice number). */
  markInvoiced(milestoneId, invoiceNo = `INV/26/0${invoiceSeq++}`) {
    patchMilestone(milestoneId, { invoiceStatus: 'invoiced', invoiceNo, invoicedOn: todayISO() });
  },
  /**
   * Payment received against a milestone: { amount, date, mode, reference, note }.
   * `milestone` is the current record (for its amount and earlier receipts). Fully paid → 'paid'.
   */
  recordPayment(milestone, receipt) {
    const receipts = [...(milestone.receipts ?? []), receipt];
    const received = receipts.reduce((n, x) => n + x.amount, 0);
    patchMilestone(milestone.id, {
      receipts,
      ...(received >= milestone.amount && { invoiceStatus: 'paid', paidOn: receipt.date }),
    });
  },
  markReminded(milestoneId) {
    patchMilestone(milestoneId, { remindedOn: todayISO() });
  },
  /** A task added to a stage: { projectId, stageKey, title, assigneeId, dueDate }. */
  addTask(task) {
    const t = { priority: 'medium', ...task, id: `task-${Date.now().toString(36)}`, status: 'open', createdAt: Date.now() };
    set({ tasks: [...state.tasks, t] });
    return t;
  },
  /** Change a task, e.g. { status: 'done', doneOn } or { assigneeId } or { dueDate }. */
  updateTask(id, patch) {
    set({ taskPatches: { ...state.taskPatches, [id]: { ...state.taskPatches[id], ...patch } } });
  },
};

export const useSession = () => useSyncExternalStore(sessionStore.subscribe, sessionStore.get);

/** API data plus this session's projects and invoices (expenses are merged separately). */
export function withSession(data, s) {
  if (!data) return null;
  const patched = (m) => (s.milestonePatches[m.id] ? { ...m, ...s.milestonePatches[m.id] } : m);
  return {
    ...data,
    projects: [...s.projects, ...data.projects],
    milestones: [...s.milestones, ...data.milestones].map(patched),
    tasks: [...s.tasks, ...data.tasks].map((t) => (s.taskPatches[t.id] ? { ...t, ...s.taskPatches[t.id] } : t)),
    activity: [...s.activity, ...data.activity],
    quotations: (data.quotations ?? []).filter((q) => !s.quotationIds.includes(q.id) && !s.quotationNos.includes(q.quotationNo)),
    customers: [
      ...s.projects.filter((p) => !(data.customers ?? []).some((c) => c.id === p.customer.id)).map((p) => ({ ...p.customer, area: p.area })),
      ...(data.customers ?? []),
    ],
  };
}
