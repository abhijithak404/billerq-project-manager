/**
 * Mock for GET /api/project-manager/dashboard
 *
 * Shaped like the real API response so `fetchProjectDashboard` can be swapped for
 * an axios/fetch call without touching the page. All dates are generated relative
 * to "today" so the demo always looks current. Table names in comments refer to the
 * indicative data model in the add-on scope document.
 *
 * Response:
 * {
 *   status: 'success',
 *   generatedAt: ISO datetime,
 *   data: {
 *     company:    { id, name, billing:{ address, gstin, phone, email, bank }, industries: ['solar','ro'], addons: { projectManagement } },
 *     users:      [{ id, name, role }],
 *     areas:      [string],
 *     projects:   [{ id, projectNo, industry, title, capacity:{value,unit}, contractValue,
 *                    customer:{ id, name, phone }, area, managerId, status, startedOn,
 *                    handedOverOn, currentStage, source: 'quotation' | 'manual', quotationNo (null when manual),
 *                    stages:[{ key, label, status, plannedStart, dueDate, startedOn, completedOn,
 *                              documents:[{ label, uploaded }] }],
 *                    handover: { serviceAccountNo, warrantyItems, amcPlan } | null }],   // projects + project_stages + project_documents
 *     quotations: [{ id, quotationNo, industry, customer, area, capacity, value, acceptedOn, preparedBy }], // accepted, not yet converted
 *     customers:  [{ id, name, phone, area }]                                // existing CRM customers, for New Project
 *     forms:      [{ id, projectId, type, status, generatedOn, approvedOn }],   // Electricity Board annexures linked to stages
 *     milestones: [{ id, projectId, label, percent, amount, dueDate, invoiceStatus, invoiceNo, invoicedOn, paidOn,
 *                    receipts:[{ amount, date, mode, reference }] }],                              // project_milestones + receipts
 *                 invoiceStatus: scheduled (stage not reached) | not_invoiced | invoiced | paid
 *     tasks:      [{ id, projectId, stageKey, title, assigneeId, dueDate, priority, status: 'open' | 'done', doneOn, checklist:{done,total} }], // project_tasks
 *     activity:   [{ id, projectId, type, message, userId, at }]              // project_activity_log
 *     expenses:   [{ id, projectId, date, category, description, amount, paidBy, paymentMode,
 *                    billAttached, status: 'approved' | 'pending' }]          // project_expenses
 *   }
 * }
 * Stage status from the API is one of completed | in_progress | not_started.
 * "Delayed" is derived on the client (not completed and past its due date).
 * Form status: to_generate | awaiting (generated, waiting on Electricity Board) | approved.
 */
import { KSEB_FORMS, STAGES } from './stages';
import { RO_TASKS, STAGE_TASKS } from './templates';
import { addDays, startOfWeek, toISODate, today } from '../utils/date';

const TODAY = today();
const iso = toISODate;
const day = (n) => iso(addDays(TODAY, n));
const weekDay = (n) => iso(addDays(startOfWeek(TODAY), n)); // 0 = Monday of this week
const minutesAgo = (m) => new Date(Date.now() - m * 60000).toISOString();

// ---------------------------------------------------------------------------
// Company & people
// ---------------------------------------------------------------------------
const company = {
  id: 'co1',
  name: 'Sunrise Solar & Water Solutions',
  // Printed on invoices (from the company's BillerQ settings).
  billing: {
    address: '2nd Floor, Pallikkara Towers, MG Road, Thrissur, Kerala 680001',
    gstin: '32AAKCS4821M1Z6',
    phone: '+91 487 242 6610',
    email: 'accounts@sunrisesolar.example',
    bank: 'State Bank of India · A/c 4021 8833 1290 · IFSC SBIN0070123',
  },
  industries: ['solar', 'ro'],
  addons: { projectManagement: true },
};

const users = [
  { id: 'u0', name: 'Anil Kumar', role: 'admin' },
  { id: 'u9', name: 'Meera Krishnan', role: 'manager' },
  { id: 'u1', name: 'Arun Menon', role: 'project_manager' },
  { id: 'u2', name: 'Divya Nair', role: 'project_manager' },
  { id: 'u3', name: 'Faisal Rahman', role: 'project_manager' },
  { id: 'u4', name: 'Sreeja Pillai', role: 'project_manager' },
  { id: 's1', name: 'Rahul K', role: 'staff' },
  { id: 's2', name: 'Vishnu Prasad', role: 'staff' },
  { id: 's3', name: 'Anjali Thomas', role: 'staff' },
  { id: 's4', name: 'Nikhil Das', role: 'staff' },
  { id: 's5', name: 'Shibu Joseph', role: 'agent' },
];

