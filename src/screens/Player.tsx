import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../lib/app';
import { useExercises, useProgram } from '../lib/hooks';
import { exName, swapCandidates } from '../lib/exercises';
import { firstWeightedSet, fmtTime, groupLogsByExercise, hasWeightedLog, historyFor, isCircuitDay, manualWeightStep, ratingButtonsReady, resolvedWeightKg, suggestWeight, targetFor, type Suggestion } from '../lib/coach';
import { bestSet, sessionsFor } from '../lib/history';
import { BADGE_ICON, BADGE_IDS, BADGE_LABEL, earnedBadges } from '../lib/badges';
import { workoutKcal } from '../lib/body';
import { unlockAudio, vibrateSet } from '../lib/device';
import { alive, db, markGuideSeen, seenGuideIds } from '../lib/db';
import { HOLD_TRANSITION_S, TRANSITION_REST_S, WARMUP_IDS } from '../lib/workout/constants';
import { ROUTINES } from '../data/routines';
import { routineToDay } from '../lib/routines';
import type { Routine } from '../data/routines';
import { blockKindOf, blockPosition, busyCandidates, reviewRows, shouldAutoOpenGuide, workoutProgress } from '../lib/workout/selectors';
import { anyLogged } from '../lib/workout/resume';
import type { History } from '../lib/workout/useWorkout';
import { useWorkout } from '../lib/workout/useWorkout';
import type { Exercise, Item, Lang, Rating, Session, SetLog } from '../lib/types';
import type { TaskRef, WorkoutState } from '../lib/workout/types';
import { Confirm, CountUp, Demo, Icon, Sheet, Skeleton, Thumb, dismissToast, toast, toastAction, toastClearance } from '../components/ui';

