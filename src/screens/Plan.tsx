import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../lib/app';
import { useExercises, useProgram } from '../lib/hooks';
import { exName } from '../lib/exercises';
import { fmtItem } from '../lib/coach';
import { remove, resetToTemplate, save } from '../lib/db';
import { groupedRows, regroupAfterReorder, withGroupSets } from '../lib/plan';
import type { Exercise, Item, Lang } from '../lib/types';
import type { TFn } from '../lib/i18n';
import { Confirm, Icon, Sheet, Skeleton, Thumb } from '../components/ui';

export default function Plan() {
  const { t, settings } = useApp();
  const lang = settings.lang;
  const p = useProgram();
  const exs = useExercises();
  const [sel, setSel] = useState<number | null>(null);
  const [edit, setEdit] = useState<Item | null>(null);
  const [resetQ, setResetQ] = useState(false);
  useEffect(() => { if (p && sel == null) setSel(p.next); }, [p, sel]);
  if (!p || !exs || sel == null) return <Skeleton rows={5} />;
  const day = p.days[sel];
  if (!day) return null;

  const move = async (it: Item, dir: -1 | 1) => {
    const j = day.items.findIndex((x) => x.id === it.id) + dir;
    const other = day.items[j];
    if (!other) return;
    const reordered = day.items.map((x) => {
      if (x.id === it.id) return { ...x, position: other.position };
      if (x.id === other.id) return { ...x, position: it.position };
      return x;
    });
    const regrouped = regroupAfterReorder(reordered);
    for (const x of regrouped) {
      const before = day.items.find((o) => o.id === x.id)!;
      if (x.position !== before.position || x.group !== before.group) await save('items', x);
    }
  };

  return (
    <div className="page">
      <header className="pad" style={{ paddingTop: 20 }}>
        <div className="between" style={{ alignItems: 'flex-end' }}>
          <h1 className="h1">{t('plan')}</h1>
          <button className="link" onClick={() => setResetQ(true)}>{t('resetTemplate')}</button>
        </div>
        <p className="small muted" style={{ margin: '6px 0 0' }}>{t('week')} {p.week} {t('of')} {p.program?.weeks} · {p.program?.name}</p>
      </header>

      <div role="tablist" className="pad" style={{ display: 'grid', gridTemplateColumns: `repeat(${p.days.length}, minmax(0,1fr))`, marginTop: 16 }}>
        {p.days.map((d, k) => (
          <button key={d.id} role="tab" aria-selected={k === sel} onClick={() => setSel(k)}
            style={{ minHeight: 52, border: 0, borderBottom: `3px solid ${k === sel ? 'var(--ink)' : 'var(--line)'}`, background: 'none', textAlign: 'left', padding: 0, color: k === sel ? 'var(--ink)' : 'var(--ink3)' }}>
            <b className="num" style={{ fontSize: 20, display: 'block', lineHeight: 1 }}>{d.dayNo}</b>
            <span style={{ fontSize: 12, fontWeight: k === sel ? 700 : 400 }}>{d.name[lang]}</span>
          </button>
        ))}
      </div>

      <div className="pad between" style={{ paddingTop: 14 }}>
        <h2 className="h2" style={{ fontSize: 20 }}>{t('day')} {day.dayNo} · {day.name[lang]}</h2>
        <span className="small muted">{day.items.length} {t('exercises')} · {day.rest} s</span>
      </div>
      <PlanList items={day.items} exs={exs} lang={lang} t={t} onEdit={setEdit} />
      <div className="pad" style={{ paddingTop: 12 }}>
        <Link to={`/learn?addTo=${day.id}`} className="btn outline" style={{ minHeight: 48, fontSize: 15 }}>{t('addExercise')}</Link>
      </div>

      {edit && <EditItem item={edit} items={day.items} name={exName(exs.get(edit.exerciseId), lang, edit.exerciseId)} onClose={() => setEdit(null)} onMove={move} />}
      {resetQ && <Confirm text={t('resetTemplateQ')} yes={t('resetTemplate')} no={t('cancel')} onNo={() => setResetQ(false)}
        onYes={async () => { await resetToTemplate(); setResetQ(false); setSel(null); }} />}
    </div>
  );
}

