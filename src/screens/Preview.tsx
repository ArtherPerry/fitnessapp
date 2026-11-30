import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../lib/app';
import { useExercises, useProgram } from '../lib/hooks';
import { exName } from '../lib/exercises';
import { fmtItem } from '../lib/coach';
import { db } from '../lib/db';
import { Icon, Thumb } from '../components/ui';

const EQ: Record<string, string> = { dumbbell: 'dumbbells', barbell: 'a barbell', kettlebell: 'a kettlebell', mat: 'a mat', box: 'a bench or step', cable: 'the cable machine', machine: 'machines' };

export default function Preview() {
  const { dayId } = useParams();
  const { t, settings } = useApp();
  const p = useProgram();
  const exs = useExercises();
  const seen = useLiveQuery(async () => new Set((await db.setLogs.toArray()).map((l) => l.exerciseId)), []);
  const day = p?.days.find((d) => d.id === dayId);
  if (!day || !exs) return null;
  const sets = day.items.reduce((a, i) => a + i.sets, 0);
  const minutes = Math.round(day.items.reduce((a, it) => a + (it.seconds ? it.sets * it.seconds + (it.sets - 1) * day.rest : it.sets * (40 + day.rest)), 0) / 60);
  const equip = [...new Set(day.items.map((i) => exs.get(i.exerciseId)?.equipment).filter((e): e is string => !!e && e !== 'none'))].map((e) => EQ[e] ?? e);

  return (
    <div className="shell" style={{ minHeight: '100dvh' }}>
      <div className="topbar" style={{ paddingBottom: 0 }}>
        <Link to="/" className="icon-btn" aria-label={t('today')}><Icon name="back" /></Link>
      </div>
      <div className="pad" style={{ paddingBottom: 12, borderBottom: '1px solid var(--line)' }}>
        <h1 className="h1" style={{ fontSize: 32 }}>{t('day')} {day.dayNo} · {day.name[settings.lang]}</h1>
        <p style={{ margin: '8px 0 0', fontSize: 15 }}>{t('aboutMin', { n: minutes })} · {sets} {t('sets')} · {t('restBetween', { n: day.rest })}</p>
        {equip.length > 0 && <p className="small muted" style={{ margin: '4px 0 0' }}>{t('bring')}: {equip.join(', ')}</p>}
      </div>
      <ol className="list pad" style={{ flex: 1, paddingBottom: 100 }}>
        {day.items.map((it, n) => {
          const ex = exs.get(it.exerciseId);
          const isNew = !seen?.has(it.exerciseId) && !it.seconds;
          return (
            <li key={it.id}>
              <Link to={`/guide/${it.exerciseId}`} className="li">
                <Thumb ex={ex} n={n + 1} size={46} />
                <span className="grow">
                  <span className="name">{exName(ex, settings.lang, it.exerciseId)}</span>
                  {isNew && <span className="tiny accent" style={{ fontWeight: 600 }}>{t('newGuide')}</span>}
                </span>
                <span className="rx">{fmtItem(it)}</span>
              </Link>
            </li>
          );
        })}
      </ol>
      <div style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: 'min(480px,100%)', background: '#fff', borderTop: '1px solid var(--line)', padding: '12px 20px max(20px, env(safe-area-inset-bottom))' }}>
        <Link to={`/workout/${day.id}`} className="btn">{t('beginWarmup')}</Link>
      </div>
    </div>
  );
}
