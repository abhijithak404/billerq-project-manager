import { useState } from 'react';
import { formatDueDate, today } from '../utils/date';
import { initials } from '../utils/format';
import { Card, EmptyState, LinkButton, Segmented, SkeletonList, cx, focusRing } from './ui';

const PRIORITY = { high: 'bg-danger-600', medium: 'bg-warning-500', low: 'bg-slate-300' };

/**
 * Tasks due in the next 7 days (today + 6), with a second tab for overdue tasks.
 * `tab` / `onTabChange` are optional; pass them to control the tab from outside
 * (the "Needs attention" strip jumps straight to Overdue).
 */
export default function UpcomingTasks({ upcoming = [], overdue = [], loading, tab, onTabChange, onViewAll, onTaskClick, limit = 6, upcomingLabel = 'Next 7 days', upcomingSubtitle = 'Due in the next 7 days', upcomingEmpty = ['Nothing due this week.', 'Tasks assigned on project stages will appear here.'] }) {
  const [localTab, setLocalTab] = useState('upcoming');
  const current = tab ?? localTab;
  const setTab = onTabChange ?? setLocalTab;
  const now = today();
  const tasks = current === 'overdue' ? overdue : upcoming;

  return (
    <Card
      accent="sky" icon="calendar"
      title="Tasks"
      subtitle={loading ? ' ' : current === 'overdue' ? 'Past due and still open' : upcomingSubtitle}
    >
      {!loading && (
        <div className="mb-3 [&>div]:flex [&>div]:w-full">
          <Segmented
            label="Task view"
            value={current}
            onChange={setTab}
            options={[
              { value: 'upcoming', label: upcomingLabel, count: upcoming.length },
              { value: 'overdue', label: 'Overdue', count: overdue.length, countTone: 'danger' },
            ]}
          />
        </div>
      )}
      {loading ? (
        <SkeletonList rows={5} />
      ) : tasks.length === 0 ? (
        current === 'overdue' ? (
          <EmptyState icon="check" title="No overdue tasks." message="Every open task is within its due date." />
        ) : (
          <EmptyState icon="calendar" title={upcomingEmpty[0]} message={upcomingEmpty[1]} />
        )
      ) : (
        <>
          <ul className="-my-1.5 divide-y divide-slate-100">
            {tasks.slice(0, limit).map((task) => {
              const late = current === 'overdue';
              const due = late ? `${task.daysLate} ${task.daysLate === 1 ? 'day' : 'days'} late` : formatDueDate(task.dueDate, now);
              const soon = !late && (due === 'Today' || due === 'Tomorrow');
              const { done = 0, total = 0 } = task.checklist ?? {};
              return (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => onTaskClick?.(task)}
                    className={cx('group flex w-full items-start gap-3 rounded py-3 text-left', focusRing)}
                  >
                    <span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', PRIORITY[task.priority])} title={`${task.priority} priority`} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-medium leading-snug text-slate-900 transition group-hover:text-brand-600">{task.title}</span>
                      <span className="truncate text-xs text-slate-500">
                        {task.project.projectNo} · {task.project.customer.name}
                      </span>
                      {total > 0 && (
                        <span className="mt-1 flex items-center gap-2" title={`Checklist ${done} of ${total} done`}>
                          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                            <span className="block h-full rounded-full bg-success-500" style={{ width: `${(done / total) * 100}%` }} />
                          </span>
                          <span className="text-[11px] tabular-nums text-slate-500">{done}/{total}</span>
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span
                        className={cx(
                          'whitespace-nowrap text-xs',
                          late ? 'font-medium text-danger-600' : soon ? 'font-medium text-warning-700' : 'text-slate-500',
                        )}
                      >
                        {due}
                      </span>
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-slate-500" title={task.assignee?.name}>
                        <span className="grid h-6 w-6 place-items-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 ring-2 ring-white">
                          {initials(task.assignee?.name)}
                        </span>
                        <span className="hidden sm:inline">{task.assignee?.name ?? 'Unassigned'}</span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {onViewAll && (
            <div className="mt-2 border-t border-slate-100 pt-4">
              <LinkButton onClick={() => onViewAll(current)}>
                {tasks.length > limit ? `View all ${tasks.length} tasks` : 'View all tasks'}
              </LinkButton>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
