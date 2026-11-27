// Ready-made project templates per industry (Phase 1: each company gets an editable copy).
// A template holds everything needed to start a project: system fields, stages with their
// tasks and required documents, the payment plan and the usual team roles.
import { STAGES } from './stages';

export const STAGE_TASKS = {
  // Solar rooftop
  site_survey: ['Visit site and take roof photos', 'Measure shadow-free roof area', 'Check sanctioned load and consumer number', 'Plan earthing and cable route'],
  feasibility: ['Generate Electricity Board Annexure-1 (auto-filled)', 'Submit to Electricity Board section office', 'Follow up feasibility approval'],
  design: ['Prepare panel layout and string design', 'Finalise parts list (BOM)', 'Get customer approval on layout'],
  quotation: ['Share final quotation', 'Collect advance payment', 'Get signed quotation'],
  registration: ['Generate Electricity Board Annexure-2', 'Register on PM Surya Ghar portal', 'Track registration approval'],
  dispatch: ['Raise material request', 'Arrange transport to site', 'Verify materials at site'],
  installation: ['Install mounting structure', 'Mount solar panels', 'Install inverter, ACDB and DCDB', 'Wiring, earthing and lightning arrester', 'Pre-commissioning checks'],
  completion: ['Generate Electricity Board Annexure-3', 'Fill completion form', 'Submit completion to Electricity Board'],
  net_meter: ['Pay net meter testing fee', 'Coordinate net meter installation with Electricity Board', 'Collect net meter sanction letter'],
  handover: ['Commission the system', 'Train the customer', 'Hand over warranty documents', 'Create service account and AMC'],
  // RO plant
  survey_water_test: ['Visit site and check water source', 'Collect raw water sample', 'Lab test: TDS, hardness, iron'],
  capacity_design: ['Calculate required LPH', 'Select membranes and pumps', 'Prepare plant layout and parts list'],
  procurement: ['Order membranes and pressure vessels', 'Order pumps and dosing system', 'Receive and inspect materials'],
  civil_plumbing: ['Prepare plant room or plinth', 'Inlet and outlet plumbing', 'Electrical points and drain line'],
  commissioning: ['Start-up and flush the plant', 'Treated water test report', 'Set dosing levels'],
  training_handover: ['Operator training', 'Hand over manuals and warranty', 'Create service account and AMC'],
};
// RO uses the same names for quotation & installation with different work.
export const RO_TASKS = {
  quotation: STAGE_TASKS.quotation,
  installation: ['Assemble skid and pressure vessels', 'Connect pumps, filters and dosing', 'Leak test'],
};

/**
 * Field definitions. A field is { key, label, type, unit?, options?, required?, default?,
 * placeholder?, hint?, locked? }.
 *  type: 'text' | 'number' | 'select' | 'date' | 'yesno'
 *  locked: the project needs it (capacity sets the project title), so it can't be removed.
 */
export const FIELD_TYPES = [
  { value: 'text', label: 'Text', icon: 'doc' },
  { value: 'number', label: 'Number', icon: 'grid' },
  { value: 'select', label: 'Choice', icon: 'check' },
  { value: 'date', label: 'Date', icon: 'calendar' },
  { value: 'yesno', label: 'Yes / No', icon: 'shield' },
];

const SOLAR_FIELDS = [
  { key: 'capacity', label: 'System capacity', type: 'number', unit: 'kW', required: true, locked: true, placeholder: '5' },
  { key: 'systemType', label: 'System type', type: 'select', options: ['On-grid', 'Off-grid', 'Hybrid'], default: 'On-grid' },
  { key: 'roofType', label: 'Roof type', type: 'select', options: ['RCC flat roof', 'Sheet metal roof', 'Tiled roof', 'Ground mount'], default: 'RCC flat roof' },
  { key: 'phase', label: 'Connection', type: 'select', options: ['Single phase', 'Three phase'], default: 'Single phase' },
  { key: 'consumerNo', label: 'Electricity Board consumer number', type: 'text', placeholder: '13 digit consumer no.', hint: 'Used to fill the Electricity Board annexures' },
  { key: 'sanctionedLoad', label: 'Sanctioned load', type: 'number', unit: 'kW', placeholder: '5' },
  { key: 'panelMake', label: 'Panel make & wattage', type: 'text', default: 'Waaree 540 Wp mono PERC' },
  { key: 'inverterMake', label: 'Inverter make', type: 'text', default: 'Growatt' },
];

