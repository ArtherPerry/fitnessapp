import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { useApp } from '../lib/app';
import { alive, db, todayKey } from '../lib/db';
import { useExercises, useProgram } from '../lib/hooks';
import { exName } from '../lib/exercises';
import { measurementRows, toDisplayWeight } from '../lib/coach';
import { bestSet, sessionsFor, trend, type Trend } from '../lib/history';
import { BADGE_ICON, BADGE_IDS, BADGE_LABEL, earnedBadges, weeklyStreak } from '../lib/badges';
import type { Checkin } from '../lib/types';
import { CheckinSheet } from '../components/CheckinSheet';
import { Icon, Skeleton, Thumb } from '../components/ui';

const STRENGTH_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const TREND_ICON: Record<NonNullable<Trend>, string> = { up: 'up', same: 'flat', down: 'down' };
const TREND_COLOR: Record<NonNullable<Trend>, string> = { up: 'var(--good)', same: 'var(--ink3)', down: 'var(--ink2)' };

export default function Progress() {
  const { t, settings } = useApp();
  const unit = settings.unit;
  const p = useProgram();
  const exs = useExercises();
  const checkins = useLiveQuery(async () => alive(await db.checkins.toArray()).sort((a, b) => a.date.localeCompare(b.date)), []);
  // Exercises with a real (not skipped/pain) set in the last 30 days, each with its best weight
  // ever and a trend vs. 3 sessions ago — tap opens the Guide (ROADMAP M2.5).
  const strengthRows = useLiveQuery(async () => {
    const logs = alive(await db.setLogs.toArray());
    const sessions = alive(await db.sessions.toArray());
    const cutoff = Date.now() - STRENGTH_WINDOW_MS;
    const recentIds = [...new Set(logs.filter((l) => l.at >= cutoff && !l.skipped && l.pain == null).map((l) => l.exerciseId))];
    return recentIds
      .map((exerciseId) => {
        const exSessions = sessionsFor(exerciseId, logs, sessions, 10);
        return { exerciseId, best: bestSet(exSessions.flatMap((s) => s.sets)), trend: trend(exSessions) };
      })
      .filter((r): r is typeof r & { best: NonNullable<typeof r.best> } => r.best?.weightKg != null)
      .sort((a, b) => b.best.weightKg! - a.best.weightKg!);
  }, []);
  const badgeData = useLiveQuery(async () => {
    const sessions = alive(await db.sessions.toArray());
    const logs = alive(await db.setLogs.toArray());
    const allCheckins = alive(await db.checkins.toArray());
    return { streak: weeklyStreak(sessions), earned: new Set(earnedBadges({ sessions, logs, checkins: allCheckins })) };
  }, []);
  const [editing, setEditing] = useState<Checkin | 'new' | null>(null);
  if (!checkins || !p) return <Skeleton hero rows={3} />;
  const weights = checkins.filter((c) => c.weightKg != null);
  const first = weights[0], last = weights.at(-1);
  const disp = (kg: number | null) => (kg == null ? '–' : toDisplayWeight(kg, unit)!.toFixed(1));
  const diff = first && last && first !== last ? toDisplayWeight(last.weightKg!, unit)! - toDisplayWeight(first.weightKg!, unit)! : null;
  const firstM = checkins[0], lastM = checkins.at(-1);
  const rows = measurementRows(firstM, lastM);

  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const daysIn = new Date(y, m + 1, 0).getDate();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const doneDays = new Set(p.done.map((s) => todayKey(new Date(s.startedAt))));
  const monthName = now.toLocaleDateString(settings.lang === 'my' ? 'my-MM' : 'en-GB', { month: 'long' });

  return (
    <div className="page">
      <header className="pad between" style={{ paddingTop: 20, alignItems: 'flex-end' }}>
        <h1 className="h1">{t('progress')}</h1>
        {checkins.length > 0 && <button className="btn" style={{ width: 'auto', minHeight: 42, fontSize: 14 }} onClick={() => setEditing('new')}>{t('addMeasurements')}</button>}
      </header>

      {checkins.length === 0 && (
        <div className="pad" style={{ paddingTop: 8 }}>
          <div className="note-box">
            <b style={{ display: 'block', marginBottom: 4 }}>{t('addMeasurementsTitle')}</b>
            <p className="small muted" style={{ margin: '0 0 12px' }}>{t('addMeasurementsText')}</p>
            <button className="btn" onClick={() => setEditing('new')}>{t('addMeasurements')}</button>
          </div>
        </div>
      )}

      <section className="section">
        <div className="between"><h2 className="h2">{t('bodyWeight')}</h2><span className="small muted">{unit}</span></div>
        {last ? (
          <>
            <div className="row" style={{ alignItems: 'baseline', gap: 8, marginTop: 4 }}>
              <b className="num" style={{ fontSize: 44, lineHeight: 1 }}>{disp(last.weightKg)}</b>
              {diff != null && <span className="small" style={{ fontWeight: 600, color: diff <= 0 ? 'var(--good)' : 'var(--accent-ink)' }}>{diff > 0 ? '+' : ''}{diff.toFixed(1)} {t('since', { d: first!.date })}</span>}
            </div>
            {weights.length > 1 && <Chart values={weights.map((w) => toDisplayWeight(w.weightKg!, unit)!)} labels={[first!.date, last.date]} />}
          </>
        ) : <p className="muted">{t('noCheckins')}</p>}
      </section>

      <section className="section">
        <div className="between"><h2 className="h2" style={{ textTransform: 'capitalize' }}>{monthName}</h2><span className="small muted">{[...doneDays].filter((d) => d.startsWith(todayKey().slice(0, 7))).length} {t('workouts')}</span></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0,1fr))', gap: 6, marginTop: 8, textAlign: 'center', fontSize: 11, color: 'var(--ink3)' }}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, k) => <span key={k}>{d}</span>)}
          {Array.from({ length: lead }, (_, k) => <span key={'b' + k} />)}
          {Array.from({ length: daysIn }, (_, k) => {
            const key = todayKey(new Date(y, m, k + 1));
            const done = doneDays.has(key), isToday = key === todayKey();
            return <span key={key} className="num" style={{ height: 30, borderRadius: 6, display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: done ? 700 : 500,
              background: done ? 'var(--ink)' : 'var(--soft)', color: done ? '#fff' : 'var(--ink2)', outline: isToday ? '2px solid var(--accent)' : undefined }}>{k + 1}</span>;
          })}
        </div>
      </section>

      <section className="section">
        <div className="between"><h2 className="h2">{t('measurements')}</h2><span className="small muted">{t('inches')}</span></div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15, marginTop: 4 }}>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} style={{ borderBottom: '1px solid var(--line2)' }}>
                <td style={{ padding: '8px 0' }}>{t(r.key)}</td>
                {checkins.length > 1 && <td className="num" style={{ textAlign: 'right', color: 'var(--ink2)' }}>{r.a ?? '–'}</td>}
                <td className="num" style={{ textAlign: 'right', fontSize: 17 }}>{r.b ?? '–'}</td>
                {checkins.length > 1 && <td className="num" style={{ textAlign: 'right', width: 56, color: r.delta != null && r.delta < 0 ? 'var(--good)' : 'var(--ink2)' }}>{r.delta == null ? '' : (r.delta > 0 ? '+' : '') + r.delta.toFixed(1)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {exs && strengthRows && strengthRows.length > 0 && (
        <section className="section">
          <h2 className="h2">{t('strength')}</h2>
          {strengthRows.map((r) => {
            const ex = exs.get(r.exerciseId);
            return (
              <Link key={r.exerciseId} to={`/guide/${r.exerciseId}`} className="li">
                <Thumb ex={ex} size={44} />
                <span className="grow name">{exName(ex, settings.lang, r.exerciseId)}</span>
                <span className="rx" style={{ fontSize: 17 }}>{r.best.weightKg} kg</span>
                {r.trend && <span style={{ color: TREND_COLOR[r.trend], display: 'flex' }}><Icon name={TREND_ICON[r.trend]} size={18} stroke={2.2} /></span>}
              </Link>
            );
          })}
        </section>
      )}

      {badgeData && (
        <section className="section">
          <div className="between"><h2 className="h2">{t('badges')}</h2>{badgeData.streak > 0 && <span className="small" style={{ fontWeight: 600 }}>{t('weekStreak', { n: badgeData.streak })}</span>}</div>
          {BADGE_IDS.map((id) => {
            const earned = badgeData.earned.has(id);
            return (
              <div key={id} className="row" style={{ gap: 12, padding: '8px 0', opacity: earned ? 1 : 0.4 }}>
                <span style={{ width: 36, height: 36, borderRadius: 18, display: 'grid', placeItems: 'center', flex: 'none', background: earned ? 'var(--ink)' : 'var(--soft)', color: earned ? '#fff' : 'var(--ink2)' }}>
                  <Icon name={BADGE_ICON[id]} size={18} stroke={2} />
                </span>
                <span className="grow">{t(BADGE_LABEL[id])}</span>
                {!earned && <span className="small muted">{t('badgeLocked')}</span>}
              </div>
            );
          })}
        </section>
      )}

      {checkins.length > 0 && (
        <section className="section">
          <h2 className="h2">{t('pastCheckins')}</h2>
          {[...checkins].reverse().map((c) => (
            <button key={c.id} className="li" onClick={() => setEditing(c)}>
              <span className="grow">
                <span className="name" style={{ fontWeight: 500, display: 'block' }}>{c.date}</span>
              </span>
              <span className="rx" style={{ fontSize: 16 }}>{c.weightKg != null ? `${toDisplayWeight(c.weightKg, unit)!.toFixed(1)} ${unit}` : '–'}</span>
            </button>
          ))}
        </section>
      )}

      <section className="section">
        <h2 className="h2">{t('history')}</h2>
        {p.done.length ? [...p.done].reverse().slice(0, 12).map((s) => {
          const d = p.days.find((x) => x.id === s.dayId);
          return (
            <div key={s.id} className="li">
              <span className="grow"><span className="name" style={{ fontWeight: 500 }}>{d ? `${t('day')} ${d.dayNo} · ${d.name[settings.lang]}` : '—'}</span>
                <span className="small muted">{new Date(s.startedAt).toLocaleDateString(settings.lang === 'my' ? 'my-MM' : 'en-GB')}</span></span>
              <span className="rx" style={{ fontSize: 16 }}>{s.endedAt ? Math.round((s.endedAt - s.startedAt) / 60000) : '–'} min</span>
            </div>
          );
        }) : <p className="muted">{t('noHistory')}</p>}
      </section>

      {editing && <CheckinSheet onClose={() => setEditing(null)} editing={editing === 'new' ? undefined : editing} last={lastM} />}
    </div>
  );
}

