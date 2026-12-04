import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Exercise, Lang, SetLog } from '../lib/types';
import type { ActiveWorkout } from '../lib/db';
import { useApp } from '../lib/app';
import { useDaily, useExercises, useProgram } from '../lib/hooks';
import { exName, thumbOf } from '../lib/exercises';
import { fmtItem, foodPlanActive, groupLogsByExercise, isCircuitDay } from '../lib/coach';
import { alive, save, todayKey } from '../lib/db';
import { closeActiveWorkout, closeOutcome, getActiveWorkout, isFinishedRow, resumeAge } from '../lib/workout/resume';
import { taskCounts } from '../lib/workout/selectors';
import { fmtSessionSets, sessionSummary } from '../lib/history';
import { workoutKcal } from '../lib/body';
import { Icon, Sheet, Skeleton, Thumb } from '../components/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { ROUTINES } from '../data/routines';
import { routineForDayId } from '../lib/routines';
import type { Routine } from '../data/routines';
import type { Key, TFn } from '../lib/i18n';

const WARMUPS = new Set(['dynamic-stretch', 'warm-up-walk', 'static-stretch']);

export default function Today() {
  const { t, settings } = useApp();
  const p = useProgram();
  const exs = useExercises();
  const daily = useDaily();
  const doneIds = useLiveQuery(async () => new Set((await db.setLogs.toArray()).map((l) => l.exerciseId)), []);
  const hasCheckin = useLiveQuery(async () => alive(await db.checkins.toArray()).length > 0, []);
  const lastWeightKg = useLiveQuery(
    async () => alive(await db.checkins.toArray()).filter((c) => c.weightKg != null).sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.weightKg ?? null,
    [],
  );
  const activeRaw = useLiveQuery(() => getActiveWorkout(), []);
  // A finished workout's row should already be gone (useWorkout deletes it); if one ever slips
  // through — e.g. a debounced write that landed just before the fix — never show it, and sweep it.
  useEffect(() => {
    if (activeRaw && isFinishedRow(activeRaw)) void db.activeWorkout.delete('current');
  }, [activeRaw]);
  // A kept-for-resume row's session is 'partial' (left early) rather than 'active' — Today shows
  // a different panel for each (ROADMAP M2.12 #1).
  const activeSession = useLiveQuery(async () => (activeRaw ? db.sessions.get(activeRaw.sessionId) : undefined), [activeRaw?.sessionId]);
  const partialRow = activeRaw && !isFinishedRow(activeRaw) && activeSession?.status === 'partial' ? activeRaw : undefined;
  const active = activeRaw && !isFinishedRow(activeRaw) && activeSession?.status === 'active' ? activeRaw : undefined;
  const lastDone = p?.done.at(-1);
  const doneTodaySession = lastDone && todayKey(new Date(lastDone.startedAt)) === todayKey() ? lastDone : undefined;
  const todayLogs = useLiveQuery(
    async () => (doneTodaySession ? alive(await db.setLogs.where('sessionId').equals(doneTodaySession.id).toArray()) : []),
    [doneTodaySession?.id],
  );
  const [showSummary, setShowSummary] = useState(false);
  if (!p || !exs || !daily) return <Skeleton hero rows={3} />;
  const lang = settings.lang;
  const doneDay = doneTodaySession ? p.days.find((d) => d.id === doneTodaySession.dayId) : undefined;
  const day = p.days[p.next];
  if (!day) return null;
  const activeAge = active ? resumeAge(active.updatedAt, Date.now()) : null;
  const activeDay = active ? p.days.find((d) => d.id === active.dayId) : undefined;
  const activeRoutine = active ? routineForDayId(active.dayId) : undefined;
  const partialDay = partialRow ? p.days.find((d) => d.id === partialRow.dayId) : undefined;
  const partialRoutine = partialRow ? routineForDayId(partialRow.dayId) : undefined;
  const main = day.items.filter((i) => !WARMUPS.has(i.exerciseId));
  const first = exs.get(main[0]?.exerciseId);
  const newCount = new Set(main.filter((i) => !doneIds?.has(i.exerciseId)).map((i) => i.exerciseId)).size;
  const minutes = Math.round(day.items.reduce((a, it) => a + (it.seconds ? it.sets * it.seconds + (it.sets - 1) * day.rest : it.sets * (40 + day.rest)), 0) / 60);
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  const foodOn = foodPlanActive(settings.food.mode);
  const meals = settings.food.meals;
  const meal = meals.find((m) => Number(m.time.slice(0, 2)) + Number(m.time.slice(3)) / 60 > hour) ?? meals[0];
  const dateLabel = now.toLocaleDateString(lang === 'my' ? 'my-MM' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const goal = settings.food.targets.waterGlasses;
  const addWater = () => save('daily', { ...daily, water: Math.min(goal + 8, daily.water + 1) });
  const doneToday = !active && doneDay && todayLogs;
  const headerDay = doneToday ? doneDay! : day;
  const stats = doneToday ? sessionSummary(doneTodaySession!, todayLogs!) : undefined;
  const kcalBurned = stats ? workoutKcal(lastWeightKg ?? null, stats.minutes / 60, isCircuitDay(doneDay!.items) ? 'circuit' : 'straight') : null;

  return (
    <div className="page">
      <header className="topbar" style={{ paddingLeft: 20 }}>
        <span className="small muted">{dateLabel} · {t('week')} {p.week} {t('of')} {p.program?.weeks ?? 10}</span>
        <Link to="/settings" className="icon-btn" aria-label={t('settings')} style={{ border: '1px solid var(--line)' }}><Icon name="user" size={20} /></Link>
      </header>

      <h1 className="h1 pad" style={{ marginBottom: 14 }}>
        {t('day')} {headerDay.dayNo}<br /><span style={{ color: 'var(--ink2)', fontWeight: 600 }}>{headerDay.name[lang]}</span>
      </h1>

      {active && activeAge !== 'expired' ? (
        <ActiveBanner row={active} dayNo={activeDay?.dayNo} routine={activeRoutine} lang={lang} t={t} />
      ) : partialRow ? (
        <StoppedEarlyPanel row={partialRow} dayNo={partialDay?.dayNo} routine={partialRoutine} lang={lang} t={t} />
      ) : doneToday && stats ? (
        <DonePanel stats={stats} kcalBurned={kcalBurned} nextDay={day} lang={lang} t={t} onSeeSummary={() => setShowSummary(true)} />
      ) : (
        <>
          {first && thumbOf(first) && (
            <div className="media" style={{ height: 190 }}>
              <img src={thumbOf(first)!} alt="" style={{ width: 190, height: 190 }} />
              <span style={{ position: 'absolute', left: 20, bottom: 12, fontSize: 13, fontWeight: 600, background: '#fff', borderRadius: 6, padding: '4px 8px' }}>
                {t('firstUp')} · {exName(first, lang)}
              </span>
            </div>
          )}

          <div className="pad" style={{ paddingTop: 14, display: 'grid', gap: 12 }}>
            <span style={{ fontSize: 15 }}>
              {day.items.length} {t('exercises')} · {t('aboutMin', { n: minutes })}
              {newCount > 0 && <> · <b className="accent">{t('newToYou', { n: newCount })}</b></>}
            </span>
            <Link to={`/workout/${day.id}`} className="btn" style={{ justifyContent: 'space-between' }}>{t('startWorkout')} <Icon name="arrow" size={20} /></Link>
          </div>
        </>
      )}

      {hasCheckin === false && (
        <div className="pad" style={{ paddingTop: 10 }}>
          <Link to="/progress" className="link" style={{ fontSize: 14, fontWeight: 600 }}>{t('addStartingMeasurements')} →</Link>
        </div>
      )}

      <section className="section">
        <div className="between"><h2 className="h2">{t('upNext')}</h2><Link to={`/workout/${day.id}/preview`} className="small" style={{ fontWeight: 600 }}>{t('seeAll', { n: day.items.length })}</Link></div>
        <ul className="list">
          {main.slice(1, 4).map((it) => {
            const ex = exs.get(it.exerciseId);
            return (
              <li key={it.id}>
                <Link to={`/guide/${it.exerciseId}`} className="li">
                  <Thumb ex={ex} />
                  <span className="grow"><span className="name">{exName(ex, lang, it.exerciseId)}{!doneIds?.has(it.exerciseId) && <span className="tag-new">{t('new')}</span>}</span></span>
                  <span className="rx">{fmtItem(it)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="section">
        <h2 className="h2">{t('routines')}</h2>
        <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
          {ROUTINES.map((r) => (
            <Link key={r.id} to={`/routine/${r.id}/preview`}
              style={{ flex: '0 0 auto', width: 160, border: '1px solid var(--line)', borderRadius: 10, padding: 12, display: 'grid', gap: 6, textDecoration: 'none', color: 'inherit' }}>
              <span className="tiny muted" style={{ textTransform: 'uppercase', fontWeight: 700, letterSpacing: '.03em' }}>{r.kind === 'home' ? t('routineTagHome') : t('routineTagYoga')}</span>
              <b style={{ fontSize: 15, lineHeight: 1.3 }}>{r.name[lang]}</b>
              <span className="small muted">{t('aboutMin', { n: r.minutes })}</span>
            </Link>
          ))}
        </div>
      </section>

      {foodOn && (
        <div className="pad" style={{ paddingTop: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', border: '1px solid var(--line)', borderRadius: 10 }}>
            <div className="row" style={{ justifyContent: 'space-between', padding: '10px 12px', borderRight: '1px solid var(--line)' }}>
              <div><div className="tiny muted">{t('water')}</div><b style={{ fontSize: 15 }}>{t('glassesOf', { n: daily.water, t: goal })}</b></div>
              <button className="icon-btn" onClick={addWater} aria-label={t('addGlass')} style={{ background: 'var(--soft)', width: 40, height: 40 }}><Icon name="plus" size={20} /></button>
            </div>
            <Link to="/food" style={{ padding: '10px 12px', textDecoration: 'none' }}>
              <div className="tiny muted">{t(meal.key as Key)} · {meal.time}</div>
              <b style={{ fontSize: 15 }}>{meal.kcal} {t('kcal')}{meal.protein ? ` · ${meal.protein} g` : ''}</b>
            </Link>
          </div>
        </div>
      )}

      {showSummary && doneDay && todayLogs && (
        <SummarySheet day={doneDay} logs={todayLogs} exs={exs} lang={lang} t={t} onClose={() => setShowSummary(false)} />
      )}
    </div>
  );
}

function DonePanel({ stats, kcalBurned, nextDay, lang, t, onSeeSummary }: {
  stats: { exercisesDone: number; sets: number; minutes: number; volumeKg: number };
  kcalBurned: number | null;
  nextDay: { id: string; dayNo: number; name: { en: string; my: string } }; lang: Lang; t: TFn; onSeeSummary: () => void;
}) {
  return (
    <div className="pad" style={{ paddingTop: 14, display: 'grid', gap: 10 }}>
      <div style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 16, display: 'grid', gap: 8 }}>
        <div className="row" style={{ gap: 8 }}>
          <span style={{ color: 'var(--good)', display: 'flex' }}><Icon name="check" size={20} /></span>
          <b style={{ fontSize: 16 }}>{t('doneToday')}</b>
        </div>
        <span className="small muted">
          {t('aboutMin', { n: stats.minutes })} · {stats.sets} {t('sets')}
          {stats.volumeKg > 0 && <> · {t('volumeLifted', { n: stats.volumeKg })}</>}
        </span>
        {kcalBurned != null && <span className="small muted">{t('kcalBurned', { n: kcalBurned })}</span>}
        <span className="small muted">{t('next')}: {t('day')} {nextDay.dayNo} · {nextDay.name[lang]}</span>
      </div>
      <button className="btn" onClick={onSeeSummary}>{t('seeSummary')}</button>
      <Link to={`/workout/${nextDay.id}/preview`} className="link" style={{ textAlign: 'center', fontSize: 14, fontWeight: 600 }}>{t('doAnotherWorkout')}</Link>
    </div>
  );
}

function SummarySheet({ day, logs, exs, lang, t, onClose }: {
  day: { dayNo: number; name: { en: string; my: string } }; logs: SetLog[]; exs: Map<string, Exercise>; lang: Lang; t: TFn; onClose: () => void;
}) {
  const real = logs.filter((l) => l.setNo > 0 && !l.skipped && l.pain == null).sort((a, b) => a.at - b.at || a.setNo - b.setNo);
  const groups = groupLogsByExercise(real);
  return (
    <Sheet onClose={onClose} label={t('seeSummary')}>
      <span className="small muted">{t('day')} {day.dayNo} · {day.name[lang]}</span>
      <h2 className="h2" style={{ margin: '4px 0 14px' }}>{t('workoutDone')}</h2>
      {groups.map(({ exerciseId, logs: exLogs }) => (
        <div key={exerciseId} className="li" style={{ borderBottom: '1px solid var(--line2)' }}>
          <Thumb ex={exs.get(exerciseId)} />
          <span className="grow name">{exName(exs.get(exerciseId), lang, exerciseId)}</span>
          <span className="small num">{fmtSessionSets(exLogs.map((l) => ({ reps: l.reps, weightKg: l.weightKg, rating: l.rating })))}</span>
        </div>
      ))}
      <button className="btn" style={{ marginTop: 16 }} onClick={onClose}>{t('backToToday')}</button>
    </Sheet>
  );
}

/** A workout left early (not via the review "Finish") — kept resumable as-is; "Finish the rest"
 * just reopens the same day, which picks the exact paused state back up (ROADMAP M2.12 #1). A
 * routine (ROADMAP M2.15 #6) shows its own name instead of "Day N" and resumes at its own route. */
function StoppedEarlyPanel({ row, dayNo, routine, lang, t }: { row: ActiveWorkout; dayNo: number | undefined; routine: Routine | undefined; lang: Lang; t: TFn }) {
  const { done, total } = taskCounts(row);
  const label = routine ? routine.name[lang] : `${t('day')} ${dayNo ?? ''}`;
  const href = routine ? `/routine/${routine.id}` : `/workout/${row.dayId}`;
  return (
    <div className="pad" style={{ paddingTop: 14, display: 'grid', gap: 10 }}>
      <div style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 16 }}>
        <b style={{ fontSize: 16 }}>{t('stoppedEarly')} · {label} · {t('nOfMSets', { a: done, b: total })}</b>
      </div>
      <Link to={href} className="btn">{t('finishTheRest')}</Link>
    </div>
  );
}

function ActiveBanner({ row, dayNo, routine, lang, t }: { row: ActiveWorkout; dayNo: number | undefined; routine: Routine | undefined; lang: Lang; t: TFn }) {
  const age = resumeAge(row.updatedAt, Date.now());
  const { done, total } = taskCounts(row);
  const close = (outcome: 'partial' | 'abandoned') => void closeActiveWorkout(row, outcome);
  const label = routine ? routine.name[lang] : `${t('day')} ${dayNo ?? ''}`;
  const href = routine ? `/routine/${routine.id}` : `/workout/${row.dayId}`;

  return (
    <div className="pad" style={{ paddingTop: 14, display: 'grid', gap: 10 }}>
      <div style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 16 }}>
        <b style={{ fontSize: 16 }}>
          {age === 'fresh'
            ? <>{t('workoutInProgress')} · {label} · {t('doneOfTotal', { a: done, b: total })}</>
            : t('didntFinishYesterday')}
        </b>
      </div>
      {age === 'fresh' ? (
        <>
          <Link to={href} className="btn">{t('resumeWorkout')}</Link>
          <button className="btn outline" onClick={() => close(closeOutcome(row))}>{t('endIt')}</button>
        </>
      ) : (
        <>
          <button className="btn" onClick={() => close(closeOutcome(row))}>{t('saveWhatIDid')}</button>
          <button className="btn outline" onClick={() => close('abandoned')}>{t('discard')}</button>
        </>
      )}
    </div>
  );
}
