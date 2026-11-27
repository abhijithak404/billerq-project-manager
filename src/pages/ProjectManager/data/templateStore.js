// Shared store for project templates, so the New Project wizard and
// Settings › Project templates see the same list. Stands in for the API:
//   GET    /api/project-templates            → list()
//   POST   /api/project-templates            → create(template)
//   PUT    /api/project-templates/:id        → update(id, patch)
//   DELETE /api/project-templates/:id        → remove(id)
//   POST   /api/project-templates/:id/default → setDefault(id)
import { useSyncExternalStore } from 'react';
import { SEED_TEMPLATES, newId } from './templates';

let templates = SEED_TEMPLATES.map((t) => ({ ...t }));
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => templates;

export const templateStore = {
  list: () => templates,
  get: (id) => templates.find((t) => t.id === id) ?? null,
  /** Creates a template; returns it. `isDefault` moves the default flag to it. */
  create(data) {
    const t = { ...data, id: newId('tpl'), updatedAt: new Date().toISOString(), isDefault: false };
    templates = [...templates, t];
    if (data.isDefault) this.setDefault(t.id);
    else emit();
    return t;
  },
  update(id, patch) {
    templates = templates.map((t) => (t.id === id ? { ...t, ...patch, id, updatedAt: new Date().toISOString() } : t));
    if (patch.isDefault) this.setDefault(id);
    else emit();
    return this.get(id);
  },
  remove(id) {
    const t = this.get(id);
    if (!t) return;
    templates = templates.filter((x) => x.id !== id);
    // Keep one default per industry.
    if (t.isDefault) {
      const next = templates.find((x) => x.industry === t.industry);
      if (next) templates = templates.map((x) => (x.id === next.id ? { ...x, isDefault: true } : x));
    }
    emit();
  },
  setDefault(id) {
    const t = this.get(id);
    if (!t) return;
    templates = templates.map((x) => (x.industry === t.industry ? { ...x, isDefault: x.id === id } : x));
    emit();
  },
};

/** All templates, or just one industry's (default first). Re-renders on any change. */
export function useTemplates(industry) {
  const all = useSyncExternalStore(subscribe, snapshot, snapshot);
  if (!industry) return all;
  return all.filter((t) => t.industry === industry).sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name));
}

export const defaultTemplate = (industry) =>
  templates.find((t) => t.industry === industry && t.isDefault) ?? templates.find((t) => t.industry === industry) ?? null;
