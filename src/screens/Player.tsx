import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../lib/app';
import { useExercises, useProgram } from '../lib/hooks';
import { alive, db, save, uid } from '../lib/db';
import { exName } from '../lib/exercises';
import { fmtTime, historyFor, suggestWeight, targetFor, type Suggestion } from '../lib/coach';
import { keepAwake, signal, unlockAudio } from '../lib/device';
import type { Exercise, Item, Rating, Session, SetLog } from '../lib/types';
import { Confirm, Demo, Icon, Sheet, Thumb, toast } from '../components/ui';

const NO_REST_AFTER = new Set(['dynamic-stretch', 'warm-up-walk', 'static-stretch', 'treadmill-or-bike']);
type Q = Item & { swappedFrom?: string };
type Phase = 'work' | 'rest' | 'done';

export default function Player() {
  const { dayId } = useParams();
  const nav = useNavigate();
  const { t, settings } = useApp();
  const lang = settings.lang;
  const p = useProgram();
  const exs = useExercises();
  const day = p?.days.find((d) => d.id === dayId);

  const [queue, setQueue] = useState<Q[] | null>(null);
  const [i, setI] = useState(0);
  const [s, setS] = useState(0);
  const [phase, setPhase] = useState<Phase>('work');
  const [session, setSession] = useState<Session | null>(null);
  const [logs, setLogs] = useState<SetLog[]>([]);
  const [history, setHistory] = useState<{ logs: SetLog[]; sessions: Session[] }>({ logs: [], sessions: [] });
  const [logging, setLogging] = useState(false);
  const [reps, setReps] = useState(0);
  const [weight, setWeight] = useState<number | ''>('');
  const [panel, setPanel] = useState<null | 'how' | 'form' | 'easier' | 'swap' | 'pain'>(null);
  const [leaving, setLeaving] = useState(false);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const [restTotal, setRestTotal] = useState(60);
  const tick = useRef<number>();

  // Start: copy the day's items and open a session.
  useEffect(() => {
    if (!day || queue) return;
    setQueue(day.items.map((x) => ({ ...x })));
    (async () => {
      const sess = await save('sessions', { id: uid(), dayId: day.id, startedAt: Date.now(), endedAt: null, status: 'active' } as Session);
      setSession(sess);
      setHistory({ logs: alive(await db.setLogs.toArray()), sessions: alive(await db.sessions.toArray()) });
    })();
    void keepAwake(true);
    return () => { void keepAwake(false); };
  }, [day, queue]);

  const item = queue?.[i];
  const ex: Exercise | undefined = item ? exs?.get(item.exerciseId) : undefined;
  const suggestion: Suggestion | null = useMemo(() => {
    if (!item || !ex || item.seconds) return null;
    return suggestWeight(item, ex.group, historyFor(item.exerciseId, history.logs, history.sessions), ex.equipment);
  }, [item, ex, history]);

  // Prepare each set.
  useEffect(() => {
    if (!item) return;
    setReps(targetFor(item, s) ?? 0);
    const sameEx = logs.filter((l) => l.exerciseId === item.exerciseId && l.weightKg != null).at(-1);
    setWeight(sameEx?.weightKg ?? suggestion?.weightKg ?? '');
    if (item.seconds && phase === 'work') { setEndAt(null); setLeft(item.seconds * 1000); }
  }, [item, s, phase, suggestion]); // eslint-disable-line react-hooks/exhaustive-deps

  const advance = useCallback((withRest: boolean) => {
    if (!queue || !item) return;
    const lastSet = s + 1 >= item.sets;
    const restOK = withRest && !NO_REST_AFTER.has(item.exerciseId) && day;
    if (!lastSet) setS(s + 1);
    else if (i + 1 < queue.length) { setI(i + 1); setS(0); }
    else { setPhase('done'); return; }
    setPanel(null);
    if (restOK && day) { setRestTotal(day.rest); setEndAt(Date.now() + day.rest * 1000); setPhase('rest'); }
    else { setEndAt(null); setPhase('work'); }
  }, [queue, item, s, i, day]);

  const logSet = useCallback(async (rating: Rating | null, opts: { seconds?: number } = {}) => {
    if (!item || !session) return;
    const row = await save('setLogs', {
      id: uid(), sessionId: session.id, exerciseId: item.exerciseId, setNo: s + 1,
      reps: item.seconds ? null : reps, seconds: opts.seconds ?? null,
      weightKg: weight === '' ? null : Number(weight), rating, swappedFrom: item.swappedFrom ?? null, pain: null, at: Date.now(),
      itemId: item.id, round: s, blockId: null, skipped: false,
    } as SetLog);
    setLogs((l) => [...l, row]);
    setLogging(false);
    advance(true);
  }, [item, session, s, reps, weight, advance]);

  // Timers: rest countdown and timed exercises.
  useEffect(() => {
    clearInterval(tick.current);
    if (endAt == null) return;
    tick.current = window.setInterval(() => {
      const ms = endAt - Date.now();
      setLeft(Math.max(0, ms));
      if (ms <= 0) {
        clearInterval(tick.current);
        signal(settings.sound);
        if (phase === 'rest') { setEndAt(null); setPhase('work'); }
        else if (item?.seconds) void logSet(null, { seconds: item.seconds });
      }
    }, 250);
    return () => clearInterval(tick.current);
  }, [endAt, phase, item, logSet, settings.sound]);

  // Finish: close the session.
  useEffect(() => {
    if (phase !== 'done' || !session || session.status === 'done') return;
    void (async () => {
      const done = await save('sessions', { ...session, status: 'done' as const, endedAt: Date.now() });
      setSession(done);
      void keepAwake(false);
    })();
  }, [phase, session]);

  if (!day || !exs || !queue) return null;

  const leave = async () => {
    if (session && session.status === 'active') await save('sessions', { ...session, status: 'abandoned', endedAt: Date.now() });
    nav('/');
  };

  if (phase === 'done') return <Summary day={day} logs={logs} history={history} exs={exs} session={session} queue={queue} />;

  const progress = ((i + (item ? s / item.sets : 0)) / queue.length) * 100;
  const top = (
    <>
      <div className="progressline"><i style={{ width: `${progress}%` }} /></div>
      <div className="topbar">
        <button className="icon-btn" onClick={() => setLeaving(true)} aria-label={t('leave')}><Icon name="close" /></button>
        <span className="small" style={{ fontWeight: 600 }}>{phase === 'rest' ? t('rest') : t('exerciseNofM', { n: i + 1, m: queue.length })}</span>
        {phase === 'rest'
          ? <button className="link" style={{ textDecoration: 'none', padding: '0 10px' }} onClick={() => setPhase('done')}>{t('end')}</button>
          : <button className="link accent" style={{ textDecoration: 'none', padding: '0 10px' }} onClick={() => setPanel('pain')}>{t('pain')}</button>}
      </div>
    </>
  );
  const confirm = leaving && <Confirm text={t('leaveQ')} yes={t('leave')} no={t('keepGoing')} onYes={leave} onNo={() => setLeaving(false)} />;

  if (phase === 'rest' && item) {
    return (
      <div className="shell">
        {top}
        <div className="pad" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <span role="timer" className="num" style={{ fontSize: 150, lineHeight: 0.95, letterSpacing: '-0.02em' }}>{fmtTime(Math.ceil(left / 1000))}</span>
          <div style={{ height: 6, background: 'var(--soft)', borderRadius: 3, marginTop: 10, overflow: 'hidden' }}>
            <div style={{ height: 6, background: 'var(--accent)', width: `${(left / (restTotal * 1000)) * 100}%` }} />
          </div>
          <div className="row" style={{ marginTop: 20 }}>
            <button className="btn quiet" onClick={() => { setEndAt((e) => (e ?? Date.now()) + 15000); setRestTotal((r) => r + 15); }}>+15 s</button>
          </div>
        </div>
        <div className="pad" style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
          <div className="row">
            <Thumb ex={ex} size={84} />
            <div>
              <div className="small muted">{t('next')} · {t('setNofM', { n: s + 1, m: item.sets })}</div>
              <b style={{ fontSize: 18 }}>{exName(ex, lang, item.exerciseId)}</b>
              <div className="small">{item.seconds ? fmtTime(item.seconds) : `${targetFor(item, s)} ${t('reps')}`}{weight !== '' ? ` · ${weight} kg` : ''}</div>
            </div>
          </div>
        </div>
        <div className="pad" style={{ padding: '16px 20px max(24px, env(safe-area-inset-bottom))' }}>
          <button className="btn" onClick={() => { setEndAt(null); setPhase('work'); }}>{t('skipRest')}</button>
        </div>
        {confirm}
      </div>
    );
  }

  if (!item || !ex) return null;
  const timed = Boolean(item.seconds);
  const running = endAt != null;
  const sugText = suggestion && !timed ? (
    suggestion.kind === 'first' ? t('suggestedFirst')
      : suggestion.kind === 'up' ? t('suggestedUp', { w: suggestion.weightKg ?? '' })
      : suggestion.kind === 'down' ? t('suggestedDown', { w: suggestion.weightKg ?? '' })
      : suggestion.weightKg != null ? t('suggestedSame', { w: suggestion.weightKg }) : null
  ) : null;
  const usesWeight = !timed && !['none', 'mat', 'box'].includes(ex.equipment);
  const easierEx = ex.easier ? exs.get(ex.easier) : undefined;
  const alternatives = [...exs.values()].filter((e) => e.group === ex.group && e.id !== ex.id && e.kind === ex.kind && e.images.length).slice(0, 5);

  const skipExercise = () => {
    setPanel(null); setEndAt(null);
    if (i + 1 < queue.length) { setI(i + 1); setS(0); setPhase('work'); } else setPhase('done');
  };
  const swapTo = (target: Exercise, reason: string) => {
    setQueue((q) => q!.map((x, k) => (k === i ? { ...x, exerciseId: target.id, swappedFrom: x.swappedFrom ?? x.exerciseId } : x)));
    setPanel(null);
    toast(reason);
  };

  return (
    <div className="shell">
      {top}
      <Demo ex={ex} height={300} />
      <div className="pad" style={{ paddingTop: 16 }}>
        <div className="between" style={{ alignItems: 'flex-end' }}>
          <h1 className="h1" style={{ fontSize: 30 }}>{exName(ex, lang)}</h1>
          {item.sets > 1 && <span className="small muted" style={{ whiteSpace: 'nowrap', paddingBottom: 3 }}>{t('setNofM', { n: s + 1, m: item.sets })}</span>}
        </div>
        {item.swappedFrom && <span className="tiny accent" style={{ fontWeight: 700 }}>{t('swapped')}</span>}
        {item.sets > 1 && (
          <div className="row" style={{ gap: 4, marginTop: 10 }} aria-hidden="true">
            {Array.from({ length: item.sets }, (_, k) => <span key={k} style={{ flex: 1, height: 4, borderRadius: 2, background: k < s ? 'var(--ink)' : k === s ? 'var(--accent)' : 'var(--line)' }} />)}
          </div>
        )}
      </div>

      {timed ? (
        <div className="pad" style={{ paddingTop: 12 }}>
          <span role="timer" className="num" style={{ fontSize: 96, lineHeight: 1 }}>{fmtTime(Math.ceil(left / 1000))}</span>
        </div>
      ) : (
        <div className="stats pad" style={{ margin: '14px 20px 0', padding: 0 }}>
          <div><b style={{ fontSize: 60 }}>{targetFor(item, s)}</b><span style={{ fontSize: 15 }}>{t('reps')}</span></div>
          {usesWeight && <div><b style={{ fontSize: 60 }}>{weight === '' ? '–' : weight}</b><span style={{ fontSize: 15 }}>kg</span></div>}
        </div>
      )}
      {sugText && <p className="pad small" style={{ margin: '10px 0 0', color: 'var(--ink2)' }}>{sugText}</p>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', margin: '10px 12px 0' }}>
        {([['how', 'book', t('howTo')], ['form', 'check', t('formCheck')], ['easier', 'down', t('easier')], ['swap', 'swap', t('swap')]] as const).map(([k, ic, label]) => (
          <button key={k} onClick={() => setPanel(k)} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '8px 0', border: 0, background: 'none', fontWeight: 600, fontSize: 13 }}>
            <Icon name={ic} />{label}
          </button>
        ))}
      </div>

      <div style={{ marginTop: 'auto', padding: '12px 20px max(24px, env(safe-area-inset-bottom))' }}>
        {timed ? (
          <div style={{ display: 'grid', gridTemplateColumns: running ? '1fr' : '1fr auto', gap: 10 }}>
            <button className="btn" onClick={() => {
              unlockAudio();
              if (running) { setLeft(Math.max(0, endAt! - Date.now())); setEndAt(null); } else setEndAt(Date.now() + left);
            }}>{running ? t('pause') : left < item.seconds! * 1000 ? t('resume') : t('startTimer')}</button>
            {!running && <button className="btn quiet" onClick={() => void logSet(null, { seconds: Math.round((item.seconds! * 1000 - left) / 1000) })}>{t('done')}</button>}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10 }}>
            <button className="btn" onClick={() => { unlockAudio(); setLogging(true); }}>{t('logSet', { n: s + 1 })}</button>
            <button className="btn quiet" onClick={skipExercise}>{t('skip')}</button>
          </div>
        )}
      </div>

      {logging && (
        <Sheet onClose={() => setLogging(false)} label={t('logSet', { n: s + 1 })}>
          <div className="between" style={{ marginBottom: 12 }}><b style={{ fontSize: 19 }}>{t('setNofM', { n: s + 1, m: item.sets })} · {exName(ex, lang)}</b></div>
          <div className="between" style={{ alignItems: 'center', borderBottom: '1px solid var(--line)', paddingBottom: 12 }}>
            <span>{t('repsDone')}</span>
            <Stepper value={reps} onChange={setReps} step={1} label={t('reps')} />
          </div>
          {usesWeight && (
            <div className="between" style={{ alignItems: 'center', padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
              <span>{t('weight')} (kg)</span>
              <Stepper value={weight === '' ? 0 : weight} onChange={setWeight} step={ex.group === 'legs' ? 2.5 : 1} label="kg" />
            </div>
          )}
          <p style={{ fontWeight: 700, margin: '16px 0 10px' }}>{t('howManyMore')}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 }}>
            {([['easy', '4+', t('easy')], ['right', '2–3', t('aboutRight')], ['hard', '0–1', t('hard')]] as const).map(([r, n, l]) => (
              <button key={r} onClick={() => void logSet(r)} style={{ minHeight: 64, borderRadius: 10, border: r === 'right' ? '2px solid var(--ink)' : '1px solid var(--line)', background: '#fff' }}>
                <b className="num" style={{ fontSize: 22, display: 'block' }}>{n}</b><span className="tiny muted">{l}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}

      {panel === 'how' && (
        <Sheet onClose={() => setPanel(null)} label={t('howTo')}>
          <h2 className="h2" style={{ marginBottom: 8 }}>{t('doIt')}</h2>
          <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>{ex.steps.map((x, k) => <li key={k}>{x}</li>)}</ol>
          <Link to={`/guide/${ex.id}`} className="btn outline" style={{ marginTop: 16 }}>{t('howTo')} →</Link>
        </Sheet>
      )}
      {panel === 'form' && (
        <Sheet onClose={() => setPanel(null)} label={t('formCheck')}>
          <h2 className="h2" style={{ marginBottom: 8 }}>{t('formCheck')}</h2>
          <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>{(ex.tips.length ? ex.tips : [t('breathingText')]).map((x, k) => <li key={k}>{x}</li>)}</ul>
        </Sheet>
      )}
      {panel === 'easier' && (
        <Sheet onClose={() => setPanel(null)} label={t('easier')}>
          {easierEx ? (
            <>
              <div className="row" style={{ marginBottom: 14 }}><Thumb ex={easierEx} size={72} /><b style={{ fontSize: 18 }}>{exName(easierEx, lang)}</b></div>
              <button className="btn" onClick={() => swapTo(easierEx, t('swapped'))}>{t('swap')}</button>
            </>
          ) : <p style={{ margin: 0 }}>{t('noEasier')}</p>}
        </Sheet>
      )}
      {panel === 'swap' && (
        <Sheet onClose={() => setPanel(null)} label={t('swap')}>
          <p style={{ margin: '0 0 8px', fontWeight: 600 }}>{t('machineBusy')}</p>
          {alternatives.map((a) => (
            <button key={a.id} className="li" onClick={() => swapTo(a, exName(a, lang))}><Thumb ex={a} /><span className="grow name">{exName(a, lang)}</span></button>
          ))}
        </Sheet>
      )}
      {panel === 'pain' && (
        <Sheet onClose={() => setPanel(null)} label={t('painTitle')}>
          <h2 className="h2">{t('painTitle')}</h2>
          <p className="small muted">{t('painNote')}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 }}>
            {t('painPlaces').split(',').map((place) => (
              <button key={place} className="btn quiet" style={{ width: '100%' }} onClick={async () => {
                if (session) {
                  const row = await save('setLogs', { id: uid(), sessionId: session.id, exerciseId: item.exerciseId, setNo: 0, reps: null, seconds: null, weightKg: null, rating: null, swappedFrom: null, pain: place, at: Date.now(), itemId: item.id, round: s, blockId: null, skipped: true } as SetLog);
                  setLogs((l) => [...l, row]);
                }
                setPanel(null);
                if (i + 1 < queue.length) { setI(i + 1); setS(0); } else setPhase('done');
              }}>{place}</button>
            ))}
          </div>
        </Sheet>
      )}
      {confirm}
    </div>
  );
}

