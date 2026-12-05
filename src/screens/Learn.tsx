import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/app';
import { useExercises, useProgram } from '../lib/hooks';
import { COLLECTIONS, exName, GROUPS, thumbOf } from '../lib/exercises';
import { save, uid } from '../lib/db';
import { ROUTINES } from '../data/routines';
import { EATING_OUT } from '../data/eatingOut';
import type { CustomExercise, Item } from '../lib/types';
import type { Key } from '../lib/i18n';
import { Icon, Sheet, Skeleton, toast } from '../components/ui';

const COLLECTION_LABEL: Record<(typeof COLLECTIONS)[number], Key> = {
  gym: 'collectionGym', home: 'collectionHome', yoga: 'collectionYoga',
};

export default function Learn() {
  const { t, settings } = useApp();
  const lang = settings.lang;
  const exs = useExercises();
  const p = useProgram();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const addTo = params.get('addTo');
  const [q, setQ] = useState('');
  const [g, setG] = useState<string>('all');
  const [c, setC] = useState<string>('all');
  const [view, setView] = useState<'exercises' | 'routines' | 'food'>('exercises');
  const [creating, setCreating] = useState(false);
  const list = useMemo(() => {
    if (!exs) return [];
    const s = q.trim().toLowerCase();
    return [...exs.values()]
      .filter((e) => (g === 'all' || e.group === g) && (c === 'all' || e.collection === c) && (!s || e.name.en.toLowerCase().includes(s) || e.name.my.includes(q.trim())))
      .sort((a, b) => Number(!thumbOf(a)) - Number(!thumbOf(b)) || a.name.en.localeCompare(b.name.en));
  }, [exs, q, g, c]);
  if (!exs) return <Skeleton />;
  const targetDay = addTo ? p?.days.find((d) => d.id === addTo) : undefined;
  const filtered = q.trim() !== '' || g !== 'all' || c !== 'all';

  const pick = async (id: string) => {
    if (!targetDay) return nav(`/guide/${id}`);
    const ex = exs.get(id)!;
    await save('items', {
      id: uid(), dayId: targetDay.id, position: targetDay.items.length, exerciseId: id, sets: 3,
      reps: ex.kind === 'reps' ? [12] : null, seconds: ex.kind === 'time' ? 30 : null, group: null,
    } as Item);
    toast(t('added', { n: targetDay.dayNo }));
    nav('/plan');
  };

  return (
    <div className="page">
      <header className="pad" style={{ paddingTop: 20 }}>
        <div className="between" style={{ alignItems: 'flex-end' }}>
          <h1 className="h1">{targetDay ? t('addExercise') : t('learn')}</h1>
          <button className="link" onClick={() => setCreating(true)}>{t('newExercise')}</button>
        </div>
        {targetDay && <p className="small muted" style={{ margin: '6px 0 0' }}>{t('day')} {targetDay.dayNo} · {targetDay.name[lang]}</p>}
      </header>
      {!targetDay && (
        <div className="underline-tabs" style={{ margin: '14px 20px 0' }} role="tablist">
          {(['exercises', 'routines', 'food'] as const).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}>
              {t(v === 'exercises' ? 'tabExercises' : v === 'routines' ? 'tabRoutines' : 'tabEatingOut')}
            </button>
          ))}
        </div>
      )}
      {view === 'routines' && !targetDay ? (
        <div className="pad" style={{ paddingTop: 14 }}>
          <ul className="list">
            {ROUTINES.map((r) => (
              <li key={r.id}>
                <Link to={`/routine/${r.id}/preview`} className="li">
                  <span className="grow">
                    <span className="name" style={{ display: 'block' }}>{r.name[lang]}</span>
                    <span className="tiny muted">{t('aboutMin', { n: r.minutes })} · {r.kind === 'home' ? t('routineTagHome') : t('routineTagYoga')}</span>
                  </span>
                  <Icon name="fwd" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : view === 'food' && !targetDay ? (
        <div className="pad" style={{ paddingTop: 14, display: 'grid', gap: 12 }}>
          {EATING_OUT.map((c) => (
            <div key={c.id} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 14 }}>
              <h2 className="h2" style={{ marginBottom: 6 }}>{c.title[lang]}</h2>
              <p style={{ margin: '0 0 6px' }}>{c.swap[lang]}</p>
              <p className="small muted" style={{ margin: 0 }}>{c.portionTip[lang]}</p>
            </div>
          ))}
        </div>
      ) : (
        <>
          <label className="search" style={{ margin: '14px 20px 0' }}>
            <Icon name="search" size={18} />
            <input aria-label={t('search')} placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="underline-tabs" style={{ margin: '12px 20px 0' }} role="tablist">
            {['all', ...COLLECTIONS].map((k) => (
              <button key={k} role="tab" aria-selected={c === k} onClick={() => setC(k)}>{k === 'all' ? t('all') : t(COLLECTION_LABEL[k as (typeof COLLECTIONS)[number]])}</button>
            ))}
          </div>
          <div className="underline-tabs" style={{ margin: '8px 20px 0' }} role="tablist">
            {['all', ...GROUPS].map((k) => (
              <button key={k} role="tab" aria-selected={g === k} onClick={() => setG(k)}>{t(k as 'all')}</button>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: '14px 12px', padding: '14px 20px 0' }}>
            {list.map((e) => (
              <button key={e.id} onClick={() => void pick(e.id)} style={{ border: 0, background: 'none', padding: 0, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {thumbOf(e)
                  ? <img src={thumbOf(e)!} alt="" loading="lazy" style={{ width: '100%', aspectRatio: '1', borderRadius: 10, background: 'var(--media)', objectFit: 'cover' }} />
                  : <span style={{ width: '100%', aspectRatio: '1', borderRadius: 10, background: 'var(--soft)', display: 'grid', placeItems: 'center', color: 'var(--ink3)' }}><Icon name="camera" size={28} /></span>}
                <span style={{ display: 'flex', flexDirection: 'column' }}>
                  <b style={{ fontSize: 15, lineHeight: 1.25 }}>{exName(e, lang)}</b>
                  <span className="small muted">{lang === 'my' ? e.name.en : e.name.my}</span>
                </span>
              </button>
            ))}
          </div>
          {!list.length && (
            <div className="pad" style={{ paddingTop: 16 }}>
              <p className="muted" style={{ margin: '0 0 10px' }}>{filtered ? t('noExercisesMatch') : t('noExercises')}</p>
              {filtered && <button className="link" onClick={() => { setQ(''); setG('all'); setC('all'); }}>{t('clearFilters')}</button>}
            </div>
          )}
        </>
      )}
      {creating && <NewExercise onClose={() => setCreating(false)} />}
      {!targetDay && <p className="pad tiny muted" style={{ marginTop: 20 }}><Link to="/settings">{t('credit')}</Link></p>}
    </div>
  );
}

function NewExercise({ onClose }: { onClose: () => void }) {
  const { t } = useApp();
  const nav = useNavigate();
  const [f, setF] = useState({ en: '', my: '', group: 'legs', equipment: 'dumbbell', kind: 'reps' as 'reps' | 'time' });
  const submit = async () => {
    if (!f.en.trim()) return;
    const id = 'c-' + uid();
    await save('customExercises', {
      id, name: { en: f.en.trim(), my: f.my.trim() }, equipment: f.equipment, kind: f.kind, easier: null, harder: null,
      images: [], summary: '', steps: [], tips: [], muscles: [], muscles2: [], group: f.group, level: 'beginner', source: 'custom',
      collection: f.equipment === 'none' ? 'home' : 'gym',
    } as unknown as CustomExercise & { id: string });
    onClose();
    nav(`/guide/${id}`);
  };
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Sheet onClose={onClose} label={t('newExercise')}>
      <h2 className="h2" style={{ fontSize: 22, marginBottom: 12 }}>{t('newExercise')}</h2>
      <label className="field">{t('name')}<input value={f.en} onChange={set('en')} maxLength={60} /></label>
      <label className="field">{t('nameMy')}<input value={f.my} onChange={set('my')} maxLength={60} /></label>
      <label className="field">{t('group')}<select value={f.group} onChange={set('group')}>{GROUPS.map((g) => <option key={g} value={g}>{t(g)}</option>)}</select></label>
      <label className="field">{t('equipment')}<select value={f.equipment} onChange={set('equipment')}>{['none', 'dumbbell', 'barbell', 'kettlebell', 'machine', 'cable', 'box', 'mat'].map((x) => <option key={x}>{x}</option>)}</select></label>
      <label className="field">{t('countedBy')}<select value={f.kind} onChange={set('kind')}><option value="reps">{t('byReps')}</option><option value="time">{t('byTime')}</option></select></label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <button className="btn outline" onClick={onClose}>{t('cancel')}</button>
        <button className="btn" onClick={() => void submit()} disabled={!f.en.trim()}>{t('save')}</button>
      </div>
    </Sheet>
  );
}