const areas = ['Thrissur', 'Kochi', 'Kozhikode', 'Palakkad', 'Kannur'];

// ---------------------------------------------------------------------------
// Projects
//   at:      index of the current stage (active projects)
//   late:    days the current stage is past its due date (0 = on track)
//   cascade: the delay also pushes the following stage(s) past their due dates
//   done:    days ago the project was handed over (completed projects)
//   amc:     AMC plan opted at handover (completed projects)
// ---------------------------------------------------------------------------
const seeds = [
  { n: 101, ind: 'solar', cap: 3, val: 180000, cust: 'Thomas Varghese', area: 'Thrissur', pm: 'u1', at: 1 },
  { n: 102, ind: 'solar', cap: 5, val: 295000, cust: 'Lakshmi Narayanan', area: 'Kochi', pm: 'u2', at: 4, late: 6 },
  { n: 103, ind: 'solar', cap: 10, val: 560000, cust: 'Hotel Malabar Residency', area: 'Kozhikode', pm: 'u3', at: 6 },
  { n: 104, ind: 'solar', cap: 50, val: 2450000, cust: "St. Joseph's Higher Secondary School", area: 'Kannur', pm: 'u1', at: 5, late: 12, cascade: true },
  { n: 105, ind: 'solar', cap: 4, val: 230000, cust: 'Rajesh Menon', area: 'Palakkad', pm: 'u4', at: 8, late: 9 },
  { n: 106, ind: 'solar', cap: 6, val: 340000, cust: 'Fathima Beevi', area: 'Kozhikode', pm: 'u3', at: 2 },
  { n: 107, ind: 'solar', cap: 25, val: 1375000, cust: 'Periyar Spices Exports', area: 'Kochi', pm: 'u2', at: 7 },
  { n: 108, ind: 'solar', cap: 3, val: 185000, cust: 'Suresh Babu P', area: 'Thrissur', pm: 'u1', done: 2, amc: 'AMC Standard · 1 yr' },
  { n: 109, ind: 'solar', cap: 8, val: 440000, cust: 'Mary Kutty Joseph', area: 'Thrissur', pm: 'u4', at: 3, late: 4 },
  { n: 110, ind: 'solar', cap: 15, val: 825000, cust: 'Al-Ameen Hospital', area: 'Kozhikode', pm: 'u3', at: 9 },
  { n: 111, ind: 'solar', cap: 5, val: 290000, cust: 'Gopinathan Nair', area: 'Palakkad', pm: 'u4', done: 6, amc: 'AMC Standard · 1 yr' },
  { n: 112, ind: 'solar', cap: 40, val: 2100000, cust: 'Amrita Textiles', area: 'Palakkad', pm: 'u2', at: 4, late: 18, cascade: true },
  { n: 113, ind: 'solar', cap: 3, val: 182000, cust: 'Abdul Rasheed', area: 'Kannur', pm: 'u1', at: 0 },
  { n: 114, ind: 'solar', cap: 7, val: 395000, cust: 'Sneha Ramachandran', area: 'Kochi', pm: 'u2', done: 41, amc: null },
  { n: 115, ind: 'solar', cap: 12, val: 660000, cust: 'Sree Krishna Temple Trust', area: 'Thrissur', pm: 'u1', at: 6, late: 3 },
  { n: 116, ind: 'solar', cap: 20, val: 1090000, cust: 'Vasudev Rice Mill', area: 'Palakkad', pm: 'u4', at: 7, late: 2 },
  { n: 201, ind: 'ro', cap: 500, val: 380000, cust: 'Hotel Sea Queen', area: 'Kochi', pm: 'u2', at: 3 },
  { n: 202, ind: 'ro', cap: 1000, val: 750000, cust: 'Malabar Dairy Co-op Society', area: 'Kozhikode', pm: 'u3', at: 4, late: 10 },
  { n: 203, ind: 'ro', cap: 250, val: 195000, cust: 'Little Flower Convent', area: 'Thrissur', pm: 'u1', at: 6 },
  { n: 204, ind: 'ro', cap: 2000, val: 1680000, cust: 'Nila Packaged Drinking Water', area: 'Palakkad', pm: 'u4', at: 5, late: 7 },
  { n: 205, ind: 'ro', cap: 750, val: 520000, cust: 'Westhill Diagnostics', area: 'Kozhikode', pm: 'u3', at: 1 },
  { n: 206, ind: 'ro', cap: 1500, val: 1140000, cust: 'Thalassery Fish Processors', area: 'Kannur', pm: 'u1', done: 4, amc: 'AMC Premium · 2 yr' },
  { n: 207, ind: 'ro', cap: 500, val: 360000, cust: 'Green Valley Apartments', area: 'Kochi', pm: 'u2', at: 2, late: 5 },
  { n: 208, ind: 'ro', cap: 250, val: 180000, cust: 'Pallavi Restaurant', area: 'Palakkad', pm: 'u4', at: 0 },
  { n: 209, ind: 'ro', cap: 1000, val: 820000, cust: 'Bethany College Hostel', area: 'Thrissur', pm: 'u1', at: 7 },
];