function Stepper({ value, onChange, step, label }: { value: number; onChange: (v: number) => void; step: number; label: string }) {
  return (
    <div className="row" style={{ gap: 10 }}>
      <button className="icon-btn" style={{ border: '1px solid var(--line)' }} aria-label={`− ${label}`} onClick={() => onChange(Math.max(0, +(value - step).toFixed(2)))}>−</button>
      <span className="num" style={{ fontSize: 32, minWidth: 56, textAlign: 'center' }}>{value}</span>
      <button className="icon-btn" style={{ border: '1px solid var(--line)' }} aria-label={`+ ${label}`} onClick={() => onChange(+(value + step).toFixed(2))}>+</button>
    </div>
  );
}

function Summary({ day, logs, history, exs, session, queue }: {
  day: { dayNo: number; name: { en: string; my: string }; id: string }; logs: SetLog[]; history: { logs: SetLog[]; sessions: Session[] };
  exs: Map<string, Exercise>; session: Session | null; queue: Q[];
}) {
  const { t, settings } = useApp();
  const lang = settings.lang;
  const real = logs.filter((l) => l.setNo > 0);
  const mins = session ? Math.max(1, Math.round(((session.endedAt ?? Date.now()) - session.startedAt) / 60000)) : 0;
  const exercisesDone = new Set(real.map((l) => l.exerciseId)).size;
  const records = [...new Set(real.map((l) => l.exerciseId))].map((id) => {
    const today = real.filter((l) => l.exerciseId === id && l.weightKg != null);
    if (!today.length) return null;
    const best = today.reduce((a, b) => ((b.weightKg ?? 0) > (a.weightKg ?? 0) ? b : a));
    const before = history.logs.filter((l) => l.exerciseId === id && l.weightKg != null).map((l) => l.weightKg!);
    return !before.length || best.weightKg! > Math.max(...before) ? best : null;
  }).filter((x): x is SetLog => !!x).slice(0, 4);
  const ups = queue.filter((it) => !it.seconds).map((it) => {
    const ex = exs.get(it.exerciseId);
    const mine = real.filter((l) => l.exerciseId === it.exerciseId);
    if (!ex || !mine.length) return null;
    const sug = suggestWeight(it, ex.group, [mine], ex.equipment);
    return sug.kind === 'up' ? { ex, w: sug.weightKg } : null;
  }).filter((x): x is { ex: Exercise; w: number | null } => !!x).slice(0, 2);

  return (
    <div className="shell">
      <div className="progressline"><i style={{ width: '100%' }} /></div>
      <div className="pad" style={{ paddingTop: 36 }}>
        <span className="muted">{t('day')} {day.dayNo} · {day.name[lang]}</span>
        <h1 className="h1" style={{ fontSize: 44, marginTop: 6 }}>{t('workoutDone')}</h1>
      </div>
      <div className="stats" style={{ margin: '22px 20px 0' }}>
        <div><b>{exercisesDone}</b><span>{t('exercises')}</span></div>
        <div><b>{real.length}</b><span>{t('sets')}</span></div>
        <div><b>{mins}</b><span>{t('minutes')}</span></div>
      </div>
      {records.length > 0 && (
        <section className="section">
          <h2 className="h2">{t('firstRecords')}</h2>
          {records.map((r) => (
            <div key={r.id} className="li"><Thumb ex={exs.get(r.exerciseId)} size={44} /><span className="grow">{exName(exs.get(r.exerciseId), lang)}</span><b className="num" style={{ fontSize: 18 }}>{r.weightKg} kg × {r.reps}</b></div>
          ))}
        </section>
      )}
      {ups.map((u) => (
        <section key={u.ex.id} className="note-box" style={{ margin: '14px 20px 0' }}>
          <b>{t('nextTime')}: {exName(u.ex, lang)} {u.w} kg</b>
          <p className="small" style={{ margin: '4px 0 0' }}>{t('suggestedUp', { w: u.w ?? '' })}</p>
        </section>
      ))}
      <div style={{ marginTop: 'auto', padding: '16px 20px max(24px, env(safe-area-inset-bottom))' }}>
        <Link to="/" className="btn">{t('backToToday')}</Link>
      </div>
    </div>
  );
}
