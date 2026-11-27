import { timeAgo } from '../utils/date';
import { Card, EmptyState, Icon, SkeletonList, cx } from './ui';

const TYPES = {
  stage_moved: { icon: 'arrow', tone: 'bg-brand-50 text-brand-600' },
  document_uploaded: { icon: 'file', tone: 'bg-slate-100 text-slate-500' },
  kseb_form: { icon: 'doc', tone: 'bg-brand-50 text-brand-600' },
  payment_received: { icon: 'rupee', tone: 'bg-success-50 text-success-600' },
  handed_over: { icon: 'handshake', tone: 'bg-success-50 text-success-600' },
  service_account_created: { icon: 'shield', tone: 'bg-success-50 text-success-600' },
  quotation_converted: { icon: 'convert', tone: 'bg-brand-50 text-brand-600' },
  project_created: { icon: 'plus', tone: 'bg-brand-50 text-brand-600' },
};

/** Last 10 project changes, newest first. */
export default function ActivityTimeline({ items = [], loading, title = 'Recent Activity', subtitle = 'Last 10 changes', className = '', bodyClassName = '' }) {
  const now = new Date();

  return (
    <Card accent="violet" icon="clock" title={title} subtitle={loading ? ' ' : subtitle} className={className} bodyClassName={bodyClassName}>
      {loading ? (
        <SkeletonList rows={6} />
      ) : items.length === 0 ? (
        <EmptyState icon="inbox" title="No activity yet." message="Stage moves, documents and payments will be logged here." />
      ) : (
        <ol>
          {items.map((a, i) => {
            const type = TYPES[a.type] ?? TYPES.document_uploaded;
            const last = i === items.length - 1;
            return (
              <li key={a.id} className={cx('relative flex gap-3.5', !last && 'pb-5')}>
                {!last && <span aria-hidden="true" className="absolute bottom-1 left-[15px] top-9 w-px bg-slate-100" />}
                <span className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-full ring-4 ring-white', type.tone)}>
                  <Icon name={type.icon} size={14} />
                </span>
                <div className="min-w-0 pt-1">
                  <div className="font-medium leading-snug text-slate-900">{a.message}</div>
                  <div className="text-xs text-slate-500">
                    <span className="tabular-nums">{a.project.projectNo}</span> · {a.project.customer.name}
                  </div>
                  <div className="text-xs text-slate-500">
                    {a.user?.name ?? 'System'} ·{' '}
                    <time dateTime={a.at} title={new Date(a.at).toLocaleString('en-IN')}>{timeAgo(a.at, now)}</time>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