export default function Player() {
  const { dayId, routineId } = useParams();
  const nav = useNavigate();
  const { t, settings } = useApp();
  const lang = settings.lang;
  const p = useProgram();
  const exs = useExercises();
  const routine = routineId ? ROUTINES.find((r) => r.id === routineId) : undefined;
  const day = routineId ? (routine && routineToDay(routine)) : p?.days.find((d) => d.id === dayId);

  const workout = useWorkout(day, settings.sound);
  const [reps, setReps] = useState(0);
  const [weight, setWeight] = useState<number | ''>('');
  const [panel, setPanel] = useState<null | 'how' | 'form' | 'easier' | 'swap' | 'pain' | 'busy' | 'busyPick' | 'menu' | 'thisWorkout' | 'editLog' | 'firstGuide'>(null);
  const [leaving, setLeaving] = useState(false);
  const [editingLog, setEditingLog] = useState<SetLog | null>(null);
  const [editReps, setEditReps] = useState(0);
  const [editWeight, setEditWeight] = useState<number | ''>('');
  const [editRating, setEditRating] = useState<Rating | null>(null);
  const openEditLog = (log: SetLog) => {
    setEditingLog(log);
    setEditReps(log.reps ?? 0);
    setEditWeight(log.weightKg ?? '');
    setEditRating(log.rating);
    setPanel('editLog');
  };

  // Player is the one screen that wants its toast at the *bottom*, clear of its own action bar and
  // (on the rest screen) the next-up card (M1.8 #3, M2.14 #3) — every other screen uses the
  // default top position instead, since their bottom space belongs to other controls.
  useEffect(() => {
    toastClearance(210);
    return () => toastClearance(null);
  }, []);

  // Undo toast, only on the rest screen — covers manual logging, manual timed-done, and the
  // clock's automatic timer completion, since all three set lastLogId the same way (WORKOUT_ENGINE
  // §5). Not for warm-up/cool-down (M1.8 #3) — those aren't "sets" to the user. Not shown at all
  // if the log skipped straight to review/done with no rest screen to show it on (M1.9 #2).
  useEffect(() => {
    if (!workout.state?.lastLogId || !workout.state.lastLog || workout.state.phase !== 'rest') return;
    const kind = blockKindOf(workout.state, workout.state.lastLog.blockId);
    if (kind === 'warmup' || kind === 'cooldown') return;
    toastAction(t('setSaved', { n: workout.state.lastLog.task.round + 1 }), { label: t('undo'), onClick: () => void workout.undo() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workout.state?.lastLogId, workout.state?.phase]);

  // Dropped for good (not just hidden) once the next task starts — including a finish straight to
  // review/done — since the toast's "undo" would no longer have anything current to act on (M1.9 #2).
  useEffect(() => {
    if (workout.state?.phase !== 'rest') dismissToast();
  }, [workout.state?.phase]);

  // Dropped for good if a sheet opens while resting (only the top-bar menu is reachable there) —
  // never queued to reappear once that sheet closes, unlike the general M1.8 #3 mechanism, since
  // by then it may no longer refer to "the set just saved" (M1.9 #2).
  useEffect(() => {
    if (workout.state?.phase === 'rest' && panel !== null) dismissToast();
  }, [panel]);

  // A hold pose starts its timer by itself — no "Start timer" tap, unlike every other timed
  // exercise (ROADMAP M2.15 #3). Only while truly idle (never for a paused one — `timerLeftMs`
  // means the user paused it on purpose).
  useEffect(() => {
    const s = workout.state;
    if (!s || s.phase !== 'task' || !s.current) return;
    if (s.timerEndsAt != null || s.timerLeftMs != null) return;
    if (blockKindOf(s, s.current.blockId) !== 'hold') return;
    workout.timerStart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workout.state?.phase, workout.state?.current?.blockId, workout.state?.current?.task.round]);

  const guideIds = useLiveQuery(async () => new Set(await seenGuideIds()), []);
  // Auto-open the exercise guide before a never-logged exercise's first set (M1.9 #1) — not
  // warm-up/cool-down, never again once shown. Marked seen the moment it opens (not on dismiss)
  // so a resume or GO_BACK back to the same task can't reopen it.
  useEffect(() => {
    const s = workout.state;
    if (!s || s.phase !== 'task' || !s.current || guideIds === undefined || panel !== null) return;
    const it = s.items[s.current.task.itemId];
    const exerciseId = s.swaps[it.id] ?? it.exerciseId;
    const block = s.blocks.find((b) => b.id === s.current!.blockId);
    if (!block || !shouldAutoOpenGuide(block.kind, s.current.task.round, guideIds.has(exerciseId))) return;
    setPanel('firstGuide');
    void markGuideSeen(exerciseId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workout.state?.current?.blockId, workout.state?.current?.task.itemId, workout.state?.current?.task.round, workout.state?.phase, guideIds]);

  const state = workout.state;
  const current = state?.current;
  const item = current ? state!.items[current.task.itemId] : undefined;
  const ex: Exercise | undefined = item ? exs?.get(state!.swaps[item.id] ?? item.exerciseId) : undefined;
  const block = current ? state!.blocks.find((b) => b.id === current.blockId) : undefined;
  const suggestion: Suggestion | null = useMemo(() => {
    if (!item || !ex || item.seconds || !workout.history) return null;
    return suggestWeight(item, ex.group, historyFor(ex.id, workout.history.logs, workout.history.sessions), ex.equipment);
  }, [item, ex, workout.history]);
  // "Last time: 16 × 6 kg" in the log sheet — the heaviest set from the most recent past session
  // for this exercise, independent of the up/down/same suggestion text (ROADMAP M2.5).
  const lastTimeSet = useMemo(() => {
    if (!ex || !workout.history) return null;
    const [last] = sessionsFor(ex.id, workout.history.logs, workout.history.sessions, 1);
    return last ? bestSet(last.sets) : null;
  }, [ex, workout.history]);

  // Prepare each set: target reps, and the weight just used for this exercise (or the suggestion).
  useEffect(() => {
    if (!item || !current) return;
    setReps(targetFor(item, current.task.round) ?? 0);
    const sameEx = workout.logs.filter((l) => l.exerciseId === ex?.id && l.weightKg != null).at(-1);
    setWeight(sameEx?.weightKg ?? suggestion?.weightKg ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, current?.task.round]);

  // "The number pulses once" when rest ends and the next task appears (UI_DESIGN §6).
  const prevPhase = useRef(state?.phase);
  const [justRested, setJustRested] = useState(false);
  useEffect(() => {
    const was = prevPhase.current;
    prevPhase.current = state?.phase;
    if (was !== 'rest' || state?.phase !== 'task') return;
    setJustRested(true);
    const h = setTimeout(() => setJustRested(false), 400);
    return () => clearTimeout(h);
  }, [state?.phase]);

  if (!day || !exs) return <Skeleton container="shell" hero rows={2} />;

  if (workout.conflict) {
    const conflictDayId = workout.conflict.dayId;
    const otherDay = p?.days.find((d) => d.id === conflictDayId);
    const otherRoutine = !otherDay ? ROUTINES.find((r) => `routine-${r.id}` === conflictDayId) : undefined;
    return (
      <div className="shell">
        <Confirm
          text={otherRoutine ? t('otherRoutineQ', { n: otherRoutine.name[lang] }) : t('otherWorkoutQ', { n: otherDay?.dayNo ?? '' })}
          yes={t('resumeOther')} no={t('endItAndStart')}
          onYes={() => nav(otherRoutine ? `/routine/${otherRoutine.id}` : `/workout/${conflictDayId}`)}
          onNo={() => void workout.endOtherAndStart()}
        />
      </div>
    );
  }
  if (!state) return <Skeleton container="shell" hero rows={2} />;

  const leave = async () => { await workout.leave(); nav('/'); };

  if (state.phase === 'done') {
    return <Summary day={day} routine={routine} logs={workout.logs} history={workout.history} exs={exs} session={workout.session} items={day.items} swaps={state.swaps} />;
  }
  if (state.phase === 'review') {
    return (
      <Review state={state} exs={exs} lang={lang}
        onRetry={(blockId, rounds) => workout.retry(blockId, rounds)}
        onDoTheRest={(rows) => workout.doTheRest(rows)}
        onFinish={() => workout.finishConfirm()} />
    );
  }
  if (!current || !item || !ex || !block) return null;

  const hasMy = lang === 'my' && !!ex.stepsMy?.length;
  const guideSteps = hasMy ? ex.stepsMy! : ex.steps;
  const guideTips = hasMy && ex.tipsMy?.length ? ex.tipsMy : ex.tips;
  const breathingText = lang === 'my' && ex.breathingMy ? ex.breathingMy : t('breathingText');

  const pos = blockPosition(state);
  const progress = workoutProgress(state);
  const topLabel = state.phase === 'rest'
    ? (state.restKind === 'transition' ? t('nextStation') : state.restKind === 'switchSides' ? t('switchSides') : state.restKind === 'hold' ? t('upNext') : t('rest'))
    : !pos ? ''
    : pos.kind === 'circuit' ? t('circuitRound', { c: pos.circuitNo, n: pos.round + 1, m: pos.rounds })
    : pos.kind === 'warmup' ? t('warmup')
    : pos.kind === 'cooldown' ? t('cooldown')
    : pos.kind === 'hold' ? t('poseNofM', { n: pos.n, m: pos.m })
    : t('exerciseNofM', { n: pos.n, m: pos.m });
  const top = (
    <>
      <div className="progressline"><i style={{ width: `${progress}%` }} /></div>
      <div className="topbar">
        <button className="icon-btn" onClick={() => setPanel('menu')} aria-label={t('menu')}><Icon name="close" /></button>
        <span className="small" style={{ fontWeight: 600 }}>{topLabel}</span>
        {state.phase === 'rest'
          ? <button className="link" style={{ textDecoration: 'none', padding: '0 10px' }} onClick={() => workout.finishRequest()}>{t('end')}</button>
          : <button className="link accent" style={{ textDecoration: 'none', padding: '0 10px' }} onClick={() => setPanel('pain')}>{t('pain')}</button>}
      </div>
    </>
  );
  const leaveNote = anyLogged(state) ? t('leaveNote') : t('leaveNoteEmpty');
  const confirm = leaving && <Confirm text={`${t('leaveQ')} ${leaveNote}`} yes={t('leave')} no={t('keepGoing')} onYes={leave} onNo={() => setLeaving(false)} />;

  // Top-bar menu (UI_DESIGN §4 Player): This workout (log list with edit), End workout.
  const menuSheet = panel === 'menu' && (
    <Sheet onClose={() => setPanel(null)} label={t('menu')}>
      <button className="li" onClick={() => setPanel('thisWorkout')}><span className="grow name">{t('thisWorkout')}</span><Icon name="fwd" /></button>
      <button className="li" onClick={() => { setPanel(null); setLeaving(true); }}><span className="grow name">{t('endWorkout')}</span><Icon name="fwd" /></button>
    </Sheet>
  );
  const thisWorkoutLogs = groupLogsByExercise(workout.logs.filter((l) => l.setNo > 0));
  const thisWorkoutSheet = panel === 'thisWorkout' && (
    <Sheet onClose={() => setPanel(null)} label={t('thisWorkout')}>
      {state.history.length > 0 && (
        <button className="li" onClick={() => { workout.goBack(); setPanel(null); }}>
          <span className="grow name">{t('goBackPrev')}</span><Icon name="back" />
        </button>
      )}
      {thisWorkoutLogs.length === 0 ? (
        <p className="small muted" style={{ margin: '12px 0' }}>{t('noLogsThisWorkout')}</p>
      ) : thisWorkoutLogs.map((g) => {
        const gEx = exs.get(g.exerciseId);
        return (
          <div key={g.exerciseId} style={{ marginBottom: 8 }}>
            <b style={{ fontSize: 15 }}>{exName(gEx, lang)}</b>
            {g.logs.map((l, k) => (
              <button key={l.id} className="li" onClick={() => openEditLog(l)}>
                <span className="grow">{t('setNofM', { n: k + 1, m: g.logs.length })}</span>
                <span className="rx">{l.seconds != null ? fmtTime(l.seconds) : `${l.reps ?? '–'} ${t('reps')}`}{l.weightKg != null ? ` · ${l.weightKg} kg` : ''}</span>
              </button>
            ))}
          </div>
        );
      })}
    </Sheet>
  );
  const ratingText = (r: Rating | null) => (r === 'easy' ? t('easy') : r === 'hard' ? t('hard') : r === 'right' ? t('aboutRight') : '–');
  const editLogSheet = panel === 'editLog' && editingLog && (
    <Sheet onClose={() => setPanel(null)} label={t('edit')}>
      <div className="between" style={{ marginBottom: 12 }}><b style={{ fontSize: 19 }}>{exName(exs.get(editingLog.exerciseId), lang)}</b></div>
      {editingLog.seconds == null && (
        <div className="between" style={{ alignItems: 'center', borderBottom: '1px solid var(--line)', paddingBottom: 12 }}>
          <span>{t('repsDone')}</span>
          <Stepper value={editReps} onChange={setEditReps} step={1} label={t('reps')} />
        </div>
      )}
      <div className="between" style={{ alignItems: 'center', padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
        <span>{t('weight')} (kg)</span>
        <Stepper value={editWeight === '' ? 0 : editWeight} onChange={setEditWeight} step={manualWeightStep(exs.get(editingLog.exerciseId)?.equipment ?? '')} label="kg" />
      </div>
      <div className="between" style={{ alignItems: 'center', padding: '12px 0 16px' }}>
        <span>{t('howManyMore')}</span>
        <div className="seg">
          {(['easy', 'right', 'hard'] as const).map((r) => (
            <button key={r} aria-pressed={editRating === r} onClick={() => setEditRating(r)}>{ratingText(r)}</button>
          ))}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <button className="btn outline" onClick={() => { void workout.deleteLog(editingLog); setPanel(null); }}>{t('remove')}</button>
        <button className="btn" onClick={() => {
          const editEquip = exs.get(editingLog.exerciseId)?.equipment ?? '';
          void workout.editLog(editingLog, { reps: editingLog.seconds == null ? editReps : editingLog.reps, weightKg: resolvedWeightKg(editWeight, !['none', 'mat', 'box'].includes(editEquip)), rating: editRating });
          setPanel(null);
        }}>{t('save')}</button>
      </div>
    </Sheet>
  );
  const overlays = <>{menuSheet}{thisWorkoutSheet}{editLogSheet}{confirm}</>;

  if (state.phase === 'rest') {
    const transition = state.restKind === 'transition';
    const isHoldRest = state.restKind === 'hold' || state.restKind === 'switchSides';
    const totalMs = (transition ? TRANSITION_REST_S : isHoldRest ? HOLD_TRANSITION_S : day.rest) * 1000;
    const nextLabel = block.kind === 'hold'
      ? (block.rounds > 1 ? t(current.task.round === 0 ? 'left' : 'right') : null)
      : t('setNofM', { n: current.task.round + 1, m: block.rounds });
    return (
      <div className="shell">
        {top}
        <div className="pad" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <span role="timer" className="num" style={{ fontSize: transition || isHoldRest ? 96 : 150, lineHeight: 0.95, letterSpacing: '-0.02em' }}>{fmtTime(Math.ceil(workout.left / 1000))}</span>
          <div style={{ height: 6, background: 'var(--soft)', borderRadius: 3, marginTop: 10, overflow: 'hidden' }}>
            <div style={{ height: 6, background: 'var(--accent)', width: `${Math.min(100, (workout.left / totalMs) * 100)}%` }} />
          </div>
          {!isHoldRest && (
            <div className="row" style={{ marginTop: 20 }}>
              <button className="btn quiet" onClick={() => workout.restAdd(15000)}>+15 s</button>
            </div>
          )}
        </div>
        <div className="pad" style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
          <div className="row">
            <Thumb ex={ex} size={84} />
            <div>
              <div className="small muted">{t('next')}{nextLabel ? ` · ${nextLabel}` : ''}</div>
              <b style={{ fontSize: 18 }}>{exName(ex, lang, item.exerciseId)}</b>
              <div className="small">{item.seconds ? fmtTime(item.seconds) : `${targetFor(item, current.task.round)} ${t('reps')}`}{weight !== '' ? ` · ${weight} kg` : ''}</div>
            </div>
          </div>
        </div>
        <div className="pad" style={{ padding: '16px 20px max(24px, env(safe-area-inset-bottom))' }}>
          <button className="btn" onClick={() => workout.restSkip()}>{t('skipRest')}</button>
        </div>
        {overlays}
      </div>
    );
  }

  const timed = Boolean(item.seconds);
  const running = state.timerEndsAt != null;
  // suggestWeight's 'first' kind only looks at *completed* past sessions, so it still reads
  // "first" for round 2+ of an exercise within the still-active session it was just weighed in —
  // hasWeightedLog checks this session's own logs too, which is what actually decides the hint
  // and the first-weighted-set gating below (ROADMAP M1.10 #3).
  const everWeighed = hasWeightedLog(ex.id, [...workout.history.logs, ...workout.logs]);
  const sugText = suggestion && !timed ? (
    suggestion.kind === 'first' ? (everWeighed ? null : t('suggestedFirst'))
      : suggestion.kind === 'up' ? t('suggestedUp', { w: suggestion.weightKg ?? '' })
      : suggestion.kind === 'down' ? t('suggestedDown', { w: suggestion.weightKg ?? '' })
      : suggestion.weightKg != null ? t('suggestedSame', { w: suggestion.weightKg }) : null
  ) : null;
  const usesWeight = !timed && !['none', 'mat', 'box'].includes(ex.equipment);
  const firstWeighted = firstWeightedSet(usesWeight, suggestion?.kind) && !everWeighed;
  const rateReady = ratingButtonsReady(firstWeighted, weight);
  const easierEx = ex.easier ? exs.get(ex.easier) : undefined;
  const alternatives = swapCandidates(ex, [...exs.values()]);
  const swapTo = (target: Exercise, reason: string) => { workout.swap(target.id); setPanel(null); toast(reason); };

  // Equipment-free or different-equipment blocks are listed first (WORKOUT_ENGINE §4).
  const equipScore = (e?: Exercise) => (!e ? 3 : ['none', 'mat', 'box'].includes(e.equipment) ? 0 : e.equipment === ex.equipment ? 2 : 1);
  const candidates = busyCandidates(state, block.id)
    .map((c) => {
      const candItem = state.items[c.itemId];
      const candEx = exs.get(state.swaps[c.itemId] ?? candItem.exerciseId);
      return { ...c, ex: candEx };
    })
    .filter((c) => c.ex)
    .sort((a, b) => equipScore(a.ex) - equipScore(b.ex));

  return (
    <div className={workout.highlight ? 'shell highlight-pulse' : 'shell'}>
      {top}
      <Demo ex={ex} height={300} />
      <div className="pad" style={{ paddingTop: 16 }}>
        <div className="between" style={{ alignItems: 'flex-end' }}>
          <h1 className="h1" style={{ fontSize: 30 }}>{exName(ex, lang)}</h1>
          {block.rounds > 1 && (
            <span className="small muted" style={{ whiteSpace: 'nowrap', paddingBottom: 3 }}>
              {block.kind === 'hold' ? t(current.task.round === 0 ? 'left' : 'right') : t('setNofM', { n: current.task.round + 1, m: block.rounds })}
            </span>
          )}
        </div>
        {state.swaps[item.id] && <span className="tiny accent" style={{ fontWeight: 700 }}>{t('swapped')}</span>}
        {block.rounds > 1 && (
          <div className="row" style={{ gap: 4, marginTop: 10 }} aria-hidden="true">
            {Array.from({ length: block.rounds }, (_, k) => <span key={k} style={{ flex: 1, height: 4, borderRadius: 2, transition: 'background-color .2s ease', background: k < current.task.round ? 'var(--ink)' : k === current.task.round ? 'var(--accent)' : 'var(--line)' }} />)}
          </div>
        )}
      </div>

      {timed ? (
        <div className="pad" style={{ paddingTop: 12 }}>
          <span role="timer" className={justRested ? 'num num-pulse' : 'num'} style={{ fontSize: 96, lineHeight: 1 }}>{fmtTime(Math.ceil(workout.left / 1000))}</span>
        </div>
      ) : (
        <div className="stats pad" style={{ margin: '14px 20px 0', padding: 0 }}>
          <div><b className={justRested ? 'num-pulse' : undefined} style={{ fontSize: 60 }}>{targetFor(item, current.task.round)}</b><span style={{ fontSize: 15 }}>{t('reps')}</span></div>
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
            <button className="btn" onClick={() => { unlockAudio(); running ? workout.timerPause() : workout.timerStart(); }}>
              {running ? t('pause') : workout.left < item.seconds! * 1000 ? t('resume') : t('startTimer')}
            </button>
            {!running && (
              <button className="btn quiet" onClick={() => { vibrateSet(); void workout.log({ reps: null, seconds: Math.round((item.seconds! * 1000 - workout.left) / 1000), weightKg: null, rating: null }); }}>{t('done')}</button>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10 }}>
            <button className="btn" onClick={() => { unlockAudio(); workout.openLog(); }}>{t('logSet', { n: current.task.round + 1 })}</button>
            <button className="btn quiet" onClick={() => setPanel('busy')}>{t('busy')}</button>
          </div>
        )}
      </div>

      {state.phase === 'logging' && (
        <Sheet onClose={() => workout.closeLog()} label={t('logSet', { n: current.task.round + 1 })}>
          <div className="between" style={{ marginBottom: 12 }}><b style={{ fontSize: 19 }}>{t('setNofM', { n: current.task.round + 1, m: block.rounds })} · {exName(ex, lang)}</b></div>
          {lastTimeSet?.weightKg != null && (
            <p className="small muted" style={{ margin: '0 0 10px' }}>{t('lastTime', { reps: lastTimeSet.reps ?? '–', w: lastTimeSet.weightKg })}</p>
          )}
          <div className="between" style={{ alignItems: 'center', borderBottom: '1px solid var(--line)', paddingBottom: 12 }}>
            <span>{t('repsDone')}</span>
            <Stepper value={reps} onChange={setReps} step={1} label={t('reps')} />
          </div>
          {usesWeight && (
            <div className="between" style={{ alignItems: 'center', padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
              <span>{t('weight')} (kg){firstWeighted && <span className="tiny muted" style={{ display: 'block', fontWeight: 400 }}>{t('startLight')}</span>}</span>
              <Stepper value={weight === '' ? 0 : weight} onChange={setWeight} step={manualWeightStep(ex.equipment)} label="kg" />
            </div>
          )}
          <p style={{ fontWeight: 700, margin: '16px 0 10px' }}>{t('howManyMore')}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 }}>
            {([['easy', '4+', t('easy')], ['right', '2–3', t('aboutRight')], ['hard', '0–1', t('hard')]] as const).map(([r, n, l]) => (
              <button key={r} disabled={!rateReady} onClick={() => { vibrateSet(); void workout.log({ reps, seconds: null, weightKg: resolvedWeightKg(weight, usesWeight), rating: r as Rating }); }}
                style={{ minHeight: 64, borderRadius: 10, border: r === 'right' ? '2px solid var(--ink)' : '1px solid var(--line)', background: '#fff', opacity: rateReady ? 1 : 0.4 }}>
                <b className="num" style={{ fontSize: 22, display: 'block' }}>{n}</b><span className="tiny muted">{l}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}

      {panel === 'how' && (
        <Sheet onClose={() => setPanel(null)} label={t('howTo')}>
          <h2 className="h2" style={{ marginBottom: ex.imageNote ? 2 : 8 }}>{t('doIt')}</h2>
          {ex.imageNote && <p className="small muted" style={{ margin: '0 0 10px' }}>{ex.imageNote}</p>}
          <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>{guideSteps.map((x, k) => <li key={k}>{x}</li>)}</ol>
          <Link to={`/guide/${ex.id}`} className="btn outline" style={{ marginTop: 16 }}>{t('howTo')} →</Link>
        </Sheet>
      )}
      {panel === 'firstGuide' && (
        <Sheet onClose={() => setPanel(null)} label={exName(ex, lang)}>
          <h2 className="h2" style={{ marginBottom: ex.imageNote ? 2 : 8 }}>{exName(ex, lang)}</h2>
          {ex.imageNote && <p className="small muted" style={{ margin: '0 0 10px' }}>{ex.imageNote}</p>}
          <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>{guideSteps.map((x, k) => <li key={k}>{x}</li>)}</ol>
          <button className="btn" style={{ marginTop: 16 }} onClick={() => setPanel(null)}>{t('gotItStart')}</button>
        </Sheet>
      )}
      {panel === 'form' && (
        <Sheet onClose={() => setPanel(null)} label={t('formCheck')}>
          <h2 className="h2" style={{ marginBottom: 8 }}>{t('formCheck')}</h2>
          <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>{(guideTips.length ? guideTips : [breathingText]).map((x, k) => <li key={k}>{x}</li>)}</ul>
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
        <Sheet onClose={() => setPanel(null)} label={t('swapForAnother')}>
          <h2 className="h2" style={{ marginBottom: 8 }}>{t('swapForAnother')}</h2>
          {alternatives.length > 0 ? (
            alternatives.map((a) => (
              <button key={a.id} className="li" onClick={() => swapTo(a, exName(a, lang))}><Thumb ex={a} /><span className="grow name">{exName(a, lang)}</span></button>
            ))
          ) : (
            <>
              <p className="muted" style={{ margin: '0 0 12px' }}>{t('noSimilarExercise')}</p>
              <button className="li" onClick={() => { workout.busy(); setPanel(null); }}>
                <span className="grow name">{t('doItLater')}</span><Icon name="fwd" />
              </button>
            </>
          )}
        </Sheet>
      )}
      {panel === 'busy' && (
        <Sheet onClose={() => setPanel(null)} label={t('busyTitle', { ex: exName(ex, lang) })}>
          <h2 className="h2" style={{ marginBottom: 8 }}>{t('busyTitle', { ex: exName(ex, lang) })}</h2>
          {candidates.length > 0 ? (
            <>
              <button className="li" onClick={() => { workout.busy(); setPanel(null); }}>
                <span className="grow name">{t('doItLater')}</span><Icon name="fwd" />
              </button>
              <button className="li" onClick={() => setPanel('busyPick')}>
                <span className="grow name">{t('doSomethingElse')}</span><Icon name="fwd" />
              </button>
            </>
          ) : (
            <button className="li" onClick={() => { workout.skipExercise(); setPanel(null); }}>
              <span className="grow name">{t('skipForToday')}</span><Icon name="fwd" />
            </button>
          )}
          <button className="li" onClick={() => setPanel('swap')}>
            <span className="grow name">{t('useAnotherExercise')}</span><Icon name="fwd" />
          </button>
          <button className="li" onClick={() => setPanel(null)}>
            <span className="grow name">{t('cancel')}</span>
          </button>
        </Sheet>
      )}
      {panel === 'busyPick' && (
        <Sheet onClose={() => setPanel(null)} label={t('doSomethingElse')}>
          {candidates.map((c) => (
            <button key={c.blockId} className="li" onClick={() => { workout.pick(c.blockId); setPanel(null); }}>
              <Thumb ex={c.ex} />
              <span className="grow">
                <span className="name" style={{ display: 'block' }}>{exName(c.ex, lang)}</span>
                <span className="tiny muted">{t('setsLeft', { n: c.left })}{c.deferredCount >= 2 ? ` · ${t('stillBusy')}` : ''}</span>
              </span>
            </button>
          ))}
        </Sheet>
      )}
      {panel === 'pain' && (
        <Sheet onClose={() => setPanel(null)} label={t('painTitle')}>
          <h2 className="h2">{t('painTitle')}</h2>
          <p className="small muted">{t('painNote')}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 }}>
            {t('painPlaces').split(',').map((place) => (
              <button key={place} className="btn quiet" style={{ width: '100%' }} onClick={() => { void workout.pain(place); setPanel(null); }}>{place}</button>
            ))}
          </div>
        </Sheet>
      )}
      {overlays}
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

function Review({ state, exs, lang, onRetry, onDoTheRest, onFinish }: {
  state: WorkoutState; exs: Map<string, Exercise>; lang: Lang;
  onRetry: (blockId: string, rounds: TaskRef[]) => void;
  onDoTheRest: (rows: { blockId: string; rounds: TaskRef[] }[]) => void;
  onFinish: () => void;
}) {
  const { t } = useApp();
  const rows = reviewRows(state);
  const normalRows = rows.filter((r) => !r.pain);
  const painRows = rows.filter((r) => r.pain);
  const exFor = (itemId: string) => exs.get(state.swaps[itemId] ?? state.items[itemId].exerciseId);
  return (
    <div className="shell">
      <div className="progressline"><i style={{ width: `${workoutProgress(state)}%` }} /></div>
      <div className="pad" style={{ paddingTop: 36 }}>
        <h1 className="h1" style={{ fontSize: 36 }}>{t('almostDone')}</h1>
      </div>
      <section className="section">
        {normalRows.map((r) => (
          <div key={`${r.blockId}-${r.itemId}`} className="li">
            <Thumb ex={exFor(r.itemId)} />
            <span className="grow name">{exName(exFor(r.itemId), lang)}</span>
            <span className="small muted" style={{ marginRight: 4, whiteSpace: 'nowrap' }}>{t('setsLeft', { n: r.rounds.length })}</span>
            <button className="btn outline" style={{ width: 'auto', padding: '8px 16px' }} onClick={() => onRetry(r.blockId, r.rounds)}>{t('doNow')}</button>
          </div>
        ))}
      </section>
      {painRows.length > 0 && (
        <section className="section">
          {painRows.map((r) => (
            <div key={`${r.blockId}-${r.itemId}`} className="li">
              <Thumb ex={exFor(r.itemId)} />
              <span className="grow name">{exName(exFor(r.itemId), lang)}</span>
              <span className="small accent" style={{ whiteSpace: 'nowrap' }}>{t('stoppedPain')}</span>
            </div>
          ))}
        </section>
      )}
      <div style={{ marginTop: 'auto', padding: '16px 20px max(24px, env(safe-area-inset-bottom))', display: 'grid', gap: 10 }}>
        <button className="btn" onClick={onFinish}>{t('finishWorkout')}</button>
        <button className="btn outline" onClick={() => onDoTheRest(normalRows)}>{t('doTheRest')}</button>
      </div>
    </div>
  );
}

function Summary({ day, routine, logs, history, exs, session, items, swaps }: {
  day: { dayNo: number; name: { en: string; my: string }; id: string }; routine: Routine | undefined; logs: SetLog[]; history: History;
  exs: Map<string, Exercise>; session: Session | null; items: Item[]; swaps: Record<string, string>;
}) {
  const { t, settings } = useApp();
  const lang = settings.lang;
  const real = logs.filter((l) => l.setNo > 0 && !WARMUP_IDS.has(l.exerciseId));
  const mins = session ? Math.max(1, Math.round(((session.endedAt ?? Date.now()) - session.startedAt) / 60000)) : 0;
  const exercisesDone = new Set(real.map((l) => l.exerciseId)).size;
  const records = [...new Set(real.map((l) => l.exerciseId))].map((id) => {
    const today = real.filter((l) => l.exerciseId === id && l.weightKg != null);
    if (!today.length) return null;
    const best = today.reduce((a, b) => ((b.weightKg ?? 0) > (a.weightKg ?? 0) ? b : a));
    const before = history.logs.filter((l) => l.exerciseId === id && l.weightKg != null).map((l) => l.weightKg!);
    return !before.length || best.weightKg! > Math.max(...before) ? best : null;
  }).filter((x): x is SetLog => !!x).slice(0, 4);
  const ups = items.filter((it) => !it.seconds).map((it) => {
    const exerciseId = swaps[it.id] ?? it.exerciseId;
    const ex = exs.get(exerciseId);
    const mine = real.filter((l) => l.exerciseId === exerciseId);
    if (!ex || !mine.length) return null;
    const sug = suggestWeight(it, ex.group, [mine], ex.equipment);
    return sug.kind === 'up' ? { ex, w: sug.weightKg } : null;
  }).filter((x): x is { ex: Exercise; w: number | null } => !!x).slice(0, 2);

  // Newly-earned badges: earnedBadges with vs. without this session's own contribution
  // (ROADMAP M2.4) — isolates exactly what this workout unlocked, not the lifetime total.
  const allSessions = useLiveQuery(async () => alive(await db.sessions.toArray()), []) ?? [];
  const allLogs = useLiveQuery(async () => alive(await db.setLogs.toArray()), []) ?? [];
  const allCheckins = useLiveQuery(async () => alive(await db.checkins.toArray()), []) ?? [];
  const after = earnedBadges({ sessions: allSessions, logs: allLogs, checkins: allCheckins });
  const before = earnedBadges({
    sessions: allSessions.filter((s) => s.id !== session?.id),
    logs: allLogs.filter((l) => l.sessionId !== session?.id),
    checkins: allCheckins,
  });
  const newBadges = BADGE_IDS.filter((id) => after.includes(id) && !before.includes(id));

  const lastWeightKg = [...allCheckins].filter((c) => c.weightKg != null).sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.weightKg ?? null;
  const kcalBurned = workoutKcal(lastWeightKg, mins / 60, isCircuitDay(items) ? 'circuit' : 'straight');

  return (
    <div className="shell">
      <div className="progressline"><i style={{ width: '100%' }} /></div>
      <div className="pad" style={{ paddingTop: 36 }}>
        <span className="muted">{routine ? day.name[lang] : `${t('day')} ${day.dayNo} · ${day.name[lang]}`}</span>
        <h1 className="h1" style={{ fontSize: 44, marginTop: 6 }}>{t('workoutDone')}</h1>
      </div>
      <div className="stats" style={{ margin: '22px 20px 0' }}>
        <div><b>{exercisesDone}</b><span>{t('exercises')}</span></div>
        <div><b>{real.length}</b><span>{t('sets')}</span></div>
        <div><b>{mins}</b><span>{t('minutes')}</span></div>
      </div>
      {kcalBurned != null && <p className="pad small muted" style={{ margin: '10px 0 0' }}>{t('kcalBurned', { n: kcalBurned })}</p>}
      {newBadges.length > 0 && (
        <section className="section">
          <h2 className="h2">{t('newBadge')}</h2>
          {newBadges.map((id) => (
            <div key={id} className="row" style={{ gap: 12, padding: '6px 0' }}>
              <span style={{ width: 36, height: 36, borderRadius: 18, display: 'grid', placeItems: 'center', flex: 'none', background: 'var(--ink)', color: '#fff' }}>
                <Icon name={BADGE_ICON[id]} size={18} stroke={2} />
              </span>
              <span className="grow">{t(BADGE_LABEL[id])}</span>
            </div>
          ))}
        </section>
      )}
      {records.length > 0 && (
        <section className="section">
          <h2 className="h2">{t('firstRecords')}</h2>
          {records.map((r) => (
            <div key={r.id} className="li"><Thumb ex={exs.get(r.exerciseId)} size={44} /><span className="grow">{exName(exs.get(r.exerciseId), lang)}</span><b className="num" style={{ fontSize: 18 }}><CountUp to={r.weightKg ?? 0} /> kg × {r.reps}</b></div>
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
