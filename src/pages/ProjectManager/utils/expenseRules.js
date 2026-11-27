// Who may change an expense, and the history shown in the expense panel.
//
//  Pending   – the person who logged it, Admin and Manager can edit or delete it.
//  Approved  – only Admin and Manager can edit it (with a reason) or cancel it (with a reason).
//              Cancelled expenses stay on record but no longer count towards totals.
//  Cancelled – read-only.
import { APPROVE_ROLES } from './selectors';

export const loggedBy = (e) => e.loggedBy ?? e.paidBy;
const isApprover = (role) => APPROVE_ROLES.includes(role);

export function canEditExpense(e, { role, userId }) {
  if (!e || e.status === 'cancelled') return false;
  if (e.status === 'pending') return isApprover(role) || loggedBy(e) === userId;
  return isApprover(role);
}

/** 'delete' for a pending expense, 'cancel' for an approved one, or null. */
export function removeMode(e, who) {
  if (!canEditExpense(e, who)) return null;
  return e.status === 'pending' ? 'delete' : 'cancel';
}

/** An edit to an approved expense must say why. */
export const editNeedsReason = (e) => e.status === 'approved';

/** Field labels for the history line ("changed amount, date"). */
export const FIELD_LABELS = {
  projectId: 'project',
  category: 'category',
  amount: 'amount',
  date: 'date',
  description: 'description',
  paidBy: 'paid by',
  paymentMode: 'payment mode',
};

/**
 * History, oldest first. Mock data has no history, so it starts from what the record says
 * (logged by, approved); this session's actions follow.
 */
export function historyOf(e) {
  const logged = { action: 'logged', by: loggedBy(e), at: e.createdAt ? new Date(e.createdAt).toISOString() : e.date };
  const session = e.history ?? [];
  const base = [logged];
  // Approved before this session: we know it was approved, not by whom or when.
  if (!session.some((h) => h.action === 'approved') && (e.status === 'approved' || e.status === 'cancelled')) base.push({ action: 'approved', at: null });
  return [...base, ...session];
}
