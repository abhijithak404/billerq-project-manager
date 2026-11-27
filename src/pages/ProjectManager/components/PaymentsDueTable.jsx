import { formatDate } from '../utils/date';
import { formatINR } from '../utils/format';
import { Badge, Button, Card, EmptyState, LinkButton, SkeletonTable, cx, table as t } from './ui';

const STATUS = {
  due: { label: 'Due', tone: 'warning' },
  invoiced: { label: 'Invoiced', tone: 'info' },
  overdue: { label: 'Overdue', tone: 'danger' },
};

/** Payment milestones due Mon–Sun of the current week. */
export default function PaymentsDueTable({ rows = [], loading, pendingIds, onRaiseInvoice, onViewAll, limit = 5 }) {
  const total = rows.reduce((sum, r) => sum + r.amount, 0);

  return (
    <Card
      accent="amber" icon="rupee"
      title="Payments Due This Week"
      subtitle={
        loading
          ? ' '
          : rows.length
            ? `${rows.length} milestone${rows.length === 1 ? '' : 's'} · ${formatINR(total)}`
            : 'Milestones due Monday to Sunday'
      }
      action={!loading && rows.length > 0 && <LinkButton onClick={onViewAll}>View all</LinkButton>}
      flush
    >
      {loading ? (
        <SkeletonTable cols={4} />
      ) : rows.length === 0 ? (
        <EmptyState icon="rupee" title="No payments due this week." message="Upcoming milestones will show here as they fall due." />
      ) : (
        <div className={t.wrap}>
          <table className={t.table}>
            <thead>
              <tr>
                <th className={t.th}>Project / Customer</th>
                <th className={t.th}>Milestone</th>
                <th className={cx(t.th, '!text-right')}>Amount</th>
                <th className={t.th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, limit).map((m) => {
                const s = STATUS[m.status];
                const pending = pendingIds?.has(m.id);
                return (
                  <tr key={m.id} className="transition-colors hover:bg-slate-50/80">
                    <td className={t.td}>
                      <div className={t.main}>{m.project.customer.name}</div>
                      <div className={t.mono}>{m.project.projectNo}</div>
                    </td>
                    <td className={t.td}>
                      <div className="leading-snug text-slate-700">{m.label}</div>
                      <div className={cx(t.sub, 'whitespace-nowrap', m.status === 'overdue' && '!text-danger-600')}>Due {formatDate(m.dueDate)}</div>
                    </td>
                    <td className={cx(t.td, t.num, 'font-semibold text-slate-900')}>{formatINR(m.amount)}</td>
                    <td className={t.td}>
                      <div className="flex flex-col items-start gap-1.5 whitespace-nowrap">
                        <Badge tone={s.tone}>{s.label}</Badge>
                        {m.invoiceStatus === 'not_invoiced' && (
                          <Button variant="xs" disabled={pending} onClick={() => onRaiseInvoice?.(m)}>
                            {pending ? 'Raising…' : 'Raise Invoice'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
