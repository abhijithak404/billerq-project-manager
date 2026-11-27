// Default stage templates per industry (Phase 1: editable copies live per company).
//  days  – planned duration, used for scheduling and the "time in stage" comparison
//  docs  – documents the stage requires before it can be closed
//  form  – Electricity Board form generated at this stage (solar only)

export const INDUSTRIES = {
  solar: { key: 'solar', label: 'Solar' },
  ro: { key: 'ro', label: 'RO Plant' },
};

export const STAGES = {
  solar: [
    { key: 'site_survey', label: 'Site Survey', days: 3, docs: ['Site photos', 'Shadow analysis'] },
    { key: 'feasibility', label: 'Feasibility (Electricity Board Annexure-1)', days: 10, docs: ['Feasibility approval'], form: 'annexure_1' },
    { key: 'design', label: 'Design & Parts List', days: 4, docs: ['Parts list'] },
    { key: 'quotation', label: 'Quotation & Advance', days: 5, docs: ['Signed quotation'] },
    { key: 'registration', label: 'Registration (Annexure-2 / PM Surya Ghar)', days: 10, docs: ['PM Surya Ghar application'], form: 'annexure_2' },
    { key: 'dispatch', label: 'Material Dispatch', days: 5, docs: ['Delivery challan'] },
    { key: 'installation', label: 'Installation', days: 4, docs: ['Installation photos', 'Earthing test'] },
    { key: 'completion', label: 'Completion (Annexure-3)', days: 5, docs: ['Completion form'], form: 'annexure_3' },
    { key: 'net_meter', label: 'Net Meter', days: 15, docs: ['Net meter sanction letter'] },
    { key: 'handover', label: 'Commissioning & Handover', days: 3, docs: ['Handover certificate'] },
  ],
  ro: [
    { key: 'survey_water_test', label: 'Site Survey & Water Test', days: 4, docs: ['Site photos', 'Raw water test report'] },
    { key: 'capacity_design', label: 'Capacity Design', days: 3, docs: ['Design sheet'] },
    { key: 'quotation', label: 'Quotation & Advance', days: 5, docs: ['Signed quotation'] },
    { key: 'procurement', label: 'Procurement', days: 10, docs: [] },
    { key: 'civil_plumbing', label: 'Civil & Plumbing', days: 7, docs: ['Site photos'] },
    { key: 'installation', label: 'Installation', days: 4, docs: ['Installation photos'] },
    { key: 'commissioning', label: 'Commissioning & Water Test', days: 3, docs: ['Treated water test report'] },
    { key: 'training_handover', label: 'Training & Handover', days: 2, docs: ['Training sign-off', 'Handover certificate'] },
  ],
};

export const KSEB_FORMS = {
  annexure_1: { label: 'Annexure-1', purpose: 'Feasibility', stage: 'feasibility' },
  annexure_2: { label: 'Annexure-2', purpose: 'Registration', stage: 'registration' },
  annexure_3: { label: 'Annexure-3', purpose: 'Completion', stage: 'completion' },
};

// Tailwind classes per status (dot = legend swatch, stroke = donut segment).
export const STAGE_STATUS = {
  not_started: { label: 'Not started', dot: 'bg-slate-300', stroke: 'stroke-slate-200' },
  in_progress: { label: 'In progress', dot: 'bg-brand-500', stroke: 'stroke-brand-500' },
  completed: { label: 'Completed', dot: 'bg-success-500', stroke: 'stroke-success-500' },
  delayed: { label: 'Delayed', dot: 'bg-danger-500', stroke: 'stroke-danger-500' },
};

export function stageLabel(industry, key) {
  return STAGES[industry]?.find((s) => s.key === key)?.label ?? key;
}
