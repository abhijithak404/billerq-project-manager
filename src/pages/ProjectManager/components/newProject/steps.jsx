// The five steps of the New Project wizard. Each receives `form`, `set(patch)` and `errors`.
import { useRef, useState } from 'react';
import { INDUSTRIES } from '../../data/stages';
import { SUGGESTED_ROLES, TEAM_ROLES, newId, templatePayments, templateStages } from '../../data/templates';
import { AddFieldPanel, FieldInput } from './fields';
import { formatDate } from '../../utils/date';
import { formatINR } from '../../utils/format';
import { paymentTotal, scheduleStages } from '../../utils/createProject';
import { SERIES } from '../../theme';
import { Button, Icon, cx, focusRing, selectArrow } from '../ui';
import { Choice, Field, Input, ItemList, Select, Stepper, inputCls } from './form';

const section = 'rounded-2xl bg-white p-5 ring-1 ring-slate-900/[0.05] shadow-card';
const sectionTitle = 'mb-4 flex items-center justify-between gap-3 text-sm font-semibold text-slate-900';

// ---------------------------------------------------------------------------
// 1. Customer & basics
// ---------------------------------------------------------------------------
export function StepBasics({ form, set, errors, customers, areas, managers, staff, quotations, isPM, onPrefill }) {
  const customer = customers.find((c) => c.id === form.customerId);
  const setNew = (k) => (e) => set({ newCustomer: { ...form.newCustomer, [k]: e.target.value } });
  const setTeam = (i, patch) => set({ team: form.team.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  const usedRoles = new Set(form.team.map((m) => m.role));
  const suggested = SUGGESTED_ROLES[form.industry].filter((r) => !usedRoles.has(r));

  return (
    <div className="flex flex-col gap-5">
      {quotations.length > 0 && (
        <div className={section}>
          <div className={sectionTitle}>Start from</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <SourceCard
              active={form.source === 'manual'}
              icon="plus"
              title="Blank project"
              text="Start blank, or pick a saved template on the next step"
              onClick={() => onPrefill(null)}
            />
            <SourceCard
              active={form.source === 'quotation'}
              icon="convert"
              title="Accepted quotation"
              text="Fills the customer, capacity and value for you"
              onClick={() => onPrefill(quotations[0])}
            />
          </div>
          {form.source === 'quotation' && (
            <Field label="Quotation" className="mt-4">
              <Select value={form.quotationId} onChange={(e) => onPrefill(quotations.find((q) => q.id === e.target.value))}>
                {quotations.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.quotationNo} · {q.customer.name} · {q.capacity.value} {q.capacity.unit} · {formatINR(q.value)}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>
      )}

      <div className={section}>
        <div className={sectionTitle}>
          Customer
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            {[
              ['existing', 'Existing'],
              ['new', 'New'],
            ].map(([v, l]) => (
              <button
                key={v}
                type="button"
                onClick={() => set({ customerMode: v })}
                className={cx(
                  'h-7 rounded-md px-3 text-xs font-medium transition',
                  form.customerMode === v ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-900/5' : 'text-slate-500 hover:text-slate-800',
                  focusRing,
                )}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        {form.customerMode === 'existing' ? (
          <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-start">
            <Field label="Customer" required error={errors.customer}>
              <Select
                value={form.customerId}
                error={errors.customer}
                onChange={(e) => {
                  const c = customers.find((x) => x.id === e.target.value);
                  set({ customerId: e.target.value, area: form.area || c?.area || '' });
                }}
              >
                <option value="">Select a customer…</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.area}
                  </option>
                ))}
              </Select>
            </Field>
            {customer && (
              <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5 sm:mt-6">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
                  {customer.name.split(' ').map((p) => p[0]).slice(0, 2).join('')}
                </span>
                <div className="text-xs">
                  <div className="font-medium text-slate-900">{customer.phone}</div>
                  <div className="text-slate-500">{customer.area}</div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Customer name" required error={errors.customerName}>
              <Input value={form.newCustomer.name} onChange={setNew('name')} placeholder="e.g. Thomas Varghese" error={errors.customerName} />
            </Field>
            <Field label="Mobile" required error={errors.customerPhone}>
              <Input value={form.newCustomer.phone} onChange={setNew('phone')} placeholder="98460 12345" prefix="+91" inputMode="tel" error={errors.customerPhone} />
            </Field>
            <Field label="Site address" hint="Saved to the customer record in BillerQ" className="sm:col-span-2">
              <Input value={form.newCustomer.address} onChange={setNew('address')} placeholder="House name, street, locality" />
            </Field>
          </div>
        )}
      </div>

      <div className={section}>
        <div className={sectionTitle}>Project</div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Area" required error={errors.area}>
            <Select value={form.area} onChange={(e) => set({ area: e.target.value })} error={errors.area}>
              <option value="">Select area…</option>
              {areas.map((a) => <option key={a} value={a}>{a}</option>)}
            </Select>
          </Field>
          <Field label="Project manager" required error={errors.managerId} hint={isPM ? 'You manage this project' : undefined}>
            <Select value={form.managerId} disabled={isPM} onChange={(e) => set({ managerId: e.target.value })} error={errors.managerId}>
              <option value="">Assign…</option>
              {managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </Select>
          </Field>
          <Field label="Start date" required error={errors.startDate} hint="Stage dates are planned from here">
            <Input type="date" value={form.startDate} onChange={(e) => set({ startDate: e.target.value })} error={errors.startDate} />
          </Field>
          <Field label="Contract value" required error={errors.contractValue} hint={Number(form.contractValue) > 0 ? formatINR(Number(form.contractValue)) : 'Including GST'}>
            <Input prefix="₹" inputMode="numeric" value={form.contractValue} onChange={(e) => set({ contractValue: e.target.value.replace(/[^0-9]/g, '') })} placeholder="2,95,000" error={errors.contractValue} />
          </Field>
        </div>
      </div>

      <div className={section}>
        <div className={sectionTitle}>
          <span>
            Team <span className="font-normal text-slate-400">· optional</span>
          </span>
        </div>
        {form.team.length > 0 && (
          <div className="mb-3 flex flex-col gap-2">
            {form.team.map((m, i) => (
              <div key={m.id} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 animate-pop">
                <Select value={m.userId} onChange={(e) => setTeam(i, { userId: e.target.value })}>
                  <option value="">Choose person…</option>
                  {staff.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </Select>
                <Select value={m.role} onChange={(e) => setTeam(i, { role: e.target.value })}>
                  {TEAM_ROLES.map((r) => <option key={r}>{r}</option>)}
                </Select>
                <RemoveButton onClick={() => set({ team: form.team.filter((_, j) => j !== i) })} />
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-1.5">
          {suggested.map((r) => (
            <AddChip key={r} onClick={() => set({ team: [...form.team, { id: newId('tm'), userId: '', role: r }] })}>
              {r}
            </AddChip>
          ))}
          <AddChip onClick={() => set({ team: [...form.team, { id: newId('tm'), userId: '', role: 'Helper' }] })}>Other member</AddChip>
        </div>
      </div>
    </div>
  );
}

function SourceCard({ active, icon, title, text, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'flex items-start gap-3 rounded-xl p-3.5 text-left ring-1 ring-inset transition',
        active ? 'bg-brand-50/60 ring-2 ring-brand-500' : 'ring-slate-200 hover:bg-slate-50',
        focusRing,
      )}
    >
      <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-lg', active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500')}>
        <Icon name={icon} size={16} />
      </span>
      <span>
        <span className="block text-[13px] font-semibold text-slate-900">{title}</span>
        <span className="block text-xs text-slate-500">{text}</span>
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// 2. System details (template fields + custom fields)
// ---------------------------------------------------------------------------
export function StepSystem({ form, set, errors, templates, template, library, onTemplateChange, onManageTemplates, saveBar }) {
  const [adding, setAdding] = useState(false);
  const setField = (k, v) => set({ fields: { ...form.fields, [k]: v } });
  const removeField = (f) => {
    const { [f.key]: _drop, ...rest } = form.fields;
    set({ fieldDefs: form.fieldDefs.filter((x) => x.id !== f.id), fields: rest });
  };
  const addField = (f) => {
    set({ fieldDefs: [...form.fieldDefs, f], fields: { ...form.fields, [f.key]: f.default ?? '' } });
    setAdding(false);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Which template */}
      <div className={section}>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Template" hint={template?.description} className="min-w-[14rem] flex-1">
            <Select value={form.templateId} onChange={(e) => onTemplateChange(e.target.value)}>
              {templates
                .filter((t) => t.blank)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              {templates.some((t) => !t.blank) && (
                <optgroup label="Saved templates">
                  {templates
                    .filter((t) => !t.blank)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                        {t.isDefault ? ' · default' : ''}
                      </option>
                    ))}
                </optgroup>
              )}
            </Select>
          </Field>
          {onManageTemplates && (
            <button
              type="button"
              onClick={onManageTemplates}
              className={cx('mb-[22px] inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-brand-700 transition hover:bg-brand-50', focusRing)}
            >
              <Icon name="settings" size={14} /> Manage templates
            </button>
          )}
        </div>
        <p className="mt-1 text-xs text-slate-400">
          {template?.blank
            ? 'Or pick a saved template to fill in fields, stages and payments in one go.'
            : "The template sets this step's fields, the stages and the payment plan. Change anything below for this project."}
        </p>
      </div>

      {saveBar}

      {/* The fields */}
      <div className={section}>
        <div className={sectionTitle}>
          <span>
            System details <span className="font-normal text-slate-400">· {form.fieldDefs.length} fields</span>
          </span>
        </div>
        {form.fieldDefs.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-[13px] text-slate-500">No fields yet. Add the ones this project needs.</p>
        ) : (
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
            {form.fieldDefs.map((f) => {
              const wide = f.type === 'select' && (f.options ?? []).length > 3;
              return (
                <div key={f.id} className={cx('group min-w-0 animate-fade-in', wide && 'sm:col-span-2')}>
                  <div className="mb-1.5 flex items-center gap-1.5">
                    <span className="truncate text-xs font-medium text-slate-600">{f.label}</span>
                    {f.required && <span className="text-danger-500">*</span>}
                    {f.custom && <span className="rounded bg-brand-50 px-1 text-[10px] font-medium text-brand-700">Added</span>}
                    <span className="ml-auto" />
                    {f.locked ? (
                      <span title="Needed for every project" className="text-slate-300">
                        <Icon name="lock" size={12} />
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => removeField(f)}
                        aria-label={`Remove ${f.label}`}
                        title="Remove from this project"
                        className={cx('grid h-6 w-6 place-items-center rounded-md text-slate-300 opacity-60 transition hover:bg-danger-50 hover:text-danger-600 group-hover:opacity-100', focusRing)}
                      >
                        <Icon name="x" size={12} />
                      </button>
                    )}
                  </div>
                  <FieldInput field={f} value={form.fields[f.key] ?? ''} onChange={(v) => setField(f.key, v)} error={errors[f.key]} />
                  {errors[f.key] ? (
                    <span className="mt-1 flex items-center gap-1 text-xs text-danger-600">
                      <Icon name="alert" size={12} /> {errors[f.key]}
                    </span>
                  ) : (
                    f.hint && <span className="mt-1 block text-xs text-slate-400">{f.hint}</span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-5">
          {adding ? (
            <AddFieldPanel library={library} existing={form.fieldDefs} onAdd={addField} onClose={() => setAdding(false)} />
          ) : (
            <AddChip onClick={() => setAdding(true)}>Add field</AddChip>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Shown when the project's fields, stages or payment plan differ from its template:
 * save them as a new template, or update the template (Admin / Manager).
 */
export function SaveTemplateBar({ template, changes, canUpdate, onSaveNew, onUpdate }) {
  const [mode, setMode] = useState(null); // null | 'new'
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  if (!template || !changes.length) return null;
  const what = changes.length > 1 ? `${changes.slice(0, -1).join(', ')} and ${changes[changes.length - 1]}` : changes[0];

  const blankStart = !!template.blank;
  const saveNew = () => {
    if (!name.trim()) return setError('Name the template.');
    onSaveNew(name);
    setMode(null);
    setName('');
  };

  return (
    <div className="animate-pop rounded-2xl bg-brand-50/60 p-4 ring-1 ring-inset ring-brand-200">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-brand-600 ring-1 ring-inset ring-brand-200">
          <Icon name="sparkle" size={16} />
        </span>
        <div className="min-w-0 flex-1 text-[13px]">
          <div className="font-medium text-slate-900">
            {blankStart ? 'Reuse this setup on the next project?' : `You changed the ${what} from “${template.name}”.`}
          </div>
          <div className="text-xs text-slate-500">
            {blankStart
              ? `Save these ${what} as a template and pick it next time. This project is created either way.`
              : 'Save it as a template to reuse on the next project. This project keeps your changes either way.'}
          </div>
        </div>
        {mode !== 'new' && (
          <div className="flex shrink-0 flex-wrap gap-2">
            {canUpdate && (
              <Button onClick={onUpdate} title={`Overwrite “${template.name}” for future projects`}>
                Update “{template.name.length > 18 ? `${template.name.slice(0, 18)}…` : template.name}”
              </Button>
            )}
            <Button variant="primary" onClick={() => { setMode('new'); setName(blankStart ? '' : `${template.name} (copy)`); }}>
              <Icon name="plus" size={14} /> Save as new template
            </Button>
          </div>
        )}
      </div>
      {mode === 'new' && (
        <div className="mt-3 flex flex-wrap items-start gap-2 pl-12">
          <Field error={error} className="min-w-[14rem] flex-1">
            <Input
              value={name}
              autoFocus
              onChange={(e) => { setName(e.target.value); setError(''); }}
              onKeyDown={(e) => e.key === 'Enter' && saveNew()}
              placeholder="Template name, e.g. Rooftop with battery"
              error={error}
            />
          </Field>
          <Button onClick={() => setMode(null)}>Cancel</Button>
          <Button variant="primary" onClick={saveNew}>Save template</Button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Stages & tasks
// ---------------------------------------------------------------------------
export function StepStages({ form, set, errors, managers, staff, onReset, resetLabel = 'Reset to template', templateMode = false }) {
  const [openId, setOpenId] = useState(null); // accordion: one stage open at a time
  const [undo, setUndo] = useState(null); // { stage, index, payments, relinked, to }
  const [drag, setDrag] = useState(null); // { from, over, place, dy, startY, rects }
  const listRef = useRef(null);
  const [moved, setMoved] = useState(null); // stage id to flash after a move
  const scheduled = scheduleStages(form.stages, form.startDate);
  const dates = Object.fromEntries(scheduled.map((s) => [s.id, s]));
  const totalDays = scheduled.reduce((n, s) => n + Number(s.days || 0), 0);
  const end = scheduled[scheduled.length - 1]?.dueDate;
  const people = [...managers, ...staff.filter((s) => !managers.some((m) => m.id === s.id))];
  const count = form.stages.length;

  const update = (i, patch) => set({ stages: form.stages.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const flash = (id) => {
    setMoved(id);
    setTimeout(() => setMoved((m) => (m === id ? null : m)), 900);
  };
  const moveTo = (from, to) => {
    if (to < 0 || to >= count || from === to) return;
    const next = [...form.stages];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    set({ stages: next });
    flash(x.id);
  };
  const open = (id) => {
    if (openId === id) return;
    setOpenId(id);
    // Keep the opened stage in view once it has expanded.
    setTimeout(() => document.getElementById(`stage-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 320);
  };
  const toggle = (id) => (openId === id ? setOpenId(null) : open(id));
  // Tap anywhere on the row header to toggle, except on the row's own controls.
  const onRowClick = (id) => (e) => {
    if (e.target.closest('button, input, select, textarea, a, label')) return;
    toggle(id);
  };

  // Remove a stage. Payment milestones that were due at it move to the stage before (or after).
  const remove = (i) => {
    const st = form.stages[i];
    const remaining = form.stages.filter((_, j) => j !== i);
    const target = remaining[i - 1] ?? remaining[i] ?? null;
    const linked = form.payments.filter((m) => m.stageKey === st.key);
    setUndo({ stage: st, index: i, payments: form.payments, relinked: linked.length, to: target?.label || 'another stage' });
    set({
      stages: remaining,
      payments: form.payments.map((m) => (m.stageKey === st.key && target ? { ...m, stageKey: target.key } : m)),
    });
  };
  const undoRemove = () => {
    const next = [...form.stages];
    next.splice(Math.min(undo.index, next.length), 0, undo.stage);
    set({ stages: next, payments: undo.payments });
    flash(undo.stage.id);
    setUndo(null);
  };

  const addStage = () => {
    const id = newId('st');
    set({ stages: [...form.stages, { id, key: `custom-${id}`, label: '', days: 3, include: true, custom: true, form: null, docs: [], tasks: [''], ownerId: '' }] });
    open(id);
    flash(id);
  };

  // Pointer-based drag (mouse, touch and pen) from the grip handle. The row follows the
  // pointer; a line shows where it will land; releasing moves it there.
  const startDrag = (i) => (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const rects = [...listRef.current.children].map((el) => el.getBoundingClientRect());
    setDrag({ from: i, over: i, place: 'before', dy: 0, startY: e.clientY, rects });
  };
  const moveDrag = (e) => {
    if (!drag) return;
    const y = e.clientY;
    let over = drag.rects.length - 1;
    let place = 'after';
    for (let k = 0; k < drag.rects.length; k += 1) {
      const r = drag.rects[k];
      if (y < r.top + r.height / 2) {
        over = k;
        place = 'before';
        break;
      }
    }
    setDrag({ ...drag, over, place, dy: y - drag.startY });
  };
  const endDrag = () => {
    if (!drag) return;
    let to = drag.over + (drag.place === 'after' ? 1 : 0);
    if (drag.from < to) to -= 1;
    setDrag(null);
    moveTo(drag.from, to);
  };
  const showLine = (i, place) => drag && drag.over === i && drag.place === place && !(drag.from === i) && !(place === 'before' && drag.from === i - 1) && !(place === 'after' && drag.from === i + 1);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Stages" value={scheduled.length} />
        <Stat label="Planned duration" value={`${totalDays} days`} />
        <Stat label="Expected handover" value={end ? formatDate(end) : '—'} />
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 font-medium text-slate-600">
            <Grip /> Drag
          </span>
          or use the arrows to reorder. Tap a stage to edit its tasks and documents.
        </p>
        <button
          type="button"
          onClick={() => {
            if (onReset) onReset();
            else set({ stages: templateStages(form.industry), payments: templatePayments(form.industry) });
            setUndo(null);
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
        >
          <Icon name="refresh" size={13} /> {resetLabel}
        </button>
      </div>

      {undo && (
        <div role="status" className="flex animate-pop items-center justify-between gap-3 rounded-xl bg-slate-900 px-4 py-2.5 text-[13px] text-white shadow-lg">
          <span className="min-w-0">
            Removed <strong className="font-semibold">“{undo.stage.label || 'Untitled stage'}”</strong>.
            {undo.relinked > 0 && (
              <span className="text-slate-300">
                {' '}
                {undo.relinked} payment {undo.relinked === 1 ? 'milestone' : 'milestones'} moved to {undo.to}.
              </span>
            )}
          </span>
          <span className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={undoRemove} className={cx('inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-semibold text-brand-200 hover:bg-white/10', focusRing)}>
              <Icon name="undo" size={14} /> Undo
            </button>
            <button type="button" onClick={() => setUndo(null)} aria-label="Dismiss" className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white">
              <Icon name="x" size={14} />
            </button>
          </span>
        </div>
      )}
      {errors.stages && <p className="rounded-lg bg-danger-50 px-3 py-2 text-[13px] text-danger-700">{errors.stages}</p>}

      <ol ref={listRef} className={cx('flex flex-col gap-2.5', drag && 'select-none')}>
        {form.stages.map((s, i) => {
          const d = dates[s.id];
          const expanded = openId === s.id;
          const dragging = drag?.from === i;
          return (
            <li
              key={s.id}
              id={`stage-${s.id}`}
              style={dragging ? { transform: `translateY(${drag.dy}px) scale(1.01)`, transition: 'none' } : undefined}
              className={cx(
                'relative rounded-2xl bg-white shadow-card ring-1 ring-slate-900/[0.05] transition-all duration-300',
                expanded && 'ring-brand-200',
                dragging && 'z-20 cursor-grabbing shadow-lift ring-2 ring-brand-400',
                moved === s.id && 'ring-2 ring-brand-400 shadow-lift',
              )}
            >
              {showLine(i, 'before') && <DropLine className="-top-[7px]" />}
              {showLine(i, 'after') && <DropLine className="-bottom-[7px]" />}

              <div
                onClick={onRowClick(s.id)}
                className={cx(
                  'flex cursor-pointer flex-wrap items-center gap-3 rounded-2xl p-3 transition-colors sm:flex-nowrap',
                  expanded ? 'rounded-b-none bg-brand-50/40' : 'hover:bg-slate-50/80',
                )}
              >
                {/* Position controls: drag handle + up/down */}
                <div className="flex shrink-0 items-center rounded-xl bg-white ring-1 ring-inset ring-slate-200">
                  <button
                    type="button"
                    aria-label={`Drag to reorder ${s.label || 'stage'}`}
                    title="Drag to reorder"
                    onPointerDown={startDrag(i)}
                    onPointerMove={moveDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={() => setDrag(null)}
                    className={cx('grid h-[60px] w-7 touch-none cursor-grab place-items-center rounded-l-xl text-slate-500 transition hover:bg-brand-50 hover:text-brand-600 active:cursor-grabbing', focusRing)}
                  >
                    <Grip />
                  </button>
                  <div className="flex flex-col border-l border-slate-200">
                    <MoveButton dir="up" label={`Move ${s.label || 'stage'} up`} disabled={i === 0} onClick={() => moveTo(i, i - 1)} />
                    <MoveButton dir="down" label={`Move ${s.label || 'stage'} down`} disabled={i === count - 1} onClick={() => moveTo(i, i + 1)} />
                  </div>
                </div>

                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold tabular-nums text-brand-700 ring-1 ring-inset ring-brand-100">
                  {i + 1}
                </span>

                <div className="min-w-0 flex-1">
                  <input
                    value={s.label}
                    onChange={(e) => update(i, { label: e.target.value })}
                    onFocus={() => open(s.id)}
                    placeholder="Stage name"
                    className={cx(
                      'h-9 w-full rounded-md bg-transparent px-2 text-[13px] font-semibold ring-1 ring-inset transition focus:bg-white focus:outline-none focus:ring-brand-400',
                      errors[`stage-${s.id}`] ? 'ring-danger-300' : 'ring-transparent hover:ring-slate-200',
                    )}
                  />
                  <div className="flex flex-wrap items-center gap-x-2 px-2 text-[11px] text-slate-400">
                    {d && (
                      <span>
                        {formatDate(d.plannedStart)} → {formatDate(d.dueDate)}
                      </span>
                    )}
                    <span>
                      · {s.tasks.filter(Boolean).length} tasks · {s.docs.filter(Boolean).length} {s.docs.filter(Boolean).length === 1 ? 'document' : 'documents'}
                    </span>
                    {s.form && <span className="rounded bg-slate-100 px-1 font-medium text-slate-600">Electricity Board form</span>}
                    {s.custom && <span className="rounded bg-brand-50 px-1 font-medium text-brand-700">Custom</span>}
                  </div>
                </div>

                {/* On phones these drop to a second line under the name. */}
                <div className="flex w-full items-center justify-between gap-2 border-t border-slate-100 pt-3 sm:w-auto sm:justify-end sm:border-0 sm:pt-0">
                <Stepper value={s.days} onChange={(v) => update(i, { days: v })} error={errors[`days-${s.id}`]} />

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggle(s.id)}
                    aria-expanded={expanded}
                    aria-controls={`stage-panel-${s.id}`}
                    aria-label={`${expanded ? 'Close' : 'Edit'} ${s.label || 'stage'}`}
                    title={expanded ? 'Close' : 'Edit tasks and documents'}
                    className={cx(
                      'grid h-8 w-8 place-items-center rounded-lg transition',
                      expanded ? 'bg-brand-100 text-brand-700' : 'text-slate-500 hover:bg-slate-100',
                      focusRing,
                    )}
                  >
                    <Icon name="chevron" size={15} className={cx('transition-transform duration-300', expanded ? '-rotate-90' : 'rotate-90')} />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    disabled={count === 1}
                    aria-label={`Remove ${s.label || 'stage'}`}
                    title={count === 1 ? 'A project needs at least one stage' : 'Remove stage'}
                    className={cx(
                      'grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-danger-50 hover:text-danger-600 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400',
                      focusRing,
                    )}
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </div>
                </div>
              </div>
              {/* Accordion panel: animates open/closed; hidden content is inert. */}
              <div
                id={`stage-panel-${s.id}`}
                {...(!expanded && { inert: '' })}
                className={cx(
                  'grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none',
                  expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                )}
              >
                <div className="min-h-0 overflow-hidden">
                <div className="grid gap-5 border-t border-brand-100 p-4 sm:grid-cols-[1.3fr_1fr]">
                  <div>
                    <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Tasks</div>
                    <ItemList items={s.tasks} onChange={(tasks) => update(i, { tasks })} placeholder="Add task" />
                  </div>
                  <div className="flex flex-col gap-4">
                    <div>
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Required documents</div>
                      <ItemList items={s.docs} onChange={(docs) => update(i, { docs })} placeholder="Add document" icon="file" />
                    </div>
                    <Field label="Stage owner" hint="Gets this stage's tasks">
                      <select value={s.ownerId} onChange={(e) => update(i, { ownerId: e.target.value })} className={cx(inputCls, selectArrow, 'h-9')}>
                        <option value="">Project manager</option>
                        {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </Field>
                  </div>
                </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <button
        type="button"
        onClick={addStage}
        className={cx(
          'flex h-12 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 text-[13px] font-medium text-slate-500 transition hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-800',
          focusRing,
        )}
      >
        <Icon name="plus" size={15} /> Add custom stage
      </button>
    </div>
  );
}

/** Six-dot drag grip. */
function Grip() {
  return (
    <svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true">
      {[2, 8, 14].map((y) => (
        <g key={y}>
          <circle cx="2.5" cy={y} r="1.5" />
          <circle cx="7.5" cy={y} r="1.5" />
        </g>
      ))}
    </svg>
  );
}

function MoveButton({ dir, label, disabled, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={dir === 'up' ? 'Move up' : 'Move down'}
      className={cx(
        'grid h-[30px] w-7 place-items-center text-slate-600 transition hover:bg-brand-50 hover:text-brand-600 disabled:text-slate-300 disabled:hover:bg-transparent',
        dir === 'up' ? 'rounded-tr-xl border-b border-slate-200' : 'rounded-br-xl',
        focusRing,
      )}
    >
      <Icon name="chevron" size={13} className={dir === 'up' ? '-rotate-90' : 'rotate-90'} />
    </button>
  );
}

/** Where a dragged stage will land. */
function DropLine({ className }) {
  return (
    <span aria-hidden="true" className={cx('pointer-events-none absolute inset-x-2 z-10 flex items-center', className)}>
      <span className="h-2.5 w-2.5 rounded-full border-2 border-brand-500 bg-white" />
      <span className="h-0.5 flex-1 rounded-full bg-brand-500" />
    </span>
  );
}

// ---------------------------------------------------------------------------
// 4. Payment plan
// ---------------------------------------------------------------------------
export function StepPayments({ form, set, errors, onReset, resetLabel = 'Reset to template', templateMode = false }) {
  const value = Number(form.contractValue) || 0;
  const total = paymentTotal(form.payments);
  const stages = scheduleStages(form.stages, form.startDate);
  const due = Object.fromEntries(stages.map((s) => [s.key, s.dueDate]));
  const update = (i, patch) => set({ payments: form.payments.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  const ok = Math.round(total) === 100;

  return (
    <div className="flex flex-col gap-4">
      <div className={section}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          {templateMode ? (
            <div>
              <div className="text-xs text-slate-500">Payment plan</div>
              <div className="text-[15px] font-semibold text-slate-900">Shares of the contract value</div>
            </div>
          ) : (
            <div>
              <div className="text-xs text-slate-500">Contract value</div>
              <div className="text-2xl font-semibold tracking-tight tabular-nums text-slate-900">{formatINR(value)}</div>
            </div>
          )}
          <div className={cx('rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums', ok ? 'bg-success-50 text-success-700' : 'bg-warning-50 text-warning-700')}>
            {total}% of 100% planned
          </div>
        </div>
        <div className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-slate-100">
          {form.payments.map((m, i) => (
            <span
              key={m.id}
              className={cx('h-full transition-all duration-500 first:rounded-l-full last:rounded-r-full', SERIES[i % SERIES.length])}
              style={{ width: `${Math.min(Number(m.pct) || 0, 100)}%` }}
            />
          ))}
        </div>
        {errors.payments && <p className="mt-3 rounded-lg bg-danger-50 px-3 py-2 text-[13px] text-danger-700">{errors.payments}</p>}
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-slate-500">Each milestone is due when its stage is due, and raises an invoice at that point.</p>
        <button
          type="button"
          onClick={() => (onReset ? onReset() : set({ payments: templatePayments(form.industry) }))}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
        >
          <Icon name="refresh" size={13} /> {resetLabel}
        </button>
      </div>

      <ol className="flex flex-col gap-2.5">
        {form.payments.map((m, i) => (
          <li key={m.id} className="grid animate-pop grid-cols-2 items-start gap-3 rounded-2xl bg-white p-3.5 shadow-card ring-1 ring-slate-900/[0.05] sm:grid-cols-[1.4fr_0.7fr_1.4fr_auto_auto]">
            <Field label="Milestone" error={errors[`pl-${m.id}`]} className="col-span-2 sm:col-span-1">
              <Input value={m.label} onChange={(e) => update(i, { label: e.target.value })} placeholder="e.g. On installation" error={errors[`pl-${m.id}`]} />
            </Field>
            <Field label="Share" error={errors[`pp-${m.id}`]}>
              <Input value={m.pct} onChange={(e) => update(i, { pct: e.target.value.replace(/[^0-9.]/g, '') })} suffix="%" inputMode="decimal" error={errors[`pp-${m.id}`]} />
            </Field>
            <Field label="Due at stage" error={errors[`ps-${m.id}`]}>
              <Select value={m.stageKey} onChange={(e) => update(i, { stageKey: e.target.value })} error={errors[`ps-${m.id}`]}>
                {!stages.some((s) => s.key === m.stageKey) && <option value={m.stageKey}>Choose a stage…</option>}
                {stages.map((s) => <option key={s.key} value={s.key}>{s.label || 'Untitled stage'}</option>)}
              </Select>
            </Field>
            <div className="pt-6 text-right sm:min-w-[110px]">
              {templateMode ? (
                <div className="text-[13px] font-semibold tabular-nums text-slate-900">{Number(m.pct) || 0}%</div>
              ) : (
                <>
                  <div className="text-[13px] font-semibold tabular-nums text-slate-900">{formatINR((value * (Number(m.pct) || 0)) / 100)}</div>
                  <div className="text-[11px] text-slate-400">{due[m.stageKey] ? `due ${formatDate(due[m.stageKey])}` : '—'}</div>
                </>
              )}
            </div>
            <div className="pt-6">
              <RemoveButton onClick={() => set({ payments: form.payments.filter((_, j) => j !== i) })} disabled={form.payments.length === 1} />
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={() =>
          set({ payments: [...form.payments, { id: newId('ms'), label: '', pct: String(Math.max(0, 100 - total)), stageKey: stages[stages.length - 1]?.key ?? '' }] })
        }
        className={cx(
          'flex h-12 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 text-[13px] font-medium text-slate-500 transition hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-800',
          focusRing,
        )}
      >
        <Icon name="plus" size={15} /> Add milestone
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Review
// ---------------------------------------------------------------------------
export function StepReview({ form, set, customer, manager, users, projectNo, goTo, template, saveBar }) {
  const stages = scheduleStages(form.stages, form.startDate);
  const value = Number(form.contractValue) || 0;
  const byId = Object.fromEntries(users.map((u) => [u.id, u]));
  const firstTasks = stages[0]?.tasks.filter(Boolean) ?? [];

  return (
    <div className="flex flex-col gap-4">
      {saveBar}
      <div className="overflow-hidden rounded-2xl bg-white p-5 text-slate-900 shadow-card ring-1 ring-slate-900/[0.05]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-brand-700">{projectNo} · {template?.name ?? 'Custom'}</div>
            <div className="mt-1 text-xl font-semibold tracking-tight">{customer?.name ?? 'Customer'}</div>
            <div className="mt-0.5 text-[13px] text-slate-500">
              {form.fields.capacity} {form.industry === 'solar' ? 'kW' : 'LPH'} · {form.area} · managed by {manager?.name ?? '—'}
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-semibold tabular-nums">{formatINR(value)}</div>
            <div className="text-xs text-slate-500">{form.source === 'quotation' ? `From ${form.quotationNo}` : 'Blank project'}</div>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
          {[
            ['Starts', formatDate(form.startDate)],
            ['Stages', stages.length],
            ['Handover by', stages.length ? formatDate(stages[stages.length - 1].dueDate) : '—'],
          ].map(([l, v]) => (
            <div key={l} className="rounded-xl bg-slate-50 px-2 py-2">
              <div className="text-slate-500">{l}</div>
              <div className="mt-0.5 font-semibold">{v}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReviewCard title="Stages" onEdit={() => goTo('stages')}>
          <ol className="flex flex-col gap-1.5">
            {stages.map((s, i) => (
              <li key={s.id} className="flex items-center gap-2 text-[13px]">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-[10px] font-semibold text-brand-700">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-slate-700">{s.label}</span>
                <span className="shrink-0 text-xs tabular-nums text-slate-400">{s.days}d · {formatDate(s.dueDate).slice(0, 6)}</span>
              </li>
            ))}
          </ol>
        </ReviewCard>
        <div className="flex flex-col gap-4">
          <ReviewCard title="Payment plan" onEdit={() => goTo('payments')}>
            <ul className="flex flex-col gap-1.5 text-[13px]">
              {form.payments.map((m) => (
                <li key={m.id} className="flex justify-between gap-2">
                  <span className="text-slate-700">{m.pct}% {m.label}</span>
                  <span className="font-medium tabular-nums text-slate-900">{formatINR((value * Number(m.pct)) / 100)}</span>
                </li>
              ))}
            </ul>
          </ReviewCard>
          <ReviewCard title="System" onEdit={() => goTo('system')}>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13px]">
              {form.fieldDefs
                .filter((f) => form.fields[f.key])
                .map((f) => (
                  <div key={f.id} className="min-w-0">
                    <dt className={cx('text-[11px]', f.custom ? 'text-brand-600' : 'text-slate-400')}>{f.label}</dt>
                    <dd className="truncate text-slate-700">
                      {form.fields[f.key]} {f.unit ?? ''}
                    </dd>
                  </div>
                ))}
            </dl>
          </ReviewCard>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReviewCard title={`Starts with ${firstTasks.length} tasks`} onEdit={() => goTo('stages')}>
          <ul className="flex flex-col gap-1.5 text-[13px] text-slate-700">
            {firstTasks.map((tk, i) => (
              <li key={i} className="flex gap-2">
                <Icon name="check" size={13} className="mt-0.5 shrink-0 text-success-500" />
                {tk}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-slate-400">Later stages create their tasks when they start.</p>
        </ReviewCard>
        <ReviewCard title="Team" onEdit={() => goTo('basics')}>
          {form.team.filter((m) => m.userId).length ? (
            <ul className="flex flex-col gap-1.5 text-[13px]">
              {form.team.filter((m) => m.userId).map((m) => (
                <li key={m.id} className="flex justify-between gap-2">
                  <span className="text-slate-700">{byId[m.userId]?.name}</span>
                  <span className="text-xs text-slate-400">{m.role}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-slate-500">Only the project manager for now. Add people later from the project.</p>
          )}
        </ReviewCard>
      </div>

      <Field label="Notes for the team" hint="Optional: access, timings, anything the crew should know">
        <textarea
          value={form.notes}
          onChange={(e) => set({ notes: e.target.value })}
          rows={3}
          placeholder="e.g. Customer available after 4 pm. Ladder access from the back side."
          className={cx(inputCls, 'h-auto py-2.5')}
        />
      </Field>
    </div>
  );
}

// ---------------------------------------------------------------------------
// shared bits
// ---------------------------------------------------------------------------
function Stat({ label, value }) {
  return (
    <div className="rounded-2xl bg-white px-4 py-3 shadow-card ring-1 ring-slate-900/[0.05]">
      <div className="text-[11px] font-medium text-slate-400">{label}</div>
      <div className="mt-0.5 truncate text-[15px] font-semibold tabular-nums text-slate-900">{value}</div>
    </div>
  );
}

function ReviewCard({ title, onEdit, children }) {
  return (
    <div className={cx(section, 'p-4')}>
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[13px] font-semibold text-slate-900">{title}</span>
        <button type="button" onClick={onEdit} className="text-xs font-medium text-brand-700 hover:text-brand-800">
          Edit
        </button>
      </div>
      {children}
    </div>
  );
}

function AddChip({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-2.5 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:bg-brand-50/50 hover:text-brand-800',
        focusRing,
      )}
    >
      <Icon name="plus" size={12} /> {children}
    </button>
  );
}

function RemoveButton({ onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label="Remove"
      className="grid h-10 w-9 place-items-center rounded-lg text-slate-400 transition hover:bg-danger-50 hover:text-danger-600 disabled:opacity-30 disabled:hover:bg-transparent"
    >
      <Icon name="x" size={15} />
    </button>
  );
}