// Completed stages that were closed without a required document.
const MISSING_DOCS = new Set([
  '103:dispatch:Delivery challan',
  '105:installation:Earthing test',
  '115:registration:PM Surya Ghar application',
  '202:survey_water_test:Raw water test report',
  '108:net_meter:Net meter sanction letter',
  '204:civil_plumbing:Site photos',
]);

// Electricity Board and procurement stages typically overrun their plan; the rest vary a little.
const SLOW = { feasibility: 1.6, registration: 1.5, net_meter: 1.4, procurement: 1.3, civil_plumbing: 1.2 };
const actualDays = (def, n, i) => Math.max(1, Math.round(def.days * (SLOW[def.key] ?? 1) + (((n * 7 + i * 3) % 5) - 2)));

function buildStages(industry, { n, at, late = 0, done, cascade = false }) {
  const defs = STAGES[industry];
  const docs = (def, status, i) =>
    def.docs.map((label) => ({
      label,
      uploaded:
        status === 'completed'
          ? !MISSING_DOCS.has(`${n}:${def.key}:${label}`)
          : status === 'in_progress' && (n + i) % 2 === 1 && label === def.docs[0],
    }));
  const stage = (def, i, status, plannedStart, due, startedOn = null, completedOn = null) => ({
    key: def.key,
    label: def.label,
    status,
    plannedStart: iso(plannedStart),
    dueDate: iso(due),
    startedOn: startedOn && iso(startedOn),
    completedOn: completedOn && iso(completedOn),
    documents: docs(def, status, i),
  });
  // Completed stage that ended on `end`, with its real (not planned) duration.
  const closed = (i, end) => {
    const start = addDays(end, -actualDays(defs[i], n, i));
    return { start, value: stage(defs[i], i, 'completed', start, addDays(start, defs[i].days), start, end) };
  };

  if (done != null) {
    const out = [];
    let end = addDays(TODAY, -done);
    for (let i = defs.length - 1; i >= 0; i -= 1) {
      const c = closed(i, end);
      out.unshift(c.value);
      end = c.start;
    }
    return out;
  }

  const cur = defs[at];
  const curDue = late > 0 ? addDays(TODAY, -late) : addDays(TODAY, Math.max(1, Math.ceil(cur.days / 2)));
  const curStart = addDays(curDue, -cur.days);
  const out = new Array(defs.length);
  out[at] = stage(cur, at, 'in_progress', curStart, curDue, curStart);

  let end = curStart;
  for (let i = at - 1; i >= 0; i -= 1) {
    const c = closed(i, end);
    out[i] = c.value;
    end = c.start;
  }
  // Upcoming stages are re-planned from today unless the delay also pushes them overdue (`cascade`).
  let start = cascade || curDue > TODAY ? curDue : TODAY;
  for (let i = at + 1; i < defs.length; i += 1) {
    const due = addDays(start, defs[i].days);
    out[i] = stage(defs[i], i, 'not_started', start, due);
    start = due;
  }
  return out;
}

const phone = (n) => `+91 9${String(846000000 + n * 7919).slice(0, 9)}`;
// Projects started with "New Project" (no quotation). The rest were converted from a quotation.
const MANUAL = new Set([101, 105, 109, 116, 203, 208]);

