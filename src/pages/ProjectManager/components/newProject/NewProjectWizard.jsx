import { useEffect, useMemo, useRef, useState } from 'react';
import { INDUSTRIES } from '../../data/stages';
import { blankTemplate, fieldLibrary, paymentsFrom, stagesFrom } from '../../data/templates';
import { templateStore, useTemplates } from '../../data/templateStore';
import {
  applyTemplate,
  buildProject,
  initialForm,
  isTemplateModified,
  nextProjectNo,
  scheduleStages,
  templateChanges,
  templateFromForm,
  validateStep,
} from '../../utils/createProject';
import { formatDate } from '../../utils/date';
import { formatINR } from '../../utils/format';
import { Button, Icon, cx, focusRing } from '../ui';
import { SaveTemplateBar, StepBasics, StepPayments, StepReview, StepStages, StepSystem } from './steps';

const STEPS = [
  { key: 'basics', title: 'Customer & basics', desc: 'Who it is for, who runs it, when it starts', icon: 'users' },
  { key: 'system', title: 'System details', desc: 'Template fields, plus anything custom', icon: 'tool' },
  { key: 'stages', title: 'Stages & tasks', desc: 'The plan, ready from the template', icon: 'columns' },
  { key: 'payments', title: 'Payment plan', desc: 'Milestones that raise invoices', icon: 'rupee' },
  { key: 'review', title: 'Review & create', desc: 'Check everything once', icon: 'check' },
];

/**
 * Full-screen wizard to start a project from the industry template.
 *  data       – merged dashboard data (projects, customers, users, areas, quotations)
 *  quotation  – optional accepted quotation to pre-fill from
 *  onCreate({ project, milestones, tasks, activity })
 */
