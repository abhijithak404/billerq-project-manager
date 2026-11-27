/**
 * Project Manager › Settings › Project templates
 *
 * A template is what a new project starts with: system fields, stages (with tasks and
 * required documents) and the payment plan. Each industry has one default template.
 * Admin and Manager can edit; other roles can view.
 *
 * Props: industry ('solar' | 'ro'), role, onNavigate(path, query)
 */
import { useEffect, useMemo, useState } from 'react';
import { AddFieldPanel, FieldInput, FieldTypeSettings, fieldError, typeLabel } from './components/newProject/fields';
import { Field, Input } from './components/newProject/form';
import { StepPayments, StepStages } from './components/newProject/steps';
import { AccentIcon, Badge, Button, EmptyState, Icon, cx, focusRing, rise, surface } from './components/ui';
import { templateStore, useTemplates } from './data/templateStore';
import { INDUSTRIES } from './data/stages';
import { fieldLibrary, fieldsFrom, newId, paymentsFrom, stagesFrom, templatePayments, templateSignature, templateStages } from './data/templates';
import { templateFromForm, validateStep } from './utils/createProject';
import { formatDate, toISODate, today } from './utils/date';

const EDIT_ROLES = ['admin', 'manager'];
const TABS = [
  { key: 'fields', label: 'Fields', icon: 'tool' },
  { key: 'stages', label: 'Stages', icon: 'columns' },
  { key: 'payments', label: 'Payments', icon: 'rupee' },
];

const toDraft = (t) => ({
  id: t.id,
  name: t.name,
  description: t.description ?? '',
  isDefault: t.isDefault,
  industry: t.industry,
  fieldDefs: fieldsFrom(t),
  stages: stagesFrom(t),
  payments: paymentsFrom(t),
});
const signature = (d) => `${d.name}|${d.description}|${templateSignature({ fields: d.fieldDefs, stages: d.stages, payments: d.payments })}`;