const warrantyItems = (s) => (s.ind === 'solar' ? Math.ceil((s.cap * 1000) / 540) + 1 : 5); // panels + inverter, or RO components

const projects = seeds.map((s) => {
  const stages = buildStages(s.ind, s);
  const completed = s.done != null;
  const unit = s.ind === 'solar' ? 'kW' : 'LPH';
  return {
    id: `p${s.n}`,
    projectNo: `${s.ind === 'solar' ? 'SP' : 'RO'}-26-0${s.n}`,
    industry: s.ind,
    title: s.ind === 'solar' ? `${s.cap} kW On-grid Solar System` : `${s.cap} LPH RO Plant`,
    capacity: { value: s.cap, unit },
    contractValue: s.val,
    customer: { id: `c${s.n}`, name: s.cust, phone: phone(s.n) },
    area: s.area,
    managerId: s.pm,
    source: MANUAL.has(s.n) ? 'manual' : 'quotation',
    quotationNo: MANUAL.has(s.n) ? null : `QT-26-0${s.n + 200}`,
    status: completed ? 'completed' : 'active',
    startedOn: stages[0].startedOn,
    handedOverOn: completed ? stages[stages.length - 1].completedOn : null,
    currentStage: completed ? null : stages[s.at].key,
    stages,
    handover: completed
      ? { serviceAccountNo: `SA-26-1${s.n}`, warrantyItems: warrantyItems(s), amcPlan: s.amc }
      : null,
  };
});

const byNo = Object.fromEntries(projects.map((p) => [p.projectNo.slice(-3), p]));

// ---------------------------------------------------------------------------
// Electricity Board forms (solar): derived from where each project is in its stages
// ---------------------------------------------------------------------------
const forms = [];
projects
  .filter((p) => p.industry === 'solar')
  .forEach((p) => {
    const n = Number(p.projectNo.slice(-3));
    const atIdx = p.currentStage ? p.stages.findIndex((s) => s.key === p.currentStage) : p.stages.length;
    Object.entries(KSEB_FORMS).forEach(([type, f]) => {
      const idx = p.stages.findIndex((s) => s.key === f.stage);
      const st = p.stages[idx];
      if (atIdx < idx) return; // not due yet
      const base = { id: `f-${p.id}-${type}`, projectId: p.id, type };
      if (atIdx > idx) {
        forms.push({ ...base, status: 'approved', generatedOn: iso(addDays(st.startedOn, 1)), approvedOn: st.completedOn });
      } else if (n % 2 === 1) {
        forms.push({ ...base, status: 'awaiting', generatedOn: iso(addDays(st.startedOn, 1)), approvedOn: null });
      } else {
        forms.push({ ...base, status: 'to_generate', generatedOn: null, approvedOn: null });
      }
    });
  });

// ---------------------------------------------------------------------------
// Accepted quotations not yet converted to a project
// ---------------------------------------------------------------------------
const quotations = [
  ['QT-26-0418', 'solar', 'Sunitha Raveendran', 'Thrissur', 3, 185000, 1, 's5'],
  ['QT-26-0412', 'solar', 'Babu Thomas', 'Kochi', 5, 285000, 2, 'u2'],
  ['QT-26-0415', 'solar', 'Kalari Ayurveda Resort', 'Kannur', 30, 1620000, 5, 'u0'],
  ['QT-26-0409', 'ro', 'Arafa Hypermarket', 'Kozhikode', 1000, 790000, 9, 'u3'],
  ['QT-26-0402', 'ro', 'Mar Thoma Parish Hall', 'Palakkad', 500, 370000, 14, 's5'],
].map(([quotationNo, industry, name, area, cap, value, daysAgo, preparedBy], i) => ({
  id: `q${i + 1}`,
  quotationNo,
  industry,
  customer: { id: `cq${i + 1}`, name },
  area,
  capacity: { value: cap, unit: industry === 'solar' ? 'kW' : 'LPH' },
  value,
  acceptedOn: day(-daysAgo),
  preparedBy,
}));

