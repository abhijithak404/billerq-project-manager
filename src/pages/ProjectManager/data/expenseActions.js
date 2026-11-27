// Expense changes made from the UI, written to the shared store with a history line each.
// `callbacks` are the host app's API calls (all optional, may return promises).
import { expenseStore } from './expenseStore';

export function expenseActions(userId, { onApproveExpense, onEditExpense, onRemoveExpense, onAttachBill } = {}) {
  return {
    approve(list) {
      const pending = list.filter((e) => e.status === 'pending');
      if (!pending.length) return undefined;
      expenseStore.patch(pending.map((e) => e.id), { status: 'approved' }, { action: 'approved', by: userId });
      return onApproveExpense?.(pending.length === 1 ? pending[0] : pending);
    },
    save(e, changes, reason) {
      expenseStore.patch([e.id], changes, { action: 'edited', by: userId, changes: Object.keys(changes), note: reason || undefined });
      return onEditExpense?.(e, changes, reason);
    },
    /** 'delete' removes a pending expense; 'cancel' keeps an approved one on record without counting it. */
    remove(e, mode, reason) {
      if (mode === 'delete') expenseStore.patch([e.id], { deleted: true });
      else expenseStore.patch([e.id], { status: 'cancelled' }, { action: 'cancelled', by: userId, note: reason });
      return onRemoveExpense?.(e, mode, reason);
    },
    attach(e, bill) {
      expenseStore.patch([e.id], { billAttached: true, bill }, { action: 'bill', by: userId, replaced: Boolean(e.billAttached) });
      return onAttachBill?.(e, bill);
    },
  };
}
