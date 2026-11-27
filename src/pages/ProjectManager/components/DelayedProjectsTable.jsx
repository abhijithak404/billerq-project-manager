import { Badge, Card, EmptyState, LinkButton, SkeletonTable, cx, table as t } from './ui';

/** Top 5 delayed projects, worst first. `rows` come pre-sorted from buildDashboard. */
export default function DelayedProjectsTable({ rows = [], loading, onViewAll, onRowClick, limit = 5 }) {
  const visible = rows.slice(0, limit);

  return (
    <Card
      accent="rose" icon="alert"
      title="Delayed Projects"
      subtitle={loading ? ' ' : rows.length ? `Showing ${visible.length} of ${rows.length}` : 'Projects with an overdue stage'}
      action={!loading && rows.length > 0 && <LinkButton onClick={onViewAll}>View all</LinkButton>}
      flush
    >
      {loading ? (
        <SkeletonTable cols={4} />
      ) : visible.length === 0 ? (
        <EmptyState icon="check" title="No delayed projects. Nice work." message="Every active stage is within its due date." />
      ) : (
        <div className={t.wrap}>
          <table className={t.table}>
            <thead>
              <tr>
                <th className={t.th}>Project</th>
                <th className={t.th}>Current Stage</th>
                <th className={cx(t.th, '!text-right')}>Days Overdue</th>
                <th className={t.th}>Manager</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(({ project, stageLabel, daysOverdue, overdueStages, manager }) => (
                <tr key={project.id} className="cursor-pointer transition-colors hover:bg-slate-50/80" onClick={() => onRowClick?.(project)}>
                  <td className={t.td}>
                    <div className={t.main}>{project.customer.name}</div>
                    <div className={t.sub}>
                      <span className="tabular-nums text-slate-400">{project.projectNo}</span> · {project.area} · {project.capacity.value} {project.capacity.unit}
                    </div>
                  </td>
                  <td className={t.td}>
                    <div className={t.main}>{stageLabel}</div>
                    {overdueStages > 1 && (
                      <div className={t.sub}>+{overdueStages - 1} more stage{overdueStages > 2 ? 's' : ''} overdue</div>
                    )}
                  </td>
                  <td className={cx(t.td, t.num)}>
                    <Badge tone="danger">{daysOverdue} {daysOverdue === 1 ? 'day' : 'days'}</Badge>
                  </td>
                  <td className={cx(t.td, 'text-slate-700')}>{manager?.name ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