function Chart({ values, labels }: { values: number[]; labels: [string, string] }) {
  const W = 350, H = 96, lo = Math.min(...values) - 1, hi = Math.max(...values) + 1;
  const x = (i: number) => 8 + (i * (W - 16)) / (values.length - 1);
  const yy = (v: number) => 8 + ((hi - v) / (hi - lo)) * (H - 28);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Weight from ${values[0].toFixed(1)} to ${values.at(-1)!.toFixed(1)}`} style={{ marginTop: 6 }}>
      <line x1="0" y1={H - 16} x2={W} y2={H - 16} stroke="var(--line)" />
      <polyline points={values.map((v, i) => `${x(i)},${yy(v)}`).join(' ')} fill="none" stroke="var(--ink)" strokeWidth="2.5" strokeLinejoin="round" />
      {values.map((v, i) => <circle key={i} cx={x(i)} cy={yy(v)} r={i === values.length - 1 ? 5 : 3.5} fill={i === values.length - 1 ? 'var(--accent)' : 'var(--ink)'} />)}
      <text x="8" y={H - 2} fontSize="11" fill="var(--ink2)">{labels[0]}</text>
      <text x={W - 8} y={H - 2} fontSize="11" fill="var(--ink2)" textAnchor="end">{labels[1]}</text>
    </svg>
  );
}