/** Circuits shown as grouped rows: a "Circuit n · m rounds" header with its exercises indented,
 * everything else a plain editable row (UI_DESIGN §4, M1.8 #6). */
function PlanList({ items, exs, lang, t, onEdit }: {
  items: Item[]; exs: Map<string, Exercise>; lang: Lang; t: TFn; onEdit: (it: Item) => void;
}) {
  let n = 0;
  return (
    <ul className="list pad">
      {groupedRows(items).map((row) => {
        if (row.kind === 'single') {
          n += 1;
          return <PlanItemRow key={row.item.id} it={row.item} n={n} exs={exs} lang={lang} onEdit={onEdit} />;
        }
        return (
          <li key={row.items[0].id}>
            <div className="small" style={{ fontWeight: 700, padding: '10px 0 2px' }}>{t('circuitHeader', { n: row.circuitNo, m: row.rounds })}</div>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, paddingLeft: 20 }}>
              {row.items.map((it) => { n += 1; return <PlanItemRow key={it.id} it={it} n={n} exs={exs} lang={lang} onEdit={onEdit} />; })}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}

function PlanItemRow({ it, n, exs, lang, onEdit }: {
  it: Item; n: number; exs: Map<string, Exercise>; lang: Lang; onEdit: (it: Item) => void;
}) {
  const ex = exs.get(it.exerciseId);
  return (
    <li>
      <button className="li" onClick={() => onEdit(it)}>
        <Thumb ex={ex} n={n} size={44} />
        <span className="grow name" style={{ fontWeight: 500 }}>{exName(ex, lang, it.exerciseId)}</span>
        <span className="rx" style={{ fontSize: 17 }}>{fmtItem(it)}</span>
      </button>
    </li>
  );
}

function EditItem({ item, items, name, onClose, onMove }: {
  item: Item; items: Item[]; name: string; onClose: () => void; onMove: (it: Item, d: -1 | 1) => Promise<void>;
}) {
  const { t } = useApp();
  const [sets, setSets] = useState(String(item.sets));
  const [val, setVal] = useState(item.seconds ? String(item.seconds) : (item.reps ?? []).join(','));
  const submit = async () => {
    const n = Math.min(10, Math.max(1, parseInt(sets) || item.sets));
    // A circuit's items share one round count (WORKOUT_ENGINE §2.1) — changing it updates the whole group.
    const grouped = withGroupSets(items, item.id, n);
    for (const mate of grouped) if (mate.id !== item.id && mate.sets !== item.sets) await save('items', mate);
    if (item.seconds) await save('items', { ...item, sets: n, seconds: Math.max(5, parseInt(val) || item.seconds) });
    else {
      const reps = val.split(/[\s,/]+/).map(Number).filter((x) => x > 0);
      await save('items', { ...item, sets: n, reps: reps.length ? reps : item.reps });
    }
    onClose();
  };
  return (
    <Sheet onClose={onClose} label={name}>
      <h2 className="h2" style={{ fontSize: 22, marginBottom: 12 }}>{name}</h2>
      <label className="field">{t('setsLabel')}<input type="number" inputMode="numeric" min={1} max={10} value={sets} onChange={(e) => setSets(e.target.value)} /></label>
      <label className="field">{item.seconds ? t('secondsLabel') : t('repsHint')}<input inputMode="numeric" value={val} onChange={(e) => setVal(e.target.value)} /></label>
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="btn quiet" onClick={() => void onMove(item, -1).then(onClose)}><Icon name="up" size={18} /> {t('moveUp')}</button>
        <button className="btn quiet" onClick={() => void onMove(item, 1).then(onClose)}><Icon name="down" size={18} /> {t('moveDown')}</button>
        <Link className="btn quiet" to={`/guide/${item.exerciseId}`}>{t('howTo')}</Link>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <button className="btn outline" onClick={async () => { await remove('items', item.id); onClose(); }}>{t('remove')}</button>
        <button className="btn" onClick={() => void submit()}>{t('save')}</button>
      </div>
    </Sheet>
  );
}
