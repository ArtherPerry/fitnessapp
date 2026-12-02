import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../lib/app';
import { useExercises, useProgram } from '../lib/hooks';
import { exName, muscle } from '../lib/exercises';
import { db, save, uid } from '../lib/db';
import type { Item } from '../lib/types';
import { Icon, Sheet, Thumb, toast, useOwnPhoto } from '../components/ui';

export default function Guide() {
  const { id } = useParams();
  const nav = useNavigate();
  const { t, settings } = useApp();
  const lang = settings.lang;
  const exs = useExercises();
  const p = useProgram();
  const own = useOwnPhoto(id);
  const [adding, setAdding] = useState(false);
  const ex = id ? exs?.get(id) : undefined;
  if (!exs) return null;
  if (!ex) return <div className="shell pad"><p>Not found.</p><Link to="/learn">← {t('learn')}</Link></div>;
  const easier = ex.easier ? exs.get(ex.easier) : undefined;
  const harder = ex.harder ? exs.get(ex.harder) : undefined;
  const start = ex.images.find((i) => i.pose === 'start') ?? ex.images[0];
  const end = ex.images.find((i) => i.pose === 'peak');

  const onPhoto = async (f?: File) => {
    if (!f) return;
    await db.media.put({ id: ex.id, blob: f, updatedAt: Date.now() });
    toast('✓');
  };
  const addTo = async (dayId: string, dayNo: number) => {
    const items = p?.days.find((d) => d.id === dayId)?.items ?? [];
    await save('items', {
      id: uid(), dayId, position: items.length, exerciseId: ex.id, sets: 3,
      reps: ex.kind === 'reps' ? [12] : null, seconds: ex.kind === 'time' ? 30 : null, group: null,
    } as Item);
    setAdding(false);
    toast(t('added', { n: dayNo }));
  };

  return (
    <div className="shell">
      <div className="topbar">
        <button className="icon-btn" onClick={() => (history.length > 1 ? nav(-1) : nav('/learn'))} aria-label={t('cancel')}><Icon name="close" /></button>
      </div>
      <div className="pad" style={{ paddingBottom: 16 }}>
        <h1 className="h1">{exName(ex, lang)}</h1>
        <p className="muted" style={{ margin: '6px 0 0', fontSize: 15 }}>{lang === 'my' ? ex.name.en : ex.name.my} · {t((ex.group as 'legs') ?? 'full')} · {ex.equipment}</p>
      </div>

      {start ? (
        <div style={{ display: 'grid', gridTemplateColumns: end ? '1fr 1fr' : '1fr', gap: 2 }}>
          <figure style={{ margin: 0 }}>
            <div className="media"><img src={start.src} alt={`${ex.name.en}: start`} style={{ width: '100%', aspectRatio: '1' }} /></div>
            {end && <figcaption className="small" style={{ padding: '8px 20px 0' }}><b className="num" style={{ fontSize: 20, marginRight: 6 }}>1</b>{t('start')}</figcaption>}
          </figure>
          {end && (
            <figure style={{ margin: 0 }}>
              <div className="media"><img src={end.src} alt={`${ex.name.en}: end`} style={{ width: '100%', aspectRatio: '1' }} /></div>
              <figcaption className="small" style={{ padding: '8px 12px 0' }}><b className="num" style={{ fontSize: 20, marginRight: 6 }}>2</b>{t('bottom')}</figcaption>
            </figure>
          )}
        </div>
      ) : own ? (
        <div className="media"><img src={own} alt="" style={{ width: '100%', maxHeight: 360, objectFit: 'contain' }} /></div>
      ) : null}
      {ex.imageNote && <p className="pad small muted" style={{ margin: 0, paddingTop: 8, paddingBottom: 0 }}>{ex.imageNote}</p>}

      <div className="pad" style={{ paddingTop: 20, paddingBottom: 120 }}>
        {lang === 'my' && <p className="note-box small" style={{ margin: '0 0 16px' }}>{t('guideMyNote')}</p>}
        <section style={{ paddingBottom: 18, borderBottom: '1px solid var(--line)' }}>
          <h2 className="small muted" style={{ margin: '0 0 6px', fontWeight: 600 }}>{t('works')}</h2>
          <p style={{ margin: 0, fontSize: 17 }}><b>{ex.muscles.map(muscle).join(', ')}</b>{ex.muscles2.length ? `. Also ${ex.muscles2.map(muscle).join(', ')}.` : ''}</p>
          {ex.summary && <p className="muted" style={{ margin: '8px 0 0', fontSize: 15 }}>{ex.summary}</p>}
        </section>

        <section style={{ padding: '18px 0', borderBottom: '1px solid var(--line)' }}>
          <h2 className="h2" style={{ fontSize: 20, marginBottom: 10 }}>{t('doIt')}</h2>
          {ex.steps.map((x, k) => (
            <div key={k} className="row" style={{ alignItems: 'flex-start', gap: 14, padding: '6px 0' }}>
              <span className="num accent" style={{ fontSize: 26, lineHeight: 1, width: 24, flex: 'none' }}>{k + 1}</span>
              <span style={{ fontSize: 16 }}>{x}</span>
            </div>
          ))}
          <p className="note-box" style={{ margin: '10px 0 0', fontSize: 15 }}><b>{t('breathing')}:</b> {t('breathingText')}</p>
        </section>

        {ex.tips.length > 0 && (
          <section style={{ padding: '18px 0', borderBottom: '1px solid var(--line)' }}>
            <h2 className="h2" style={{ fontSize: 20, marginBottom: 8 }}>{t('tips')}</h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }}>{ex.tips.map((x, k) => <li key={k}>{x}</li>)}</ul>
          </section>
        )}

        {(easier || harder) && (
          <section style={{ padding: '18px 0', borderBottom: '1px solid var(--line)' }}>
            <h2 className="h2" style={{ fontSize: 20, marginBottom: 6 }}>{t('tooHardEasy')}</h2>
            {[[easier, t('easier')], [harder, t('harder')]].map(([e, label]) => e && typeof e !== 'string' && (
              <Link key={e.id} to={`/guide/${e.id}`} className="li" style={{ borderBottom: 0 }}>
                <Thumb ex={e} size={64} />
                <span className="grow"><span className="small muted">{label as string}</span><b>{exName(e, lang)}</b></span>
                <Icon name="fwd" />
              </Link>
            ))}
          </section>
        )}

        {ex.kind === 'reps' && ex.equipment !== 'none' && (
          <section style={{ padding: '18px 0', borderBottom: '1px solid var(--line)' }}>
            <h2 className="h2" style={{ fontSize: 20, marginBottom: 6 }}>{t('pickingWeight')}</h2>
            <p style={{ margin: '0 0 12px' }}>{t('pickWeightText')}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', border: '1px solid var(--line)', borderRadius: 8, overflow: 'hidden', textAlign: 'center' }}>
              <div style={{ padding: 10 }}><b className="num" style={{ fontSize: 22, display: 'block' }}>4+</b><span className="small muted">{t('goHeavier')}</span></div>
              <div style={{ padding: 10, background: 'var(--ink)', color: '#fff' }}><b className="num" style={{ fontSize: 22, display: 'block' }}>2–3</b><span className="small">{t('justRight')}</span></div>
              <div style={{ padding: 10 }}><b className="num" style={{ fontSize: 22, display: 'block' }}>0–1</b><span className="small muted">{t('goLighter')}</span></div>
            </div>
          </section>
        )}

        <section style={{ padding: '18px 0' }}>
          <h2 className="h2 accent" style={{ fontSize: 20, marginBottom: 6 }}>{t('stopIf')}</h2>
          <p style={{ margin: 0 }}>{t('stopIfText')}</p>
        </section>

        <label className="row" style={{ border: '1px dashed #c9c9c9', borderRadius: 10, padding: '12px 14px', cursor: 'pointer' }}>
          <Icon name="camera" /> <span className="small" style={{ flex: 1 }}>{t('addPhoto')}</span>
          <input type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={(e) => void onPhoto(e.target.files?.[0])} />
        </label>
        {ex.source === 'repdb' && <p className="tiny muted" style={{ marginTop: 12 }}><a href="https://repdb.co" target="_blank" rel="noreferrer">{t('credit')}</a></p>}
      </div>

      <div style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: 'min(480px,100%)', background: '#fff', borderTop: '1px solid var(--line)', padding: '12px 20px max(20px, env(safe-area-inset-bottom))', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <button className="btn outline" onClick={() => setAdding(true)}>{t('addToPlan')}</button>
        <button className="btn" onClick={() => (history.length > 1 ? nav(-1) : nav('/learn'))}>{t('gotIt')}</button>
      </div>

      {adding && p && (
        <Sheet onClose={() => setAdding(false)} label={t('chooseDay')}>
          <h2 className="h2" style={{ marginBottom: 8 }}>{t('chooseDay')}</h2>
          {p.days.map((d) => (
            <button key={d.id} className="li" onClick={() => void addTo(d.id, d.dayNo)}>
              <b className="num" style={{ fontSize: 20, width: 24 }}>{d.dayNo}</b><span className="grow name">{d.name[lang]}</span>
            </button>
          ))}
        </Sheet>
      )}
    </div>
  );
}
