import { Button, Card, Chip, EmptyState, Skeleton, SkeletonList } from './ui';

/**
 * Electricity Board Annexure-1/2/3 status for solar projects, with the forms that need action.
 * `summary`: [{ type, label, purpose, toGenerate, awaiting, approved }]
 * `actions`: forms not yet approved, to_generate first.
 */
export default function KsebPaperwork({ summary = [], actions = [], loading, onGenerate, onOpen, limit = 4 }) {
  const any = summary.some((s) => s.toGenerate + s.awaiting + s.approved > 0);

  return (
    <Card accent="amber" icon="doc" title="Electricity Board Paperwork" subtitle={loading ? ' ' : 'Annexure forms linked to project stages'}>
      {loading ? (
        <>
          <div className="mb-4 grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[84px] rounded-lg" />)}
          </div>
          <SkeletonList rows={3} />
        </>
      ) : !any ? (
        <EmptyState icon="doc" title="No Electricity Board forms due." message="Forms appear when a solar project reaches feasibility, registration or completion." />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {summary.map((s) => (
              <div key={s.type} className="rounded-lg bg-slate-50 px-3 py-2.5">
                <div className="text-xs font-semibold text-slate-900">{s.label}</div>
                <div className="truncate text-[11px] text-slate-500">{s.purpose}</div>
                <dl className="mt-1.5 space-y-0.5 text-[11px]">
                  <Stat label="To generate" value={s.toGenerate} tone={s.toGenerate ? 'text-warning-700 font-semibold' : 'text-slate-400'} />
                  <Stat label="Submitted" value={s.awaiting} tone={s.awaiting ? 'text-brand-600 font-semibold' : 'text-slate-400'} />
                  <Stat label="Approved" value={s.approved} tone="text-success-700" />
                </dl>
              </div>
            ))}
          </div>

          {actions.length === 0 ? (
            <p className="mt-4 text-center text-[13px] text-slate-500">All forms are approved. Nice work.</p>
          ) : (
            <ul className="mt-2 divide-y divide-slate-100">
              {actions.slice(0, limit).map((f) => (
                <li key={f.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-slate-900">{f.form.label}</span>
                      {f.status === 'to_generate' ? (
                        <Chip tone="warning">To generate</Chip>
                      ) : (
                        <Chip tone="info" icon="clock">With Electricity Board · {f.waitingDays}d</Chip>
                      )}
                    </div>
                    <div className="truncate text-xs text-slate-500">
                      {f.project.projectNo} · {f.project.customer.name}
                    </div>
                  </div>
                  {f.status === 'to_generate' ? (
                    <Button variant="xs" onClick={() => onGenerate?.(f)}>Generate</Button>
                  ) : (
                    <Button variant="ghost" onClick={() => onOpen?.(f)}>Open</Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}

function Stat({ label, value, tone }) {
  return (
    <div className="flex justify-between gap-1">
      <dt className="truncate text-slate-500">{label}</dt>
      <dd className={`tabular-nums ${tone}`}>{value}</dd>
    </div>
  );
}
