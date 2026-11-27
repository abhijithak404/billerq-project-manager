// New-project helpers: the wizard's starting state, stage scheduling, validation, and the
// records a created project produces (project, milestones, first tasks, activity).
// The real app would POST the form to /api/projects; buildProject mirrors what the API returns.
import { fieldsFrom, paymentsFrom, stagesFrom, templateSignature, valuesFrom } from '../data/templates';
import { addDays, parseDate, toISODate, today } from './date';

/**
 * Starting state for the wizard, from a template (fields + stages + payments).
 * `quotation` (optional) pre-fills customer, capacity and value.
 */
export function initialForm(industry, { managerId, quotation, template } = {}) {
  const fieldDefs = template ? fieldsFrom(template) : [];
  const fields = valuesFrom(fieldDefs);
  if (quotation) fields.capacity = String(quotation.capacity.value);
  return {
    industry,
    templateId: template?.id ?? '',
    source: quotation ? 'quotation' : 'manual',
    quotationId: quotation?.id ?? '',
    quotationNo: quotation?.quotationNo ?? '',
    customerMode: 'existing',
    customerId: quotation?.customer.id ?? '',
    customerName: quotation?.customer.name ?? '',
    newCustomer: { name: '', phone: '', address: '' },
    area: quotation?.area ?? '',
    managerId: managerId ?? '',
    startDate: toISODate(today()),
    contractValue: quotation ? String(quotation.value) : '',
    fieldDefs,
    fields,
    stages: template ? stagesFrom(template) : [],
    payments: template ? paymentsFrom(template) : [],
    team: [],
    notes: '',
  };
}

/** Swap the template under a form: fields, stages and payments change; everything else is kept. */
export function applyTemplate(form, template) {
  const fieldDefs = fieldsFrom(template);
  // Keep only what the user actually entered (values that differ from the old template's default)
  // for fields that exist in both; everything else takes the new template's default.
  const oldDefault = Object.fromEntries(form.fieldDefs.map((f) => [f.key, f.default ?? '']));
  const typed = (k) => form.fields[k] !== undefined && form.fields[k] !== '' && form.fields[k] !== oldDefault[k];
  const fields = { ...valuesFrom(fieldDefs), ...Object.fromEntries(fieldDefs.filter((f) => typed(f.key)).map((f) => [f.key, form.fields[f.key]])) };
  return { ...form, templateId: template.id, fieldDefs, fields, stages: stagesFrom(template), payments: paymentsFrom(template) };
}

/** True when the form's fields, stages or payments differ from its template. */
export function isTemplateModified(form, template) {
  if (!template) return false;
  return templateSignature({ fields: form.fieldDefs, stages: form.stages, payments: form.payments }) !== templateSignature(template);
}

/** What changed, for the "Save as template" prompt. */
export function templateChanges(form, template) {
  if (!template) return [];
  const out = [];
  const a = templateSignature({ fields: form.fieldDefs, stages: [], payments: [] });
  const b = templateSignature({ fields: template.fields, stages: [], payments: [] });
  if (a !== b) out.push('fields');
  if (templateSignature({ fields: [], stages: form.stages, payments: [] }) !== templateSignature({ fields: [], stages: template.stages, payments: [] })) out.push('stages');
  if (templateSignature({ fields: [], stages: [], payments: form.payments }) !== templateSignature({ fields: [], stages: [], payments: template.payments })) out.push('payment plan');
  return out;
}

/** A template built from the wizard's current fields, stages and payments. */
export function templateFromForm(form, { name, description = '' }) {
  return {
    industry: form.industry,
    name: name.trim(),
    description,
    fields: form.fieldDefs.map(({ id, ...f }) => f),
    stages: form.stages.filter((s) => s.include !== false).map(({ id, ownerId, include, ...s }) => ({ ...s, tasks: s.tasks.filter(Boolean), docs: s.docs.filter(Boolean) })),
    payments: form.payments.map(({ id, ...m }) => ({ ...m, pct: Number(m.pct) })),
  };
}

/** Planned start / due date for every included stage, back to back from the start date. */
export function scheduleStages(stages, startDate) {
  let cursor = parseDate(startDate || toISODate(today()));
  return stages
    .filter((s) => s.include)
    .map((s) => {
      const start = cursor;
      const due = addDays(start, Math.max(1, Number(s.days) || 1));
      cursor = due;
      return { ...s, plannedStart: toISODate(start), dueDate: toISODate(due) };
    });
}

export function nextProjectNo(projects, industry, now = today()) {
  const prefix = industry === 'solar' ? 'SP' : 'RO';
  const yy = String(now.getFullYear()).slice(2);
  const nums = projects.filter((p) => p.industry === industry).map((p) => Number(p.projectNo.split('-').pop()));
  const next = (nums.length ? Math.max(...nums) : industry === 'solar' ? 100 : 200) + 1;
  return `${prefix}-${yy}-${String(next).padStart(4, '0')}`;
}

export const paymentTotal = (payments) => payments.reduce((s, m) => s + (Number(m.pct) || 0), 0);

