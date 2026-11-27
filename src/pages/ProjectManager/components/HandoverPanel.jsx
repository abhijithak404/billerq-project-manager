import { formatDate } from '../utils/date';
import { Button, Card, Chip, EmptyState, SkeletonList } from './ui';

/**
 * Handover & AMC: projects at their final stage, and recent handovers with the
 * service account, warranty records and AMC that handover created.
 */
export default function HandoverPanel({ ready = [], recent = [], loading, onStart, onOpen }) {
  return (
    <Card accent="emerald" icon="shield" title="Handover & AMC" subtitle={loading ? ' ' : 'Final stage, service account, warranty and AMC'}>
      {loading ? (
        <SkeletonList rows={4} />
      ) : ready.length === 0 && recent.length === 0 ? (
        <EmptyState icon="shield" title="Nothing to hand over yet." message="Projects appear here when they reach their final stage." />
      ) : (
        <div className="flex flex-col gap-5">
          <section>
            <SectionTitle>Ready for handover ({ready.length})</SectionTitle>
            {ready.length === 0 ? (
              <p className="text-[13px] text-slate-500">No projects at the final stage right now.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {ready.map(({ project, daysInStage, docsReady, docsTotal, openTasks }) => (
                  <li key={project.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium leading-snug text-slate-900">{project.customer.name}</div>
                      <div className="truncate text-xs text-slate-500">
                        {project.projectNo} · {project.capacity.value} {project.capacity.unit} · {daysInStage}d in stage
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <Chip tone={docsReady === docsTotal ? 'success' : 'warning'} icon="file">
                          Docs {docsReady}/{docsTotal}
                        </Chip>
                        <Chip tone={openTasks ? 'warning' : 'success'} icon={openTasks ? 'clock' : 'check'}>
                          {openTasks ? `${openTasks} open ${openTasks === 1 ? 'task' : 'tasks'}` : 'Tasks done'}
                        </Chip>
                      </div>
                    </div>
                    <Button variant="xs" onClick={() => onStart?.(project)}>Start handover</Button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {recent.length > 0 && (
            <section>
              <SectionTitle>Recently handed over</SectionTitle>
              <ul className="divide-y divide-slate-100">
                {recent.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => onOpen?.(p)} className="group w-full py-3 text-left">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-medium leading-snug text-slate-900 transition group-hover:text-brand-600">{p.customer.name}</span>
                        <span className="shrink-0 text-xs text-slate-500">{formatDate(p.handedOverOn)}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <Chip tone="success" icon="check">{p.handover.serviceAccountNo}</Chip>
                        <Chip tone="success" icon="shield">{p.handover.warrantyItems} warranty items</Chip>
                        {p.handover.amcPlan ? <Chip tone="info">{p.handover.amcPlan}</Chip> : <Chip>No AMC</Chip>}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </Card>
  );
}

function SectionTitle({ children }) {
  return <h4 className="mb-1 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 after:h-px after:flex-1 after:bg-slate-100">{children}</h4>;
}