export default function NewProjectWizard({ open, onClose, onCreate, onManageTemplates, data, industry, role, currentUser, quotation, canConvert }) {
  const isPM = role === 'project_manager';
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(null);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState('');
  const savedTemplates = useTemplates(industry);
  // The picker starts on a blank template; saved templates follow it.
  const blank = useMemo(() => blankTemplate(industry), [industry]);
  const templates = useMemo(() => [blank, ...savedTemplates], [blank, savedTemplates]);
  const allTemplates = useTemplates();
  const canUpdateTemplate = role === 'admin' || role === 'manager';
  const scroller = useRef(null);

  const customers = useMemo(
    () => [...(data?.customers ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [data],
  );
  const managers = useMemo(() => (data?.users ?? []).filter((u) => u.role === 'project_manager'), [data]);
  const staff = useMemo(() => (data?.users ?? []).filter((u) => ['staff', 'project_manager', 'manager'].includes(u.role)), [data]);
  const quotations = useMemo(
    () => (canConvert ? (data?.quotations ?? []).filter((q) => q.industry === industry) : []),
    [data, industry, canConvert],
  );

  useEffect(() => {
    if (!open) return undefined;
    const start = blank;
    setForm(initialForm(industry, { managerId: isPM ? currentUser?.id : '', quotation, template: start }));
    setSavedNote('');
    setStep(0);
    setShowErrors(false);
    setSaving(false);
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  const dirty = useMemo(() => {
    if (!form) return false;
    return Boolean(form.customerId || form.newCustomer.name || form.contractValue || form.area) && form.source !== 'quotation';
  }, [form]);

  const close = () => {
    if (dirty && !window.confirm('Discard this new project? What you entered will be lost.')) return;
    onClose();
  };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  if (!open || !form) return null;

  const template = templates.find((t) => t.id === form.templateId) ?? null;
  const library = fieldLibrary(allTemplates, industry);
  const changes = templateChanges(form, template);

  const changeTemplate = (id) => {
    const next = templates.find((t) => t.id === id);
    if (!next || id === form.templateId) return;
    if (isTemplateModified(form, template) && !window.confirm(`Switch to “${next.name}”? Your changes to fields, stages and payments will be replaced.`)) return;
    setForm((f) => applyTemplate(f, next));
    setSavedNote('');
  };
  const note = (msg) => {
    setSavedNote(msg);
    setTimeout(() => setSavedNote((m) => (m === msg ? '' : m)), 4000);
  };
  const saveAsNew = (name) => {
    const created = templateStore.create(templateFromForm(form, { name, description: template?.blank ? '' : `Based on ${template.name}` }));
    setForm((f) => ({ ...f, templateId: created.id }));
    note(`Saved as “${created.name}”. It's in Settings › Project templates.`);
  };
  const updateTemplate = () => {
    if (!template || !window.confirm(`Update “${template.name}” for future projects? Projects already created won't change.`)) return;
    templateStore.update(template.id, templateFromForm(form, { name: template.name, description: template.description }));
    note(`Updated “${template.name}”.`);
  };
  const saveBar = savedNote ? (
    <div role="status" className="flex animate-pop items-center gap-2.5 rounded-2xl bg-success-50 px-4 py-3 text-[13px] text-success-800 ring-1 ring-inset ring-success-200">
      <Icon name="check" size={15} className="text-success-600" /> {savedNote}
    </div>
  ) : (
    <SaveTemplateBar template={template} changes={changes} canUpdate={canUpdateTemplate && !template?.blank} onSaveNew={saveAsNew} onUpdate={updateTemplate} />
  );

  const current = STEPS[step];
  const errors = showErrors ? validateStep(current.key, form) : {};
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const projectNo = nextProjectNo(data?.projects ?? [], industry);
  const customer = form.customerMode === 'new' ? { name: form.newCustomer.name } : customers.find((c) => c.id === form.customerId);
  const manager = (data?.users ?? []).find((u) => u.id === form.managerId);
  const scheduled = scheduleStages(form.stages, form.startDate);

  // Validate a step without showing errors yet (for the rail's tick marks).
  const stepOk = (k) => Object.keys(validateStep(k, form)).length === 0;

  const next = () => {
    if (Object.keys(validateStep(current.key, form)).length) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const goTo = (key) => {
    const target = STEPS.findIndex((s) => s.key === key);
    // Moving forward requires every step before it to be complete.
    const blocked = STEPS.slice(0, target).find((s) => !stepOk(s.key));
    if (target > step && blocked) {
      setStep(STEPS.indexOf(blocked));
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    setStep(target);
  };

  const prefill = (q) => {
    const keep = { managerId: form.managerId, startDate: form.startDate, team: form.team };
    setForm({ ...initialForm(industry, { managerId: form.managerId, quotation: q ?? undefined, template: template ?? templates[0] }), ...keep });
  };

  const create = async () => {
    const bad = STEPS.slice(0, -1).find((s) => !stepOk(s.key));
    if (bad) {
      setStep(STEPS.indexOf(bad));
      setShowErrors(true);
      return;
    }
    setSaving(true);
    const records = buildProject(form, { projects: data.projects, customers, userId: currentUser?.id });
    await onCreate?.(records);
    setSaving(false);
  };

  const last = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex animate-fade-in bg-slate-900/40 backdrop-blur-sm sm:p-4 lg:p-8" role="dialog" aria-modal="true" aria-labelledby="np-title">
      <div className="m-auto flex h-full w-full max-w-6xl animate-pop overflow-hidden bg-slate-50 shadow-2xl sm:h-[min(92vh,900px)] sm:rounded-3xl">
        {/* Rail */}
        <aside className="hidden w-72 shrink-0 flex-col border-r border-slate-200/70 bg-white p-5 lg:flex">
          <div className="flex items-center gap-2.5">
            <span className={cx('grid h-10 w-10 place-items-center rounded-xl', 'bg-brand-50 text-brand-600')}>
              <Icon name={industry === 'solar' ? 'sun' : 'drop'} size={19} />
            </span>
            <div>
              <div id="np-title" className="text-[15px] font-semibold tracking-tight text-slate-900">New {INDUSTRIES[industry].label} project</div>
              <div className="text-xs text-slate-400">
                {projectNo}
                {template && <span> · {template.name}</span>}
              </div>
            </div>
          </div>

          <ol className="mt-7 flex flex-col gap-1">
            {STEPS.map((s, i) => {
              const active = i === step;
              const done = i < step && stepOk(s.key);
              return (
                <li key={s.key} className="relative">
                  {/* Connector: centred on the circle (8px padding + 6px margin + 12px radius = 26px), from just
                      below this circle (8 + 24 + 4 = 36px) to just above the next (gap 4 + padding 8 − 4 = 8px past). */}
                  {i < STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={cx('absolute left-[26px] top-9 -bottom-2 w-0.5 -translate-x-1/2 rounded-full', i < step ? 'bg-success-300' : 'bg-slate-200')}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => goTo(s.key)}
                    className={cx('relative flex w-full items-start gap-3 rounded-xl p-2 text-left transition', active ? 'bg-brand-50/70' : 'hover:bg-slate-50', focusRing)}
                  >
                    <span
                      className={cx(
                        'ml-1.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold transition',
                        active && 'bg-brand-600 text-white ring-4 ring-brand-100',
                        done && 'bg-success-500 text-white',
                        !active && !done && 'bg-white text-slate-400 ring-1 ring-inset ring-slate-200',
                      )}
                    >
                      {done ? <Icon name="handshake" size={12} /> : i + 1}
                    </span>
                    <span className="min-w-0">
                      <span className={cx('block text-[13px] font-medium', active ? 'text-brand-700' : done ? 'text-slate-700' : 'text-slate-500')}>{s.title}</span>
                      <span className="block text-[11px] leading-snug text-slate-400">{s.desc}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="mt-auto rounded-2xl bg-slate-50 p-4 text-xs ring-1 ring-slate-100">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Summary</div>
            <SummaryRow label="Customer" value={customer?.name || '—'} />
            <SummaryRow label="System" value={form.fields.capacity ? `${form.fields.capacity} ${industry === 'solar' ? 'kW' : 'LPH'}` : '—'} />
            <SummaryRow label="Value" value={Number(form.contractValue) ? formatINR(Number(form.contractValue)) : '—'} />
            <SummaryRow label="Stages" value={`${scheduled.length} · ${scheduled.reduce((n, s) => n + Number(s.days || 0), 0)} days`} />
            <SummaryRow label="Handover by" value={scheduled.length ? formatDate(scheduled[scheduled.length - 1].dueDate) : '—'} />
          </div>
        </aside>

        {/* Main */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-start justify-between gap-3 border-b border-slate-200/70 bg-white/70 px-5 py-4 backdrop-blur sm:px-7">
            <div className="min-w-0">
              <div className="text-xs font-medium text-brand-700">
                Step {step + 1} of {STEPS.length}
                <span className="text-slate-400 lg:hidden"> · New {INDUSTRIES[industry].label} project</span>
              </div>
              <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-slate-900">{current.title}</h2>
              <p className="text-[13px] text-slate-500">{current.desc}</p>
            </div>
            <button type="button" onClick={close} aria-label="Close" className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700', focusRing)}>
              <Icon name="x" size={17} />
            </button>
          </header>
          <div className="h-1 bg-slate-100 lg:hidden">
            <div className="h-full bg-brand-600 transition-all duration-500" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
          </div>

          <div ref={scroller} className="flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
            <div key={current.key} className="mx-auto max-w-3xl animate-fade-up">
              {current.key === 'basics' && (
                <StepBasics
                  form={form}
                  set={set}
                  errors={errors}
                  customers={customers}
                  areas={data?.areas ?? []}
                  managers={managers}
                  staff={staff}
                  quotations={quotations}
                  isPM={isPM}
                  onPrefill={prefill}
                />
              )}
              {current.key === 'system' && (
                <StepSystem
                  form={form}
                  set={set}
                  errors={errors}
                  templates={templates}
                  template={template}
                  library={library}
                  onTemplateChange={changeTemplate}
                  onManageTemplates={onManageTemplates ? () => { onClose(); onManageTemplates(); } : undefined}
                  saveBar={saveBar}
                />
              )}
              {current.key === 'stages' && (
                <StepStages
                  form={form}
                  set={set}
                  errors={errors}
                  managers={managers}
                  staff={staff}
                  resetLabel={template ? `Reset to “${template.name}”` : 'Reset to template'}
                  onReset={template ? () => set({ stages: stagesFrom(template), payments: paymentsFrom(template) }) : undefined}
                />
              )}
              {current.key === 'payments' && (
                <StepPayments
                  form={form}
                  set={set}
                  errors={errors}
                  resetLabel={template ? `Reset to “${template.name}”` : 'Reset to template'}
                  onReset={template ? () => set({ payments: paymentsFrom(template) }) : undefined}
                />
              )}
              {current.key === 'review' && (
                <StepReview
                  form={form}
                  set={set}
                  customer={customer}
                  manager={manager}
                  users={data?.users ?? []}
                  projectNo={projectNo}
                  goTo={goTo}
                  template={template}
                  saveBar={saveBar}
                />
              )}
            </div>
          </div>

          <footer className="flex items-center justify-between gap-3 border-t border-slate-200/70 bg-white px-4 py-3.5 sm:px-7">
            <Button onClick={step ? () => { setShowErrors(false); setStep(step - 1); } : close}>
              {step ? (
                <>
                  <Icon name="chevron" size={14} className="rotate-180" /> Back
                </>
              ) : (
                'Cancel'
              )}
            </Button>
            <div className="flex items-center gap-3">
              {showErrors && Object.keys(errors).length > 0 && (
                <span className="hidden text-xs text-danger-600 sm:inline">Fix the highlighted fields to continue</span>
              )}
              {last ? (
                <Button variant="primary" onClick={create} disabled={saving} className="min-w-[150px]">
                  {saving ? 'Creating…' : (
                    <>
                      <Icon name="check" size={15} /> Create project
                    </>
                  )}
                </Button>
              ) : (
                <Button variant="primary" onClick={next} className="min-w-[130px]">
                  Continue <Icon name="chevron" size={14} />
                </Button>
              )}
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}

function SummaryRow({ label, value }) {
  return (
    <div className="flex justify-between gap-3 py-1">
      <span className="text-slate-400">{label}</span>
      <span className="truncate text-right font-medium text-slate-700">{value}</span>
    </div>
  );
}