// ---------------------------------------------------------------------------
// Payment milestones (open ones this week + a few outside the window + paid advances)
// ---------------------------------------------------------------------------
const openMilestones = [
  ['102', '60% on material dispatch', 0.6, weekDay(4), null],
  ['103', '60% on installation', 0.6, weekDay(1), 'INV/26/0418'],
  ['104', '60% on material dispatch', 0.6, weekDay(0), null],
  ['107', '60% on installation', 0.6, weekDay(2), 'INV/26/0421'],
  ['110', '10% on commissioning', 0.1, weekDay(5), null],
  ['202', '50% on installation', 0.5, weekDay(6), null],
  ['203', '50% on installation', 0.5, weekDay(1), null],
  ['209', '10% on training & handover', 0.1, weekDay(3), 'INV/26/0424'],
  ['116', '60% on installation', 0.6, weekDay(5), null],
  ['115', '60% on installation', 0.6, weekDay(0), 'INV/26/0415'],
  ['112', '60% on material dispatch', 0.6, weekDay(10), null], // next week
  ['204', '50% on installation', 0.5, weekDay(-3), null], // last week
];

const milestones = [
  ...openMilestones.map(([no, label, pct, dueDate, invoiceNo], i) => ({
    id: `m${i + 1}`,
    projectId: byNo[no].id,
    label,
    percent: pct * 100,
    amount: Math.round(byNo[no].contractValue * pct),
    dueDate,
    invoiceStatus: invoiceNo ? 'invoiced' : 'not_invoiced',
    invoiceNo,
    // Invoices go out a few days before the due date; one older one shows ageing.
    invoicedOn: invoiceNo ? iso(addDays(new Date(dueDate), no === '115' ? -34 : no === '209' ? -19 : -3)) : null,
    receipts: [],
  })),
  ...projects.map((p, i) => ({
    id: `ma${i + 1}`,
    projectId: p.id,
    label: p.industry === 'solar' ? '30% advance' : '40% advance',
    percent: p.industry === 'solar' ? 30 : 40,
    amount: Math.round(p.contractValue * (p.industry === 'solar' ? 0.3 : 0.4)),
    dueDate: p.startedOn,
    invoiceStatus: 'paid',
    invoiceNo: `INV/26/0${300 + i}`,
    invoicedOn: p.startedOn,
    paidOn: p.startedOn,
    receipts: [{ amount: Math.round(p.contractValue * (p.industry === 'solar' ? 0.3 : 0.4)), date: p.startedOn, mode: 'bank', reference: `UTR${(704211 + i * 137) % 1000000}` }],
  })),
];

// Complete each project's payment plan: any milestone not listed above is either paid
// (its stage is done) or scheduled for when its stage is due.
const PAYMENT_PLAN = {
  solar: [['60% on material dispatch', 0.6, 'dispatch'], ['10% on commissioning', 0.1, 'handover']],
  ro: [['50% on installation', 0.5, 'installation'], ['10% on training & handover', 0.1, 'training_handover']],
};
projects.forEach((p) => {
  PAYMENT_PLAN[p.industry].forEach(([label, pct, stageKey]) => {
    if (milestones.some((m) => m.projectId === p.id && m.percent === pct * 100)) return;
    const st = p.stages.find((x) => x.key === stageKey);
    const paid = st.status === 'completed';
    milestones.push({
      id: `mp-${p.id}-${stageKey}`,
      projectId: p.id,
      label,
      percent: pct * 100,
      amount: Math.round(p.contractValue * pct),
      dueDate: paid ? st.completedOn : st.dueDate,
      invoiceStatus: paid ? 'paid' : 'scheduled',
      invoiceNo: paid ? `INV/26/0${Number(p.projectNo.slice(-3)) + 100}` : null,
      invoicedOn: paid ? st.completedOn : null,
      paidOn: paid ? st.completedOn : null,
      receipts: paid ? [{ amount: Math.round(p.contractValue * pct), date: st.completedOn, mode: 'bank', reference: `UTR${Number(p.projectNo.slice(-3)) * 7919 % 1000000}` }] : [],
    });
  });
});