const RO_FIELDS = [
  { key: 'capacity', label: 'Plant capacity', type: 'number', unit: 'LPH', required: true, locked: true, placeholder: '500' },
  { key: 'application', label: 'Application', type: 'select', options: ['Drinking water', 'Hotel / restaurant', 'Hospital / lab', 'Industrial process', 'Packaged drinking water'], default: 'Drinking water' },
  { key: 'waterSource', label: 'Raw water source', type: 'select', options: ['Borewell', 'Open well', 'Municipal supply', 'River / pond'], default: 'Borewell' },
  { key: 'rawTds', label: 'Raw water TDS', type: 'number', unit: 'ppm', placeholder: '850', hint: 'From the water test, if done' },
  { key: 'membraneMake', label: 'Membrane make', type: 'text', default: 'Vontron' },
  { key: 'pumpMake', label: 'Pump make', type: 'text', default: 'Grundfos' },
];

export const TEAM_ROLES = ['Site engineer', 'Technician', 'Electrician', 'Plumber', 'Helper', 'Accounts', 'Sales'];
export const SUGGESTED_ROLES = { solar: ['Site engineer', 'Technician', 'Electrician'], ro: ['Site engineer', 'Plumber', 'Technician'] };

let uid = 0;
export const newId = (p = 'x') => `${p}-${Date.now().toString(36)}-${(uid += 1)}`;

/** BillerQ's built-in stages for an industry (the "BillerQ default" a template can reset to). */
export function templateStages(industry) {
  return STAGES[industry].map((s) => ({
    id: newId('st'),
    key: s.key,
    label: s.label,
    days: s.days,
    include: true,
    custom: false,
    form: s.form ?? null,
    docs: [...s.docs],
    tasks: [...((industry === 'ro' && RO_TASKS[s.key]) || STAGE_TASKS[s.key] || [])],
    ownerId: '',
  }));
}

const DEFAULT_PAYMENTS = {
  solar: [
    { label: 'Advance', pct: 30, stageKey: 'quotation' },
    { label: 'On material dispatch', pct: 60, stageKey: 'dispatch' },
    { label: 'On commissioning', pct: 10, stageKey: 'handover' },
  ],
  ro: [
    { label: 'Advance', pct: 40, stageKey: 'quotation' },
    { label: 'On installation', pct: 50, stageKey: 'installation' },
    { label: 'On training & handover', pct: 10, stageKey: 'training_handover' },
  ],
};

export function templatePayments(industry) {
  return DEFAULT_PAYMENTS[industry].map((m) => ({ id: newId('ms'), ...m }));
}

// ---------------------------------------------------------------------------
// Seed templates. Each company starts with these and edits them in
// Settings › Project templates. A template = fields + stages + payment plan.
// ---------------------------------------------------------------------------
const stripIds = (stages) => stages.map(({ id, ownerId, include, ...rest }) => rest);

function commercialSolarStages() {
  const base = stripIds(templateStages('solar'));
  const at = base.findIndex((s) => s.key === 'installation');
  base.splice(at, 0, {
    key: 'structure',
    label: 'Structure fabrication',
    days: 6,
    custom: true,
    form: null,
    docs: ['Structure drawing', 'Fabrication photos'],
    tasks: ['Approve structure drawing', 'Fabricate and galvanise structure', 'Load test on site'],
  });
  base.splice(base.findIndex((s) => s.key === 'handover'), 0, {
    key: 'safety_audit',
    label: 'Safety audit',
    days: 2,
    custom: true,
    form: null,
    docs: ['Safety audit report'],
    tasks: ['Earthing resistance test', 'Fire safety check', 'Sign-off by site engineer'],
  });
  return base.map((s) => (s.key === 'installation' ? { ...s, days: 8 } : s));
}

