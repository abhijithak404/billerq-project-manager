/**
 * Project Manager › Settings › Expense categories. Admin and Manager add, rename, recolour,
 * reorder and archive the categories expenses are logged under; everyone else can view them.
 *
 * Props
 *  role            'admin' | 'manager' | …   (Admin / Manager can edit)
 *  fetchDashboard  (params) => Promise<API response>; used for each category's usage
 *  onNavigate      (path, query) => void
 *
 * Rules: a category that has been used is archived, not deleted (old expenses keep their tag
 * and stay in reports). "Miscellaneous" is the fallback and can't be archived.
 */
import { useEffect, useMemo, useState } from 'react';
import { CategoryEditor } from './components/CategoryParts';
import { Button, EmptyState, Icon, Skeleton, cx, focusRing, rise, surface } from './components/ui';
import { categoryStore, useExpenseCategories } from './data/expenseCategories';
import { active, useExpenseChanges, withChanges } from './data/expenseStore';
import { fetchProjectDashboard } from './data/mockProjectDashboard';
import { formatINR } from './utils/format';
import { APPROVE_ROLES } from './utils/selectors';

export default function ExpenseCategoriesSettings({ role = 'admin', fetchDashboard = fetchProjectDashboard, onNavigate = () => {} }) {
  const canEdit = APPROVE_ROLES.includes(role);
  const categories = useExpenseCategories();
  const changes = useExpenseChanges();
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(null); // null | 'new' | category
  const [confirmDelete, setConfirmDelete] = useState(null); // key
  const [flash, setFlash] = useState(null); // { text, undo? }

  useEffect(() => {
    let alive = true;
    fetchDashboard({ role })
      .then((res) => alive && setData(res.data))
      .catch(() => alive && setData({ expenses: [] }));
    return () => {
      alive = false;
    };
  }, [fetchDashboard, role]);

  useEffect(() => {
    if (!flash) return undefined;
    const t = setTimeout(() => setFlash(null), 6000);
    return () => clearTimeout(t);
  }, [flash]);

  // How much each category is used, across all projects and industries.
  const usage = useMemo(() => {
    const out = {};
    if (!data) return out;
    active(withChanges(data.expenses, changes)).forEach((e) => {
      const u = (out[e.category] ??= { count: 0, amount: 0 });
      u.count += 1;
      u.amount += e.amount;
    });
    return out;
  }, [data, changes]);

  const live = categories.filter((c) => !c.archived);
  const archived = categories.filter((c) => c.archived);
  const used = (c) => (usage[c.key]?.count ?? 0) > 0;
  const repeatsHue = (c) => live.filter((x) => x.hue === c.hue).length > 1;

  const archive = (c) => {
    categoryStore.update(c.key, { archived: true });
    setFlash({ text: `Archived “${c.label}”. It’s gone from the pickers; past expenses keep it.`, undo: () => categoryStore.update(c.key, { archived: false }) });
  };
  const restore = (c) => {
    categoryStore.update(c.key, { archived: false });
    setFlash({ text: `Restored “${c.label}”.` });
  };
  const remove = (c) => {
    categoryStore.remove(c.key);
    setConfirmDelete(null);
    setFlash({ text: `Deleted “${c.label}”.` });
  };

  return (
    <div className="flex min-w-0 flex-col gap-6 text-sm text-slate-900 antialiased">
      <header className={cx('flex flex-wrap items-end justify-between gap-4', rise(0).className)} style={rise(0).style}>
        <div className="min-w-0">
          <nav className="flex items-center gap-1 text-xs font-medium text-slate-400" aria-label="Breadcrumb">
            <button type="button" onClick={() => onNavigate('/project-manager/dashboard', {})} className="hover:text-slate-600">
              Project Manager
            </button>
            <Icon name="chevron" size={12} />
            <button type="button" onClick={() => onNavigate('/project-manager/expenses', {})} className="hover:text-slate-600">
              Expenses
            </button>
            <Icon name="chevron" size={12} />
            <span aria-current="page" className="text-slate-600">Categories</span>
          </nav>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">Expense categories</h1>
          <p className="mt-1 max-w-2xl text-[13px] text-slate-500">
            What every project cost is logged under, for both industries. Renaming or recolouring a category updates every past expense that uses it.
          </p>
        </div>
        {canEdit && (
          <Button variant="primary" onClick={() => setEditing('new')} className="w-full sm:w-auto">
            <Icon name="plus" size={15} /> New category
          </Button>
        )}
      </header>

      {!canEdit && (
        <div className="flex items-center gap-2.5 rounded-xl bg-slate-100 px-4 py-3 text-[13px] text-slate-600">
          <Icon name="lock" size={14} /> You can view categories. Only Admin and Manager can change them.
        </div>
      )}

      {flash && (
        <div role="status" className="flex animate-pop items-center gap-3 rounded-xl bg-slate-900 px-4 py-2.5 text-[13px] text-white">
          <span className="flex-1">{flash.text}</span>
          {flash.undo && (
            <button
              type="button"
              onClick={() => {
                flash.undo();
                setFlash(null);
              }}
              className="inline-flex items-center gap-1 font-medium text-brand-200 hover:text-white"
            >
              <Icon name="undo" size={13} /> Undo
            </button>
          )}
        </div>
      )}

      <section className={cx(surface, 'min-w-0 overflow-hidden', rise(1).className)} style={rise(1).style}>
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <h2 className="text-[15px] font-semibold text-slate-900">
            In use <span className="font-normal text-slate-400">· {live.length}</span>
          </h2>
          <span className="hidden text-xs text-slate-400 sm:block">Order is how they appear when logging an expense</span>
        </div>
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {live.map((c, i) => (
            <CategoryRow
              key={c.key}
              c={c}
              usage={usage[c.key]}
              loading={!data}
              canEdit={canEdit}
              repeats={repeatsHue(c)}
              first={i === 0}
              last={i === live.length - 1}
              onMove={(d) => {
                // Move past archived ones too, so the visible order changes by one step.
                const all = categoryStore.list();
                const target = live[i + d];
                if (target) categoryStore.move(c.key, all.findIndex((x) => x.key === target.key) - all.findIndex((x) => x.key === c.key));
              }}
              onEdit={() => setEditing(c)}
              confirming={confirmDelete === c.key}
              actions={
                c.locked ? (
                  <span className="text-[11px] text-slate-400" title="Used when no other category fits">Fallback</span>
                ) : used(c) ? (
                  <RowBtn icon="box" label={`Archive ${c.label}`} text="Archive" onClick={() => archive(c)} />
                ) : (
                  <RowBtn icon="trash" label={`Delete ${c.label}`} text="Delete" danger onClick={() => setConfirmDelete(c.key)} />
                )
              }
              onConfirmDelete={() => remove(c)}
              onCancelDelete={() => setConfirmDelete(null)}
            />
          ))}
        </ul>
      </section>

      {archived.length > 0 && (
        <section className={cx(surface, 'min-w-0 overflow-hidden', rise(2).className)} style={rise(2).style}>
          <div className="px-5 py-4">
            <h2 className="text-[15px] font-semibold text-slate-900">
              Archived <span className="font-normal text-slate-400">· {archived.length}</span>
            </h2>
            <p className="mt-0.5 text-[13px] text-slate-500">Not offered when logging an expense. Past expenses keep these tags and still show in reports.</p>
          </div>
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {archived.map((c) => (
              <CategoryRow
                key={c.key}
                c={c}
                usage={usage[c.key]}
                loading={!data}
                canEdit={canEdit}
                muted
                onEdit={() => setEditing(c)}
                actions={<RowBtn icon="undo" label={`Restore ${c.label}`} text="Restore" onClick={() => restore(c)} />}
              />
            ))}
          </ul>
        </section>
      )}

      {categories.length === 0 && <EmptyState icon="receipt" title="No categories" message="Add the first one to start logging expenses." />}

      {editing && (
        <CategoryEditor
          category={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(c) => {
            setEditing(null);
            setFlash({ text: editing === 'new' ? `Created “${c.label}”.` : `Saved “${c.label}”.` });
          }}
        />
      )}
    </div>
  );
}