// ---------------------------------------------------------------------------
// Tasks: [project, title, assignee, due (days from today), priority, checklist done, checklist total]
// ---------------------------------------------------------------------------
const taskSeeds = [
  ['105', 'Follow up net meter installation with Electricity Board', 'u4', -4, 'high', 0, 2],
  ['104', 'Confirm panel dispatch with distributor', 'u1', -3, 'high', 1, 4],
  ['112', 'Resubmit Annexure-2 with corrected load details', 'u2', -2, 'high', 0, 3],
  ['204', 'Install pre-filter and dosing pump', 's1', -2, 'medium', 3, 6],
  ['202', 'Approve plumbing layout with customer', 's2', -1, 'medium', 2, 3],
  ['113', 'Conduct site survey and shadow analysis', 's2', 0, 'high', 2, 6],
  ['101', 'Submit Annexure-1 feasibility to Electricity Board section office', 'u1', 1, 'high', 1, 3],
  ['106', 'Prepare parts list and string design', 's2', 1, 'medium', 0, 4],
  ['103', 'Install inverter and ACDB', 's1', 2, 'high', 5, 8],
  ['201', 'Follow up membrane & pump order with supplier', 'u2', 2, 'medium', 1, 2],
  ['105', 'Visit Electricity Board for net meter installation date', 'u4', 3, 'high', 0, 1],
  ['205', 'Finalise plant capacity from water test report', 's2', 3, 'medium', 2, 4],
  ['107', 'Generate Annexure-3 completion report', 'u2', 4, 'medium', 1, 3],
  ['209', 'Operator training session at hostel', 's4', 4, 'low', 0, 5],
  ['208', 'Collect raw water sample for TDS test', 's1', 5, 'medium', 0, 3],
  ['110', 'Customer handover and warranty briefing', 's4', 6, 'medium', 2, 7],
  ['202', 'Complete civil work for RO room plinth', 's1', 6, 'high', 1, 5],
  ['116', 'Earthing and lightning arrestor check', 's4', 9, 'low', 0, 4], // outside 7 days
  ['207', 'Send revised quotation', 'u2', 12, 'low', 0, 1],
];

// Follow-ups logged on the project's current stage.
const seededTasks = taskSeeds.map(([no, title, assigneeId, due, priority, done, total], i) => ({
  id: `t${i + 1}`,
  projectId: byNo[no].id,
  stageKey: byNo[no].currentStage ?? byNo[no].stages[byNo[no].stages.length - 1].key,
  title,
  assigneeId,
  dueDate: day(due),
  priority,
  status: 'open',
  checklist: { done, total },
}));

// Every stage's standard task list (from the template), so each stage can show its tasks:
// all done in finished stages, about half done in the current one, open in later ones.
const stageTasks = projects.flatMap((p) => {
  const crew = ['s1', 's2', 's4', p.managerId];
  return p.stages.flatMap((st, si) => {
    const titles = (p.industry === 'ro' && RO_TASKS[st.key]) || STAGE_TASKS[st.key] || [];
    const doneUpTo = st.status === 'completed' ? titles.length : st.status === 'in_progress' ? Math.ceil(titles.length / 2) : 0;
    return titles.map((title, i) => ({
      id: `st-${p.id}-${st.key}-${i}`,
      projectId: p.id,
      stageKey: st.key,
      title,
      assigneeId: crew[(si + i) % crew.length],
      dueDate: st.dueDate,
      priority: 'medium',
      status: i < doneUpTo ? 'done' : 'open',
      doneOn: i < doneUpTo ? st.completedOn ?? st.startedOn : null,
      fromTemplate: true,
    }));
  });
});

const tasks = [...seededTasks, ...stageTasks];

// ---------------------------------------------------------------------------
// Activity feed
// ---------------------------------------------------------------------------
const activitySeeds = [
  ['108', 'service_account_created', 'Service account SA-26-1108, 7 warranty records and 1-yr AMC created', 'u1', 33],
  ['108', 'handed_over', 'Project handed over to customer', 'u1', 35],
  ['103', 'stage_moved', 'Moved to Installation', 'u3', 80],
  ['107', 'kseb_form', 'Electricity Board Annexure-3 generated', 'u2', 140],
  ['102', 'payment_received', 'Payment received: ₹88,500 (30% advance)', 's3', 210],
  ['209', 'stage_moved', 'Moved to Training & Handover', 'u1', 330],
  ['110', 'document_uploaded', 'Uploaded net meter sanction letter', 'u3', 460],
  ['101', 'kseb_form', 'Electricity Board Annexure-1 generated', 'u1', 620],
  ['204', 'document_uploaded', 'Uploaded raw water test report', 's2', 900],
  ['206', 'handed_over', 'Project handed over to customer', 'u1', 1500],
  ['116', 'stage_moved', 'Moved to Completion (Annexure-3)', 'u4', 1800],
  ['201', 'payment_received', 'Payment received: ₹1,52,000 (40% advance)', 's3', 2600],
  ['113', 'quotation_converted', 'Converted from quotation QT-26-0313', 'u0', 3100],
  ['208', 'project_created', 'New project created (no quotation)', 'u4', 2900],
  ['112', 'document_uploaded', 'Uploaded PM Surya Ghar registration receipt', 'u2', 3300],
  ['205', 'stage_moved', 'Moved to Capacity Design', 'u3', 4200],
  ['111', 'handed_over', 'Project handed over to customer', 'u4', 8640],
];