const NOW = new Date().toISOString();
export const SEED_TEMPLATES = [
  {
    id: 'tpl-solar-res',
    industry: 'solar',
    name: 'Residential rooftop',
    description: 'Homes and small shops, up to 10 kW',
    isDefault: true,
    fields: SOLAR_FIELDS,
    stages: stripIds(templateStages('solar')),
    payments: DEFAULT_PAYMENTS.solar,
    updatedAt: NOW,
  },
  {
    id: 'tpl-solar-com',
    industry: 'solar',
    name: 'Commercial 20 kW+',
    description: 'Schools, hospitals, factories',
    isDefault: false,
    fields: [
      ...SOLAR_FIELDS.map((f) => (f.key === 'phase' ? { ...f, default: 'Three phase' } : f)),
      { key: 'structureType', label: 'Structure type', type: 'select', options: ['Elevated', 'Flush mount', 'Ground mount', 'Carport'], default: 'Elevated' },
      { key: 'transformer', label: 'Transformer capacity', type: 'number', unit: 'kVA', placeholder: '250' },
      { key: 'liaisonOfficer', label: 'Liaison officer needed', type: 'yesno', default: 'Yes' },
    ],
    stages: commercialSolarStages(),
    payments: [
      { label: 'Advance', pct: 20, stageKey: 'quotation' },
      { label: 'On material dispatch', pct: 50, stageKey: 'dispatch' },
      { label: 'On installation', pct: 20, stageKey: 'installation' },
      { label: 'On commissioning', pct: 10, stageKey: 'handover' },
    ],
    updatedAt: NOW,
  },
  {
    id: 'tpl-ro-std',
    industry: 'ro',
    name: 'Commercial RO plant',
    description: 'Hotels, hospitals, institutions',
    isDefault: true,
    fields: RO_FIELDS,
    stages: stripIds(templateStages('ro')),
    payments: DEFAULT_PAYMENTS.ro,
    updatedAt: NOW,
  },
  {
    id: 'tpl-ro-small',
    industry: 'ro',
    name: 'Small RO (up to 250 LPH)',
    description: 'Shops, offices, small apartments',
    isDefault: false,
    fields: RO_FIELDS.filter((f) => ['capacity', 'application', 'waterSource', 'rawTds'].includes(f.key)),
    stages: stripIds(templateStages('ro')).filter((s) => !['civil_plumbing', 'capacity_design'].includes(s.key)),
    payments: [
      { label: 'Advance', pct: 50, stageKey: 'quotation' },
      { label: 'On installation', pct: 50, stageKey: 'installation' },
    ],
    updatedAt: NOW,
  },
];

/**
 * The blank starting point every new project opens with: only the field every project needs
 * (capacity), plus BillerQ's standard stages and payment plan. Not stored; it's a virtual
 * template, so it can't be updated, only saved as a new one.
 */
export const BLANK_ID = 'blank';
export function blankTemplate(industry) {
  const capacity = (industry === 'solar' ? SOLAR_FIELDS : RO_FIELDS).find((f) => f.locked);
  return {
    id: BLANK_ID,
    industry,
    name: 'New template (blank)',
    description: 'Only the required field. Add what this project needs, then save it as a template to reuse.',
    isDefault: false,
    blank: true,
    fields: [capacity],
    stages: stripIds(templateStages(industry)),
    payments: DEFAULT_PAYMENTS[industry],
  };
}

// ---------------------------------------------------------------------------
// Copy helpers: templates are never edited in place by a project.
// ---------------------------------------------------------------------------
export const fieldsFrom = (tpl) => tpl.fields.map((f) => ({ ...f, id: newId('fd'), options: f.options ? [...f.options] : undefined }));
export const stagesFrom = (tpl) =>
  tpl.stages.map((s) => ({ ...s, id: newId('st'), include: true, ownerId: '', docs: [...s.docs], tasks: [...s.tasks] }));
export const paymentsFrom = (tpl) => tpl.payments.map((m) => ({ ...m, id: newId('ms') }));
export const valuesFrom = (fields) => Object.fromEntries(fields.map((f) => [f.key, f.default ?? '']));

/** Every field used by any template of the industry: the "library" for Add field. */
export function fieldLibrary(templates, industry) {
  const seen = new Map();
  templates
    .filter((t) => t.industry === industry)
    .flatMap((t) => t.fields)
    .forEach((f) => {
      const k = f.label.trim().toLowerCase();
      if (!seen.has(k)) seen.set(k, f);
    });
  return [...seen.values()];
}

/** Comparable shape of fields + stages + payments, to tell whether a form differs from its template. */
export function templateSignature({ fields, stages, payments }) {
  return JSON.stringify({
    f: fields.map((f) => [f.key, f.label.trim(), f.type, f.unit ?? '', (f.options ?? []).join('|'), !!f.required]),
    s: stages.filter((x) => x.include !== false).map((x) => [x.key, x.label.trim(), Number(x.days), x.tasks.filter(Boolean), x.docs.filter(Boolean)]),
    p: payments.map((m) => [m.label.trim(), Number(m.pct), m.stageKey]),
  });
}
