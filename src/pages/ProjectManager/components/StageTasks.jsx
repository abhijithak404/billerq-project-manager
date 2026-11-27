// Stage timeline where every stage opens to show its tasks. One stage is open at a time;
// the current stage starts open. Inside, tasks can be ticked done (or undone), reassigned,
// re-dated, and new tasks added to the stage.
import { useState } from 'react';
import { toISODate, today } from '../utils/date';
import { initials } from '../utils/format';
import { Badge, Button, Icon, cx, focusRing, selectArrow, surface } from './ui';

const STAGE_BADGE = {
  completed: { tone: 'success', label: 'Completed' },
  in_progress: { tone: 'info', label: 'In progress' },
  delayed: { tone: 'danger', label: 'Delayed' },
  not_started: { tone: 'neutral', label: 'Not started' },
};
const STEP = {
  completed: 'bg-success-500 text-white',
  in_progress: 'bg-brand-600 text-white',
  delayed: 'bg-danger-500 text-white',
  not_started: 'bg-white text-slate-400 ring-1 ring-inset ring-slate-300',
};
const TASK = {
  done: { label: 'Done', className: 'text-success-700' },
  ongoing: { label: 'Ongoing', className: 'text-brand-700' },
  not_started: { label: 'Not started', className: 'text-slate-400' },
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (iso) => {
  if (!iso) return '';
  const [, m, d] = iso.split('-');
  return `${d} ${MONTHS[Number(m) - 1]}`;
};
const COLS = 'md:grid md:grid-cols-[minmax(0,1fr)_120px_120px_56px_118px_20px] md:items-center md:gap-3';
const mini = cx(
  'h-8 rounded-md border-0 bg-transparent pl-2 text-xs text-slate-700 ring-1 ring-inset ring-transparent transition hover:bg-white hover:ring-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500',
);

/**
 *  view        buildProjectView() result (uses stages, stageTasks, current, project)
 *  people      [{ id, name }] tasks can be assigned to
 *  onToggleTask(task) · onUpdateTask(task, patch) · onAddTask(stage, { title, assigneeId, dueDate })
 */
export default function StageTasks({ view, people = [], onToggleTask, onUpdateTask, onAddTask, className = '' }) {
  const { stages, stageTasks, current, project } = view;
  const [openKey, setOpenKey] = useState(current?.key ?? null);

  return (
    <section className={cx(surface, 'relative isolate flex min-w-0 flex-col overflow-hidden', className)}>
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div className="flex min-w-[12rem] flex-1 items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
            <Icon name="columns" size={17} />
          </span>
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold tracking-tight text-slate-900">Stages & Tasks</h3>
            <p className="mt-0.5 text-[13px] text-slate-500">Planned against actual dates. Tap a stage to see and update its tasks.</p>
          </div>
        </div>
      </header>

      <div className="mt-3">
        {/* Column labels (md and up) */}
        <div className={cx('hidden border-y border-slate-100 bg-slate-50/80 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500', COLS)}>
          <span>Stage</span>
          <span>Planned</span>
          <span>Actual</span>
          <span className="text-right">Days</span>
          <span>Status</span>
          <span />
        </div>

        <ol className="divide-y divide-slate-100 border-t border-slate-100 md:border-t-0">
          {stages.map((st, i) => {
            const tasks = stageTasks?.[st.key] ?? [];
            const done = tasks.filter((t) => t.status === 'done').length;
            const open = openKey === st.key;
            const isCurrent = st.key === project.currentStage;
            const over = st.actualDays != null && st.plannedDays != null && st.actualDays > st.plannedDays;
            const b = STAGE_BADGE[st.status];
            return (
              <li key={st.key} className={cx(isCurrent && !open && 'bg-brand-50/30')}>
                <button
                  type="button"
                  onClick={() => setOpenKey(open ? null : st.key)}
                  aria-expanded={open}
                  aria-controls={`stage-panel-${st.key}`}
                  className={cx('w-full px-4 py-3 text-left transition hover:bg-slate-50/80 sm:px-5', COLS, open && 'bg-slate-50/80', focusRing, 'focus-visible:ring-inset focus-visible:ring-offset-0')}
                >
                  {/* Stage */}
                  <span className="flex min-w-0 items-center gap-3">
                    <span className={cx('grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold', STEP[st.status])}>
                      {st.status === 'completed' ? <Icon name="handshake" size={13} /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cx('block truncate text-[13px] font-medium', st.status === 'not_started' ? 'text-slate-500' : 'text-slate-900')}>{st.label}</span>
                      <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-slate-500">
                        <span className={cx(tasks.length && done === tasks.length && 'text-success-700')}>
                          Tasks {done}/{tasks.length}
                        </span>
                        {st.docsTotal > 0 && st.startedOn && (
                          <span className={cx(st.status === 'completed' && st.docsUploaded < st.docsTotal && 'text-danger-600')}>
                            Docs {st.docsUploaded}/{st.docsTotal}
                          </span>
                        )}
                        <span className="md:hidden">
                          {short(st.plannedStart)} – {short(st.dueDate)}
                        </span>
                      </span>
                    </span>
                    <span className="shrink-0 md:hidden">
                      <Badge tone={b.tone}>{st.status === 'delayed' ? `${st.overdueBy}d late` : b.label}</Badge>
                    </span>
                    <Icon name="chevron" size={15} className={cx('shrink-0 text-slate-400 transition-transform md:hidden', open ? '-rotate-90' : 'rotate-90')} />
                  </span>
                  {/* Planned / Actual / Days / Status (md and up) */}
                  <span className="hidden whitespace-nowrap text-xs text-slate-500 md:block">
                    {short(st.plannedStart)} – {short(st.dueDate)}
                  </span>
                  <span className="hidden whitespace-nowrap text-xs text-slate-700 md:block">
                    {st.startedOn ? `${short(st.startedOn)} – ${st.completedOn ? short(st.completedOn) : 'now'}` : <span className="text-slate-300">—</span>}
                  </span>
                  <span className="hidden text-right text-xs tabular-nums md:block">
                    {st.actualDays != null ? (
                      <>
                        <span className={cx('font-semibold', over ? 'text-warning-700' : 'text-slate-900')}>{st.actualDays}</span>
                        <span className="text-slate-400">/{st.plannedDays}</span>
                      </>
                    ) : (
                      <span className="text-slate-400">{st.plannedDays}</span>
                    )}
                  </span>
                  <span className="hidden md:block">
                    <Badge tone={b.tone}>{st.status === 'delayed' ? `${st.overdueBy}d late` : b.label}</Badge>
                  </span>
                  <Icon name="chevron" size={15} className={cx('hidden text-slate-400 transition-transform md:block', open ? '-rotate-90' : 'rotate-90')} />
                </button>

                {/* Tasks panel */}
                <div id={`stage-panel-${st.key}`} className={cx('grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')} inert={open ? undefined : ''}>
                  <div className="overflow-hidden">
                    <div className="border-t border-slate-100 bg-slate-50/60 px-4 pb-4 pt-2 sm:px-5 md:pl-[3.75rem]">
                      {tasks.length === 0 ? (
                        <p className="py-3 text-[13px] text-slate-500">No tasks on this stage yet.</p>
                      ) : (
                        <ul className="divide-y divide-slate-200/70">
                          {tasks.map((t) => (
                            <TaskRow key={t.id} t={t} people={people} onToggle={() => onToggleTask(t)} onUpdate={(patch) => onUpdateTask(t, patch)} />
                          ))}
                        </ul>
                      )}
                      <AddTask stage={st} people={people} defaultAssignee={project.managerId} onAdd={(task) => onAddTask(st, task)} />
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function TaskRow({ t, people, onToggle, onUpdate }) {
  const s = TASK[t.taskStatus];
  const done = t.status === 'done';
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5">
      <button
        type="button"
        onClick={onToggle}
        role="checkbox"
        aria-checked={done}
        aria-label={done ? `Mark “${t.title}” not done` : `Mark “${t.title}” done`}
        className={cx(
          'grid h-5 w-5 shrink-0 place-items-center rounded-full ring-1 ring-inset transition',
          done ? 'bg-success-500 text-white ring-success-500' : 'bg-white text-transparent ring-slate-300 hover:text-slate-300 hover:ring-success-500',
          focusRing,
        )}
      >
        <Icon name="handshake" size={11} />
      </button>
      <div className="min-w-0 flex-1 basis-48">
        <div className={cx('text-[13px] leading-snug', done ? 'text-slate-500 line-through decoration-slate-300' : 'text-slate-800')}>{t.title}</div>
        <div className="mt-0.5 text-[11px]">
          <span className={cx('font-medium', s.className)}>{done && t.doneOn ? `Done ${short(t.doneOn)}` : s.label}</span>
          {t.daysLate > 0 && <span className="font-medium text-danger-700"> · {t.daysLate} {t.daysLate === 1 ? 'day' : 'days'} late</span>}
          {t.checklist && !done && (
            <span className="text-slate-400">
              {' '}
              · checklist {t.checklist.done}/{t.checklist.total}
            </span>
          )}
        </div>
      </div>
      <div className="ml-8 flex items-center gap-1.5 sm:ml-0">
        <label className="flex items-center gap-1.5">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">{initials(t.assignee?.name)}</span>
          <span className="sr-only">Assigned to</span>
          <select value={t.assigneeId ?? ''} onChange={(e) => onUpdate({ assigneeId: e.target.value })} disabled={done} className={cx(mini, selectArrow, 'w-36 disabled:opacity-60')}>
            {!t.assigneeId && <option value="">Unassigned</option>}
            {people.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Due date</span>
          <input type="date" value={t.dueDate ?? ''} onChange={(e) => e.target.value && onUpdate({ dueDate: e.target.value })} disabled={done} className={cx(mini, 'w-[8.5rem] pr-1 tabular-nums disabled:opacity-60', t.daysLate > 0 && 'text-danger-700')} />
        </label>
      </div>
    </li>
  );
}

function AddTask({ stage, people, defaultAssignee, onAdd }) {
  const [title, setTitle] = useState('');
  const [assigneeId, setAssigneeId] = useState(defaultAssignee ?? '');
  const [dueDate, setDueDate] = useState(() => (stage.status === 'completed' || stage.dueDate < toISODate(today()) ? toISODate(today()) : stage.dueDate));
  const add = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd({ title: title.trim(), assigneeId, dueDate });
    setTitle('');
  };
  return (
    <form onSubmit={add} className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-white p-2 ring-1 ring-inset ring-slate-200">
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-slate-400">
        <Icon name="plus" size={14} />
      </span>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={`Add a task to ${stage.label.replace(/ \(.*\)$/, '')}`}
        aria-label={`New task for ${stage.label}`}
        className="h-8 min-w-0 flex-1 basis-48 border-0 bg-transparent px-1 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
      />
      <div className="flex w-full flex-wrap items-center gap-1.5 pl-7 sm:w-auto sm:pl-0">
        <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} aria-label="Assign to" className={cx(mini, selectArrow, 'w-full ring-slate-200 sm:w-36')}>
          {people.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} aria-label="Due date" className={cx(mini, 'min-w-0 flex-1 pr-1 ring-slate-200 sm:w-[8.5rem] sm:flex-none')} />
        <Button variant="primary" type="submit" className="!h-8 !px-3" disabled={!title.trim()}>
          Add
        </Button>
      </div>
    </form>
  );
}
