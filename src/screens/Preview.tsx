import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../lib/app';
import { useExercises, useProgram } from '../lib/hooks';
import { exName } from '../lib/exercises';
import { fmtItem } from '../lib/coach';
import { db } from '../lib/db';
import { groupedRows } from '../lib/plan';
import { ROUTINES } from '../data/routines';
import { routineToDay } from '../lib/routines';
import type { Exercise, Item, Lang } from '../lib/types';
import type { TFn } from '../lib/i18n';
import { Icon, Skeleton, Thumb } from '../components/ui';

const EQ: Record<string, string> = { dumbbell: 'dumbbells', barbell: 'a barbell', kettlebell: 'a kettlebell', mat: 'a mat', box: 'a bench or step', cable: 'the cable machine', machine: 'machines' };

export default function Preview() {
  const { dayId, routineId } = useParams();
  const { t, settings } = useApp();
  const p = useProgram();
  const exs = useExercises();
  const seen = useLiveQuery(async () => new Set((await db.setLogs.toArray()).map((l) => l.exerciseId)), []);
  const routine = routineId ? ROUTINES.find((r) => r.id === routineId) : undefined;
  const day = routineId ? (routine && routineToDay(routine)) : p?.days.find((d) => d.id === dayId);
  if (!day || !exs) return <Skeleton container="shell" rows={5} />;
  const sets = day.items.reduce((a, i) => a + i.sets, 0);
  const minutes = routine ? routine.minutes : Math.round(day.items.reduce((a, it) => a + (it.seconds ? it.sets * it.seconds + (it.sets - 1) * day.rest : it.sets * (40 + day.rest)), 0) / 60);
  const equip = [...new Set(day.items.map((i) => exs.get(i.exerciseId)?.equipment).filter((e): e is string => !!e && e !== 'none'))].map((e) => EQ[e] ?? e);
  const newCount = new Set(day.items.filter((i) => !i.seconds && !seen?.has(i.exerciseId)).map((i) => i.exerciseId)).size;
  const startHref = routine ? `/routine/${routine.id}` : `/workout/${day.id}`;

  return (
    <div className="shell" style={{ minHeight: '100dvh' }}>
      <div className="topbar" style={{ paddingBottom: 0 }}>
        <Link to="/" className="icon-btn" aria-label={t('today')}><Icon name="back" /></Link>
      </div>
      <div className="pad" style={{ paddingBottom: 12, borderBottom: '1px solid var(--line)' }}>
        <h1 className="h1" style={{ fontSize: 32 }}>{routine ? day.name[settings.lang] : `${t('day')} ${day.dayNo} · ${day.name[settings.lang]}`}</h1>
        {routine ? (
          <p style={{ margin: '8px 0 0', fontSize: 15 }}>{t('aboutMin', { n: minutes })} · {sets} {t('sets')}</p>
        ) : (
          <p style={{ margin: '8px 0 0', fontSize: 15 }}>{t('aboutMin', { n: minutes })} · {sets} {t('sets')} · {t('restBetween', { n: day.rest })}</p>
        )}
        {equip.length > 0 && <p className="small muted" style={{ margin: '4px 0 0' }}>{t('bring')}: {equip.join(', ')}</p>}
        {newCount > 0 && <p className="small" style={{ margin: '4px 0 0', fontWeight: 600 }}>{t('newExercisesIntro', { n: newCount })}</p>}
      </div>
      <PreviewList items={day.items} seen={seen} exs={exs} lang={settings.lang} t={t} />
      <div style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: 'min(480px,100%)', background: '#fff', borderTop: '1px solid var(--line)', padding: '12px 20px max(20px, env(safe-area-inset-bottom))' }}>
        <Link to={startHref} className="btn">{routine ? t('begin') : t('beginWarmup')}</Link>
      </div>
    </div>
  );
}

/** Circuits shown as grouped rows: a "Circuit n · m rounds" header with its exercises indented,
 * everything else a plain row (UI_DESIGN §4, M1.8 #6). */
function PreviewList({ items, seen, exs, lang, t }: {
  items: Item[]; seen: Set<string> | undefined; exs: Map<string, Exercise>; lang: Lang; t: TFn;
}) {
  let n = 0;
  return (
    <ol className="list pad" style={{ flex: 1, paddingBottom: 100 }}>
      {groupedRows(items).map((row) => {
        if (row.kind === 'single') {
          n += 1;
          return <PreviewItemRow key={row.item.id} it={row.item} n={n} seen={seen} exs={exs} lang={lang} t={t} />;
        }
        return (
          <li key={row.items[0].id}>
            <div className="small" style={{ fontWeight: 700, padding: '10px 0 2px' }}>{t('circuitHeader', { n: row.circuitNo, m: row.rounds })}</div>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, paddingLeft: 20 }}>
              {row.items.map((it) => { n += 1; return <PreviewItemRow key={it.id} it={it} n={n} seen={seen} exs={exs} lang={lang} t={t} />; })}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

function PreviewItemRow({ it, n, seen, exs, lang, t }: {
  it: Item; n: number; seen: Set<string> | undefined; exs: Map<string, Exercise>; lang: Lang; t: TFn;
}) {
  const ex = exs.get(it.exerciseId);
  const isNew = !seen?.has(it.exerciseId) && !it.seconds;
  return (
    <li>
      <Link to={`/guide/${it.exerciseId}`} className="li">
        <Thumb ex={ex} n={n} size={46} />
        <span className="grow">
          <span className="name">{exName(ex, lang, it.exerciseId)}{isNew && <span className="tag-new">{t('new')}</span>}</span>
        </span>
        <span className="rx">{fmtItem(it)}</span>
      </Link>
    </li>
  );
}