/** Per-step validation. Returns { field: message } — empty when the step is complete. */
export function validateStep(step, form) {
  const e = {};
  if (step === 'basics') {
    if (form.customerMode === 'existing' && !form.customerId) e.customer = 'Choose a customer, or add a new one.';
    if (form.customerMode === 'new') {
      if (!form.newCustomer.name.trim()) e.customerName = 'Enter the customer name.';
      if (!/^\+?[0-9 ]{10,14}$/.test(form.newCustomer.phone.trim())) e.customerPhone = 'Enter a 10-digit mobile number.';
    }
    if (!form.area) e.area = 'Choose the area.';
    if (!form.managerId) e.managerId = 'Assign a project manager.';
    if (!form.startDate) e.startDate = 'Pick a start date.';
    if (!(Number(form.contractValue) > 0)) e.contractValue = 'Enter the contract value.';
  }
  if (step === 'system') {
    form.fieldDefs.forEach((f) => {
      const v = form.fields[f.key];
      if (!f.required) return;
      if (f.type === 'number' ? !(Number(v) > 0) : !String(v ?? '').trim()) e[f.key] = `Enter the ${f.label.toLowerCase()}.`;
    });
  }
  if (step === 'stages') {
    const included = form.stages.filter((s) => s.include);
    if (!included.length) e.stages = 'Keep at least one stage.';
    included.forEach((s) => {
      if (!s.label.trim()) e[`stage-${s.id}`] = 'Name this stage.';
      if (!(Number(s.days) >= 1)) e[`days-${s.id}`] = 'At least 1 day.';
    });
  }
  if (step === 'payments') {
    const total = paymentTotal(form.payments);
    if (Math.round(total) !== 100) e.payments = `Milestones add up to ${total}%. They need to total 100%.`;
    const included = new Set(form.stages.filter((s) => s.include).map((s) => s.key));
    form.payments.forEach((m) => {
      if (!m.label.trim()) e[`pl-${m.id}`] = 'Name this milestone.';
      if (!(Number(m.pct) > 0)) e[`pp-${m.id}`] = 'Above 0%.';
      if (!included.has(m.stageKey)) e[`ps-${m.id}`] = 'Link it to a stage in this project.';
    });
  }
  return e;
}

/** The records a new project creates, in the same shape as the dashboard API. */
export function buildProject(form, { projects, customers, userId }) {
  const now = new Date();
  const todayIso = toISODate(today());
  const unit = form.industry === 'solar' ? 'kW' : 'LPH';
  const cap = Number(form.fields.capacity);
  const id = `p-new-${now.getTime()}`;
  const projectNo = nextProjectNo(projects, form.industry);
  const scheduled = scheduleStages(form.stages, form.startDate);
  const started = form.startDate <= todayIso;

  const customer =
    form.customerMode === 'new'
      ? { id: `c-new-${now.getTime()}`, name: form.newCustomer.name.trim(), phone: form.newCustomer.phone.trim(), address: form.newCustomer.address.trim() }
      : customers.find((c) => c.id === form.customerId);

  const stages = scheduled.map((s, i) => ({
    key: s.key,
    label: s.label.trim(),
    status: i === 0 && started ? 'in_progress' : 'not_started',
    plannedStart: s.plannedStart,
    dueDate: s.dueDate,
    plannedDays: Number(s.days),
    startedOn: i === 0 && started ? form.startDate : null,
    completedOn: null,
    documents: s.docs.map((label) => ({ label, uploaded: false })),
    taskTemplates: s.tasks,
    ownerId: s.ownerId || form.managerId,
  }));

  const project = {
    id,
    projectNo,
    industry: form.industry,
    title: form.industry === 'solar' ? `${cap} kW ${form.fields.systemType || ''} Solar System`.replace(/\s+/g, ' ') : `${cap} LPH RO Plant`,
    capacity: { value: cap, unit },
    contractValue: Math.round(Number(form.contractValue)),
    customer,
    area: form.area,
    managerId: form.managerId,
    source: form.source,
    quotationNo: form.source === 'quotation' ? form.quotationNo : null,
    status: 'active',
    startedOn: form.startDate,
    handedOverOn: null,
    currentStage: stages[0].key,
    stages,
    handover: null,
    templateId: form.templateId,
    // System details as recorded: label, value and unit for every field on the project.
    details: form.fieldDefs.map((f) => ({ key: f.key, label: f.label, value: form.fields[f.key] ?? '', unit: f.unit ?? '', custom: !!f.custom })),
    team: form.team.filter((m) => m.userId),
    notes: form.notes.trim(),
  };

  const stageDue = Object.fromEntries(stages.map((s) => [s.key, s.dueDate]));
  const milestones = form.payments.map((m, i) => ({
    id: `${id}-m${i}`,
    projectId: id,
    label: `${m.pct}% ${m.label.trim().toLowerCase()}`,
    percent: Number(m.pct),
    amount: Math.round((project.contractValue * Number(m.pct)) / 100),
    dueDate: stageDue[m.stageKey],
    invoiceStatus: m.stageKey === stages[0].key || i === 0 ? 'not_invoiced' : 'scheduled',
    invoiceNo: null,
  }));

  // Tasks for the first stage now; later stages get theirs (from taskTemplates) when they start.
  const first = stages[0];
  const span = Math.max(1, Math.round((parseDate(first.dueDate) - parseDate(first.plannedStart)) / 86400000));
  const tasks = first.taskTemplates.map((title, i) => ({
    id: `${id}-t${i}`,
    projectId: id,
    title,
    assigneeId: first.ownerId,
    dueDate: toISODate(addDays(first.plannedStart, Math.min(span, Math.ceil(((i + 1) * span) / first.taskTemplates.length)))),
    priority: i === 0 ? 'high' : 'medium',
    status: 'open',
    checklist: { done: 0, total: 0 },
  }));

  const activity = [
    {
      id: `${id}-a0`,
      projectId: id,
      type: form.source === 'quotation' ? 'quotation_converted' : 'project_created',
      message: form.source === 'quotation' ? `Project created from quotation ${form.quotationNo}` : 'New project created from the template',
      userId,
      at: now.toISOString(),
    },
  ];

  return { project, milestones, tasks, activity };
}