export default function TemplatesSettings({ industry = 'solar', role = 'admin', onNavigate = () => {} }) {
  const canEdit = EDIT_ROLES.includes(role);
  const templates = useTemplates(industry);
  const all = useTemplates();
  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [tab, setTab] = useState('fields');
  const [errors, setErrors] = useState({});
  const [toast, setToast] = useState('');

  const selected = templates.find((t) => t.id === selectedId) ?? templates[0] ?? null;
  const baseline = useMemo(() => (selected ? signature(toDraft(selected)) : ''), [selected]);
  const dirty = draft && selected && signature(draft) !== baseline;

  // Load the selected template into the editor (and when the industry changes).
  useEffect(() => {
    setDraft(selected ? toDraft(selected) : null);
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id, selected?.updatedAt]);

  useEffect(() => {
    if (!templates.some((t) => t.id === selectedId)) setSelectedId(templates[0]?.id ?? null);
  }, [industry, templates, selectedId]);

  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast((m) => (m === msg ? '' : m)), 3000);
  };
  const confirmLeave = () => !dirty || window.confirm('Discard your unsaved changes to this template?');
  const select = (id) => {
    if (id === selected?.id || !confirmLeave()) return;
    setSelectedId(id);
    setTab('fields');
  };

  const patch = (p) => setDraft((d) => ({ ...d, ...p }));

  const validate = () => {
    const e = {};
    if (!draft.name.trim()) e.name = 'Name the template.';
    else if (templates.some((t) => t.id !== draft.id && t.name.trim().toLowerCase() === draft.name.trim().toLowerCase())) e.name = 'Another template already has this name.';
    draft.fieldDefs.forEach((f, i) => {
      const others = draft.fieldDefs.filter((_, j) => j !== i).map((x) => x.label.trim().toLowerCase());
      const err = fieldError(f, others);
      if (err) e[`f-${f.id}`] = err;
    });
    Object.assign(e, validateStep('stages', { ...draft, startDate: toISODate(today()) }));
    Object.assign(e, validateStep('payments', { ...draft }));
    return e;
  };

  const save = () => {
    const e = validate();
    setErrors(e);
    const keys = Object.keys(e);
    if (keys.length) {
      if (keys.some((k) => k.startsWith('f-') || k === 'name')) setTab('fields');
      else if (keys.some((k) => k.startsWith('stage') || k.startsWith('days'))) setTab('stages');
      else setTab('payments');
      return;
    }
    templateStore.update(draft.id, templateFromForm(draft, { name: draft.name, description: draft.description }));
    flash(`Saved “${draft.name.trim()}”.`);
  };

  const createNew = () => {
    if (!confirmLeave()) return;
    const base = templates.find((t) => t.isDefault) ?? templates[0];
    const t = templateStore.create({
      industry,
      name: `New ${INDUSTRIES[industry].label} template`,
      description: '',
      fields: base ? base.fields.filter((f) => f.locked) : [],
      stages: templateStages(industry).map(({ id, ownerId, include, ...s }) => s),
      payments: templatePayments(industry).map(({ id, ...m }) => m),
    });
    setSelectedId(t.id);
    setTab('fields');
    flash('New template created from the BillerQ default. Rename it and adjust.');
  };

  const duplicate = () => {
    if (!selected || !confirmLeave()) return;
    const { id, isDefault, updatedAt, ...rest } = selected;
    const t = templateStore.create({ ...rest, name: `${selected.name} (copy)` });
    setSelectedId(t.id);
    flash(`Duplicated as “${t.name}”.`);
  };

  const remove = () => {
    if (!selected || templates.length < 2) return;
    if (!window.confirm(`Delete “${selected.name}”? Projects already created from it won't change.`)) return;
    templateStore.remove(selected.id);
    setSelectedId(null);
    flash(`Deleted “${selected.name}”.`);
  };

  const makeDefault = () => {
    templateStore.setDefault(selected.id);
    flash(`“${selected.name}” is now the default, listed first in New Project.`);
  };

  const library = fieldLibrary(all, industry);

  return (
    <div className="flex min-w-0 flex-col gap-6 text-sm text-slate-900 antialiased">
      {/* Header */}
      <header className={cx('flex flex-wrap items-end justify-between gap-4', rise(0).className)} style={rise(0).style}>
        <div className="min-w-0">
          <nav className="flex items-center gap-1 text-xs font-medium text-slate-400" aria-label="Breadcrumb">
            <button type="button" onClick={() => confirmLeave() && onNavigate('/project-manager/dashboard', {})} className="hover:text-slate-600">
              Project Manager
            </button>
            <Icon name="chevron" size={12} />
            <span>Settings</span>
            <Icon name="chevron" size={12} />
            <span aria-current="page" className="text-slate-600">Project templates</span>
          </nav>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">Project templates</h1>
          <p className="mt-1 max-w-2xl text-[13px] text-slate-500">
            New {INDUSTRIES[industry].label} projects start blank; pick one of these templates to fill in system fields, stages and the payment plan in one go. Projects keep
            their own copy, so editing a template never changes existing projects.
          </p>
        </div>
        {canEdit && (
          <Button variant="primary" onClick={createNew}>
            <Icon name="plus" size={15} /> New template
          </Button>
        )}
      </header>

      {!canEdit && (
        <div className="flex items-center gap-2.5 rounded-xl bg-slate-100 px-4 py-3 text-[13px] text-slate-600">
          <Icon name="lock" size={14} /> You can view templates. Only Admin and Manager can change them.
        </div>
      )}

      <div className="grid min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* List */}
        <aside className={cx(surface, 'p-2 lg:sticky lg:top-20', rise(1).className)} style={rise(1).style}>
          <div className="px-3 pb-2 pt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {INDUSTRIES[industry].label} · {templates.length} {templates.length === 1 ? 'template' : 'templates'}
          </div>
          <ul className="flex flex-col gap-1">
            {templates.map((t) => {
              const active = t.id === selected?.id;
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => select(t.id)}
                    aria-current={active}
                    className={cx(
                      'flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition',
                      active ? 'bg-brand-50 ring-1 ring-inset ring-brand-200' : 'hover:bg-slate-50',
                      focusRing,
                    )}
                  >
                    <span className={cx('mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg', active ? 'bg-white text-brand-600' : 'bg-slate-100 text-slate-500')}>
                      <Icon name={industry === 'solar' ? 'sun' : 'drop'} size={15} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className={cx('truncate text-[13px] font-semibold', active ? 'text-brand-800' : 'text-slate-900')}>{t.name}</span>
                        {t.isDefault && <Badge tone="info">Default</Badge>}
                      </span>
                      <span className="block truncate text-xs text-slate-500">{t.description || 'No description'}</span>
                      <span className="mt-1 block text-[11px] tabular-nums text-slate-400">
                        {t.fields.length} fields · {t.stages.length} stages · {t.payments.length} payments
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {canEdit && (
            <button
              type="button"
              onClick={createNew}
              className={cx('mt-1 flex w-full items-center gap-2 rounded-xl border border-dashed border-slate-200 px-3 py-2.5 text-[13px] font-medium text-slate-500 transition hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-700', focusRing)}
            >
              <Icon name="plus" size={14} /> New template
            </button>
          )}
        </aside>

        {/* Editor */}
        {!draft ? (
          <div className={surface}>
            <EmptyState icon="folder" title={`No ${INDUSTRIES[industry].label} templates yet`} message="Create one to give new projects their fields, stages and payment plan.">
              {canEdit && (
                <Button variant="primary" onClick={createNew}>
                  <Icon name="plus" size={14} /> New template
                </Button>
              )}
            </EmptyState>
          </div>
        ) : (
          <div className={cx('flex min-w-0 flex-col gap-5', rise(2).className)} style={rise(2).style} key={draft.id}>
            <section className={cx(surface, 'p-5')}>
              <div className="flex flex-wrap items-start gap-4">
                <AccentIcon icon={industry === 'solar' ? 'sun' : 'drop'} />
                <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
                  <Field label="Template name" error={errors.name}>
                    <Input value={draft.name} disabled={!canEdit} onChange={(e) => { patch({ name: e.target.value }); setErrors((x) => ({ ...x, name: undefined })); }} error={errors.name} />
                  </Field>
                  <Field label="Description" hint="Shown in the New Project template picker">
                    <Input value={draft.description} disabled={!canEdit} onChange={(e) => patch({ description: e.target.value })} placeholder="Homes and small shops, up to 10 kW" />
                  </Field>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                {selected.isDefault ? (
                  <span className="inline-flex items-center gap-1.5 text-[13px] text-slate-600">
                    <Icon name="check" size={14} className="text-success-600" /> Default · listed first under saved templates in New Project
                  </span>
                ) : (
                  canEdit && (
                    <Button onClick={makeDefault}>
                      <Icon name="check" size={14} /> Set as default
                    </Button>
                  )
                )}
                <span className="text-xs text-slate-400">· Updated {formatDate(selected.updatedAt)}</span>
                {canEdit && (
                  <span className="ml-auto flex gap-2">
                    <Button onClick={duplicate}>
                      <Icon name="file" size={14} /> Duplicate
                    </Button>
                    <Button
                      onClick={remove}
                      disabled={templates.length < 2}
                      title={templates.length < 2 ? 'Each industry needs at least one template' : 'Delete template'}
                      className="hover:!bg-danger-50 hover:!text-danger-700"
                    >
                      <Icon name="trash" size={14} /> Delete
                    </Button>
                  </span>
                )}
              </div>
            </section>

            {/* Tabs */}
            <div role="tablist" aria-label="Template sections" className="flex gap-0 overflow-x-auto border-b border-slate-200 sm:gap-1">
              {TABS.map((t) => {
                const n = t.key === 'fields' ? draft.fieldDefs.length : t.key === 'stages' ? draft.stages.length : draft.payments.length;
                const active = tab === t.key;
                return (
                  <button
                    key={t.key}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setTab(t.key)}
                    className={cx(
                      '-mb-px inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 pb-3 pt-1 text-sm font-medium transition sm:gap-2 sm:px-3',
                      active ? 'border-brand-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800',
                      focusRing,
                    )}
                  >
                    <Icon name={t.icon} size={15} className={cx('hidden sm:block', active ? 'text-brand-600' : 'text-slate-400')} />
                    {t.label}
                    <span className={cx('rounded-full px-1.5 text-[11px] leading-5 tabular-nums', active ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-500')}>{n}</span>
                  </button>
                );
              })}
            </div>

            <fieldset disabled={!canEdit} className="min-w-0">
              {tab === 'fields' && <FieldsEditor draft={draft} patch={patch} errors={errors} library={library} />}
              {tab === 'stages' && (
                <StepStages
                  form={{ ...draft, startDate: toISODate(today()) }}
                  set={patch}
                  errors={errors}
                  managers={[]}
                  staff={[]}
                  templateMode
                  resetLabel="Reset to BillerQ default"
                  onReset={() => patch({ stages: templateStages(industry), payments: templatePayments(industry) })}
                />
              )}
              {tab === 'payments' && (
                <StepPayments form={draft} set={patch} errors={errors} templateMode resetLabel="Reset to BillerQ default" onReset={() => patch({ payments: templatePayments(industry) })} />
              )}
            </fieldset>

            {/* Save bar */}
            {canEdit && (dirty || toast) && (
              <div className="sticky bottom-4 z-20 flex animate-pop flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-[13px] text-white shadow-lift">
                {toast && !dirty ? (
                  <span className="flex items-center gap-2">
                    <Icon name="check" size={15} className="text-success-300" /> {toast}
                  </span>
                ) : (
                  <>
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-warning-400" />
                      Unsaved changes to “{draft.name.trim() || 'Untitled'}”
                      {Object.keys(errors).length > 0 && <span className="text-danger-300">· fix the highlighted fields</span>}
                    </span>
                    <span className="flex gap-2">
                      <button type="button" onClick={() => { setDraft(toDraft(selected)); setErrors({}); }} className={cx('h-9 rounded-lg px-3 font-medium text-slate-300 hover:bg-white/10 hover:text-white', focusRing)}>
                        Discard
                      </button>
                      <Button variant="primary" onClick={save}>
                        Save template
                      </Button>
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Fields tab: reorder, rename, change type, default value, required, remove; add from library or custom. */
function FieldsEditor({ draft, patch, errors, library }) {
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  const list = draft.fieldDefs;
  const update = (i, p) => patch({ fieldDefs: list.map((f, j) => (j === i ? { ...f, ...p } : f)) });
  const move = (i, d) => {
    const next = [...list];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    patch({ fieldDefs: next });
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-slate-500">These fields appear in step 2 of New Project. Fields marked with a lock are needed by every project.</p>
      {list.length === 0 && <EmptyState icon="tool" title="No fields yet" message="Add the details your team records for this kind of project." />}
      <ol className="flex flex-col gap-2">
        {list.map((f, i) => {
          const expanded = open === f.id;
          const err = errors[`f-${f.id}`];
          return (
            <li key={f.id} className={cx('rounded-2xl bg-white shadow-card ring-1 transition', err ? 'ring-danger-300' : expanded ? 'ring-brand-200' : 'ring-slate-900/[0.05]')}>
              <div className="flex flex-wrap items-center gap-2 p-3 sm:flex-nowrap">
                <div className="flex shrink-0 flex-col overflow-hidden rounded-lg ring-1 ring-inset ring-slate-200">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${f.label} up`} className="grid h-[18px] w-7 place-items-center border-b border-slate-200 text-slate-500 hover:bg-brand-50 hover:text-brand-600 disabled:text-slate-300">
                    <Icon name="chevron" size={11} className="-rotate-90" />
                  </button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label={`Move ${f.label} down`} className="grid h-[18px] w-7 place-items-center text-slate-500 hover:bg-brand-50 hover:text-brand-600 disabled:text-slate-300">
                    <Icon name="chevron" size={11} className="rotate-90" />
                  </button>
                </div>
                <input
                  value={f.label}
                  onChange={(e) => update(i, { label: e.target.value })}
                  placeholder="Field name"
                  className="h-9 min-w-[10rem] flex-1 rounded-md bg-transparent px-2 text-[13px] font-semibold ring-1 ring-inset ring-transparent transition hover:ring-slate-200 focus:bg-white focus:outline-none focus:ring-brand-400"
                />
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : f.id)}
                  aria-expanded={expanded}
                  className={cx('inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium ring-1 ring-inset transition', expanded ? 'bg-brand-50 text-brand-700 ring-brand-200' : 'bg-slate-50 text-slate-600 ring-slate-200 hover:bg-slate-100', focusRing)}
                >
                  {typeLabel(f)} <Icon name="chevron" size={12} className={cx('transition', expanded ? '-rotate-90' : 'rotate-90')} />
                </button>
                <label className={cx('inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs', f.locked ? 'text-slate-400' : 'text-slate-600 hover:bg-slate-50')}>
                  <input type="checkbox" checked={!!f.required} disabled={f.locked} onChange={(e) => update(i, { required: e.target.checked })} className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
                  Required
                </label>
                {f.locked ? (
                  <span title="Needed for every project" className="grid h-8 w-8 place-items-center text-slate-300">
                    <Icon name="lock" size={14} />
                  </span>
                ) : (
                  <button type="button" onClick={() => patch({ fieldDefs: list.filter((_, j) => j !== i) })} aria-label={`Remove ${f.label}`} className={cx('grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-danger-50 hover:text-danger-600', focusRing)}>
                    <Icon name="trash" size={14} />
                  </button>
                )}
              </div>
              {err && <p className="-mt-1 px-12 pb-3 text-xs text-danger-600">{err}</p>}
              {expanded && (
                <div className="grid animate-fade-in gap-4 border-t border-brand-100 p-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <FieldTypeSettings value={f} onChange={(next) => update(i, { type: next.type, unit: next.unit, options: next.options })} />
                  </div>
                  <Field label="Default value" hint="Pre-filled on new projects">
                    <FieldInput field={{ ...f, required: false }} value={f.default ?? ''} onChange={(v) => update(i, { default: v })} />
                  </Field>
                  <Field label="Help text" hint="Shown under the field">
                    <Input value={f.hint ?? ''} onChange={(e) => update(i, { hint: e.target.value })} placeholder="Used to fill the Electricity Board annexures" />
                  </Field>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {adding ? (
        <AddFieldPanel
          library={library}
          existing={list}
          onAdd={(f) => {
            patch({ fieldDefs: [...list, { ...f, id: f.id ?? newId('fd') }] });
            setAdding(false);
          }}
          onClose={() => setAdding(false)}
        />
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className={cx('flex h-12 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 text-[13px] font-medium text-slate-500 transition hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-700', focusRing)}
        >
          <Icon name="plus" size={15} /> Add field
        </button>
      )}
    </div>
  );
}