const activity = activitySeeds.map(([no, type, message, userId, mins], i) => ({
  id: `a${i + 1}`,
  projectId: byNo[no].id,
  type,
  message,
  userId,
  at: minutesAgo(mins),
}));

// ---------------------------------------------------------------------------
// Expenses: what each stage typically costs, from a ₹60 cup of tea to a truck hire.
// [category, description, min ₹, max ₹, scales with system size?]
// ---------------------------------------------------------------------------
const STAGE_EXPENSES = {
  site_survey: [['travel', 'Fuel for site visit', 300, 900], ['food', 'Tea & snacks at site', 60, 200], ['misc', 'Measuring tape & marker', 80, 250]],
  survey_water_test: [['travel', 'Fuel for site visit', 300, 900], ['local_purchase', 'Sample bottles & TDS strips', 150, 600]],
  feasibility: [['fees', 'Electricity Board feasibility application fee', 1000, 2500], ['travel', 'Auto fare to Electricity Board section office', 120, 400], ['misc', 'Photocopies of documents', 50, 250]],
  design: [['misc', 'Printouts of layout drawings', 80, 300], ['travel', 'Second site visit for measurements', 250, 700]],
  capacity_design: [['misc', 'Printouts of design sheet', 80, 300]],
  quotation: [['travel', 'Travel for customer meeting', 200, 700], ['food', 'Tea with customer', 60, 180]],
  registration: [['fees', 'Electricity Board registration fee', 1000, 5000], ['travel', 'Bus fare to Electricity Board office', 80, 300], ['misc', 'Notary & stamp paper', 100, 500]],
  procurement: [['transport', 'Freight for membranes & pumps', 1500, 6000, true], ['misc', 'Courier charges', 100, 500]],
  dispatch: [['transport', 'Truck hire for material dispatch', 2500, 9000, true], ['labour', 'Loading & unloading charges', 500, 2000, true]],
  installation: [
    ['labour', 'Installation crew wages (day 1)', 2000, 6000, true],
    ['labour', 'Installation crew wages (day 2)', 2000, 6000, true],
    ['food', 'Lunch for installation crew', 400, 1500],
    ['local_purchase', 'Bolts, clamps & cable ties', 200, 1800],
    ['rental', 'Scaffolding / ladder rental', 800, 4000, true],
    ['travel', 'Fuel for crew vehicle', 500, 1500],
  ],
  civil_plumbing: [['labour', 'Mason & plumber wages', 2000, 8000, true], ['local_purchase', 'Cement, PVC pipes & fittings', 1500, 7000, true], ['food', 'Tea & snacks for workers', 100, 400]],
  completion: [['misc', 'Earthing test & report', 300, 1200], ['travel', 'Travel to Electricity Board office', 150, 500]],
  net_meter: [['fees', 'Net meter testing fee', 500, 2000], ['travel', 'Follow-up visits to Electricity Board', 200, 700]],
  commissioning: [['local_purchase', 'Chemicals for water test', 300, 1200], ['travel', 'Fuel for commissioning visit', 300, 900]],
  handover: [['misc', 'Handover kit & printing', 200, 800], ['food', 'Sweets at handover', 200, 600]],
  training_handover: [['misc', 'Training material printing', 150, 600], ['food', 'Refreshments at training', 200, 600]],
};

