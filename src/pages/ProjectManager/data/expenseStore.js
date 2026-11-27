// This session's expense changes (added, edited, approved, bill attached, cancelled, deleted),
// shared by the Dashboard and the Expenses page so a change on one shows on the other. In
// BillerQ these are API calls; the store holds the optimistic result until the next fetch.
import { useSyncExternalStore } from 'react';

let state = { added: [], patches: {} };
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

export const expenseStore = {
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  get: () => state,
  add(expense) {
    state = { ...state, added: [expense, ...state.added] };
    emit();
  },
  /**
   * Apply the same change to several expenses, e.g. { status: 'approved' }. With `entry`,
   * also adds a line to each one's history: { action, by, note?, changes? }.
   */
  patch(ids, change, entry) {
    const patches = { ...state.patches };
    const at = new Date().toISOString();
    ids.forEach((id) => {
      const prev = patches[id] ?? {};
      patches[id] = { ...prev, ...change, ...(entry && { history: [...(prev.history ?? []), { ...entry, at }] }) };
    });
    state = { ...state, patches };
    emit();
  },
};

export const useExpenseChanges = () => useSyncExternalStore(expenseStore.subscribe, expenseStore.get);

/**
 * API expenses with this session's changes applied. Deleted ones are gone; cancelled ones stay
 * (with status 'cancelled') so the Expenses page can still show them. Use `active()` for totals.
 */
export const withChanges = (expenses = [], { added, patches }) =>
  [...added, ...expenses].map((e) => (patches[e.id] ? { ...e, ...patches[e.id] } : e)).filter((e) => !e.deleted);

/** Expenses that count towards totals (not cancelled). */
export const active = (expenses) => expenses.filter((e) => e.status !== 'cancelled');
