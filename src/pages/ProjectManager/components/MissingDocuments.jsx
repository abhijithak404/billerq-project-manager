import { formatDate } from '../utils/date';
import { Button, Card, EmptyState, Icon, LinkButton, SkeletonList } from './ui';

/** Required stage documents that were never uploaded, on stages already closed. */
export default function MissingDocuments({ rows = [], loading, onUpload, onViewAll, limit = 5 }) {
  const visible = rows.slice(0, limit);

  return (
    <Card
      accent="rose" icon="file"
      title="Missing Documents"
      subtitle={loading ? ' ' : rows.length ? `${rows.length} required ${rows.length === 1 ? 'file' : 'files'} not uploaded` : 'Required files on closed stages'}
      action={!loading && rows.length > limit && <LinkButton onClick={onViewAll}>View all</LinkButton>}
    >
      {loading ? (
        <SkeletonList rows={4} />
      ) : visible.length === 0 ? (
        <EmptyState icon="file" title="All required documents are in." message="Every closed stage has its photos and paperwork uploaded." />
      ) : (
        <ul className="-my-1.5 divide-y divide-slate-100">
          {visible.map((d) => (
            <li key={d.id} className="flex items-center gap-3 py-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-danger-50 text-danger-600">
                <Icon name="file" size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium leading-snug text-slate-900">{d.docLabel}</div>
                <div className="truncate text-xs text-slate-500">
                  {d.project.projectNo} · {d.project.customer.name}
                </div>
                <div className="truncate text-xs text-slate-500">
                  {d.stageLabel} · closed {formatDate(d.closedOn)}
                </div>
              </div>
              <Button variant="xs" onClick={() => onUpload?.(d)}>
                <Icon name="upload" size={12} /> Upload
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
