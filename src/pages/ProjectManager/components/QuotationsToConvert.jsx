import { formatINR } from '../utils/format';
import { Button, Card, EmptyState, Icon, LinkButton, SkeletonList, cx } from './ui';

const STALE_AFTER_DAYS = 7;

/** Accepted quotations that have not been turned into a project yet (Convert to Project). */
export default function QuotationsToConvert({ rows = [], loading, onConvert, onViewAll, limit = 5 }) {
  const visible = rows.slice(0, limit);
  const total = rows.reduce((s, q) => s + q.value, 0);

  return (
    <Card
      accent="teal" icon="convert"
      title="Ready to Convert"
      subtitle={loading ? ' ' : rows.length ? `${rows.length} accepted ${rows.length === 1 ? 'quotation' : 'quotations'} · ${formatINR(total)}` : 'Accepted quotations without a project'}
      action={!loading && rows.length > 0 && <LinkButton onClick={onViewAll}>View all</LinkButton>}
    >
      {loading ? (
        <SkeletonList rows={4} />
      ) : visible.length === 0 ? (
        <EmptyState icon="convert" title="No quotations waiting." message="Accepted quotations show up here so they can become projects." />
      ) : (
        <ul className="-my-1.5 divide-y divide-slate-100">
          {visible.map((q) => {
            const stale = q.waitingDays > STALE_AFTER_DAYS;
            return (
              <li key={q.id} className="flex items-center gap-3 py-3">
                <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-lg', q.industry === 'solar' ? 'bg-warning-50 text-warning-700' : 'bg-brand-50 text-brand-700')}>
                  <Icon name={q.industry === 'solar' ? 'sparkle' : 'refresh'} size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium leading-snug text-slate-900">{q.customer.name}</div>
                  <div className="truncate text-xs text-slate-500">
                    {q.quotationNo} · {q.area} · {q.capacity.value} {q.capacity.unit}
                  </div>
                  <div className="text-xs">
                    <span className="font-semibold tabular-nums text-slate-900">{formatINR(q.value)}</span>
                    <span className={cx('ml-1.5', stale ? 'font-medium text-warning-700' : 'text-slate-500')}>
                      · accepted {q.waitingDays === 0 ? 'today' : q.waitingDays === 1 ? 'yesterday' : `${q.waitingDays} days ago`}
                    </span>
                  </div>
                </div>
                <Button variant="xs" onClick={() => onConvert?.(q)}>Convert</Button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