const expenses = [];
projects.forEach((p) => {
  const n = Number(p.projectNo.slice(-3));
  let seed = n * 7919;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const size = p.industry === 'solar' ? 1 + p.capacity.value / 15 : 1 + p.capacity.value / 800;
  const crew = ['s1', 's2', 's4', p.managerId];
  p.stages
    .filter((st) => st.startedOn)
    .forEach((st) => {
      const from = new Date(st.startedOn);
      const to = st.completedOn ? new Date(st.completedOn) : TODAY;
      const span = Math.max(0, Math.round((to - from) / 86400000));
      (STAGE_EXPENSES[st.key] ?? []).forEach(([category, description, min, max, scales], i) => {
        if (rnd() < 0.15) return; // not every stage incurs every cost
        if (category === 'rental' && size < 1.6) return; // small rooftops don't need scaffolding
        let amount = min + rnd() * (max - min);
        if (scales) amount *= Math.min(size, 4);
        amount = Math.max(20, Math.round(amount / 10) * 10);
        const date = addDays(from, Math.min(span, Math.round(rnd() * span)));
        const ageDays = Math.round((TODAY - date) / 86400000);
        expenses.push({
          id: `e-${p.id}-${st.key}-${i}`,
          projectId: p.id,
          date: iso(date),
          category,
          description,
          amount,
          paidBy: crew[Math.floor(rnd() * crew.length)],
          paymentMode: amount < 1000 ? (rnd() < 0.5 ? 'cash' : 'upi') : rnd() < 0.6 ? 'upi' : 'bank',
          billAttached: amount >= 1000 ? rnd() > 0.1 : rnd() > 0.45,
          status: ageDays <= 4 && rnd() < 0.65 ? 'pending' : 'approved',
        });
      });
    });
});

// Existing BillerQ customers (from projects, quotations, plus a few without either yet).
const customers = [
  ...projects.map((p) => ({ ...p.customer, area: p.area })),
  ...quotations.map((q) => ({ ...q.customer, phone: phone(Number(q.id.slice(1)) + 400), area: q.area })),
  ...[
    ['Joseph Antony', 'Kochi'],
    ['Shanthi Krishnan', 'Thrissur'],
    ['Royal Bakers & Confectioners', 'Kozhikode'],
    ['Govt. LP School, Mattannur', 'Kannur'],
    ['Haritha Farms', 'Palakkad'],
    ['Seena Abdul Kader', 'Kozhikode'],
  ].map(([name, area], i) => ({ id: `cx${i + 1}`, name, phone: phone(500 + i), area })),
];

export const mockProjectDashboard = {
  status: 'success',
  generatedAt: new Date().toISOString(),
  data: { company, users, areas, projects, quotations, customers, forms, milestones, tasks, activity, expenses },
};

/**
 * Drop-in replacement point for the real API:
 *   export const fetchProjectDashboard = (params) =>
 *     api.get('/project-manager/dashboard', { params }).then((r) => r.data);
 *
 * Note: the real endpoint should apply the role scope and add-on check server-side as well.
 * `simulate` is for the demo only: 'empty' | 'error' | 'slow' | 'disabled' | 'water_only' | 'solar_only'.
 */
/** Demo: the same data as a company that runs only one industry. */
function onlyIndustry(base, industry, name) {
  const ids = new Set(base.projects.filter((p) => p.industry === industry).map((p) => p.id));
  const keep = (rows) => rows.filter((r) => ids.has(r.projectId));
  return {
    ...base,
    company: { ...base.company, name, industries: [industry] },
    projects: base.projects.filter((p) => ids.has(p.id)),
    quotations: base.quotations.filter((q) => q.industry === industry),
    forms: keep(base.forms),
    milestones: keep(base.milestones),
    tasks: keep(base.tasks),
    activity: keep(base.activity),
    expenses: keep(base.expenses),
  };
}

/** Industries each demo mode's company runs (the host app knows this from company settings). */
export const DEMO_INDUSTRIES = { water_only: ['ro'], solar_only: ['solar'] };

export function fetchProjectDashboard({ simulate } = {}) {
  const delay = simulate === 'slow' ? 2500 : 700;
  const base = mockProjectDashboard.data;
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (simulate === 'error') return reject(new Error('Could not load the dashboard.'));
      let data = base;
      if (simulate === 'empty') {
        data = { ...base, projects: [], quotations: [], forms: [], milestones: [], tasks: [], activity: [], expenses: [] };
      } else if (simulate === 'disabled') {
        data = { ...base, company: { ...base.company, addons: { projectManagement: false } } };
      } else if (simulate === 'water_only') {
        data = onlyIndustry(base, 'ro', 'Pure Drop Water Systems');
      } else if (simulate === 'solar_only') {
        data = onlyIndustry(base, 'solar', 'Sunrise Solar Energy');
      }
      return resolve({ ...mockProjectDashboard, data });
    }, delay);
  });
}