function CategoryRow({ c, usage, loading, canEdit, repeats, first, last, muted, onMove, onEdit, actions, confirming, onConfirmDelete, onCancelDelete }) {
  return (
    <li className={cx('group flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5', confirming && 'bg-danger-50/60')}>
      {onMove && canEdit && (
        <div className="flex flex-col">
          <MoveBtn dir="up" disabled={first} onClick={() => onMove(-1)} label={`Move ${c.label} up`} />
          <MoveBtn dir="down" disabled={last} onClick={() => onMove(1)} label={`Move ${c.label} down`} />
        </div>
      )}
      <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-lg', c.tile, muted && 'opacity-60')}>
        <Icon name={c.icon} size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <div className={cx('flex items-center gap-2 text-[13px] font-medium', muted ? 'text-slate-500' : 'text-slate-900')}>
          <span className="truncate">{c.label}</span>
          {repeats && <span className="hidden text-[11px] font-normal text-slate-400 sm:inline" title="Another category has the same colour; the icon tells them apart">shares colour</span>}
        </div>
        <div className="truncate text-xs text-slate-500">{c.hint || '—'}</div>
      </div>
      <div className="order-last w-full pl-12 text-xs text-slate-500 sm:order-none sm:w-36 sm:pl-0 sm:text-right">
        {loading ? (
          <Skeleton className="ml-auto h-3 w-24" />
        ) : usage ? (
          <>
            <span className="font-medium tabular-nums text-slate-900">{formatINR(usage.amount)}</span>
            <span className="text-slate-400"> · {usage.count} {usage.count === 1 ? 'expense' : 'expenses'}</span>
          </>
        ) : (
          <span className="text-slate-400">Not used yet</span>
        )}
      </div>
      {canEdit &&
        (confirming ? (
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-danger-800">Delete?</span>
            <Button className="!h-8" onClick={onCancelDelete}>Keep</Button>
            <button type="button" onClick={onConfirmDelete} className={cx('h-8 rounded-lg bg-danger-600 px-3 text-xs font-medium text-white hover:bg-danger-500', focusRing)}>
              Delete
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <RowBtn icon="edit" label={`Edit ${c.label}`} text="Edit" onClick={onEdit} />
            {actions}
          </div>
        ))}
    </li>
  );
}

function RowBtn({ icon, label, text, onClick, danger }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cx(
        'inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition',
        danger ? 'text-danger-700 hover:bg-danger-50' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
        focusRing,
      )}
    >
      <Icon name={icon} size={13} />
      <span className="hidden sm:inline">{text}</span>
    </button>
  );
}

function MoveBtn({ dir, disabled, onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cx('grid h-4 w-6 place-items-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25 disabled:hover:bg-transparent', focusRing)}
    >
      <Icon name="chevron" size={12} className={dir === 'up' ? '-rotate-90' : 'rotate-90'} />
    </button>
  );
}
