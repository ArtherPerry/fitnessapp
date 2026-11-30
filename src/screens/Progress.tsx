import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../lib/app';
import { alive, db, save, todayKey, uid } from '../lib/db';
import { useProgram } from '../lib/hooks';
import { fromDisplayWeight, toDisplayWeight } from '../lib/coach';
import type { Checkin } from '../lib/types';
import { Sheet } from '../components/ui';

const KEYS = ['waist', 'hips', 'chest', 'arm', 'thigh'] as const;

export default function Progress() {
  const { t, settings } = useApp();
  const unit = settings.unit;
  const p = useProgram();
  const checkins = useLiveQuery(async () => alive(await db.checkins.toArray()).sort((a, b) => a.date.localeCompare(b.date)), []);
  const [adding, setAdding] = useState(false);
  if (!checkins || !p) return null;
  const weights = checkins.filter((c) => c.weightKg != null);
  const first = weights[0], last = weights.at(-1);
  const disp = (kg: number | null) => (kg == null ? '–' : toDisplayWeight(kg, unit)!.toFixed(1));
  const diff = first && last && first !== last ? toDisplayWeight(last.weightKg!, unit)! - toDisplayWeight(first.weightKg!, unit)! : null;
  const firstM = checkins[0], lastM = checkins.at(-1);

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
        <button className="btn" style={{ width: 'auto', minHeight: 42, fontSize: 14 }} onClick={() => setAdding(true)}>{t('weighIn')}</button>
      </header>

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

      {firstM && (
        <section className="section">
          <div className="between"><h2 className="h2">{t('measurements')}</h2><span className="small muted">{t('inches')}</span></div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15, marginTop: 4 }}>
            <tbody>
              {KEYS.filter((k) => firstM[k] != null || lastM?.[k] != null).map((k) => {
                const a = firstM[k], b = lastM?.[k];
                const d = a != null && b != null && firstM !== lastM ? b - a : null;
                return (
                  <tr key={k} style={{ borderBottom: '1px solid var(--line2)' }}>
                    <td style={{ padding: '8px 0' }}>{t(k)}</td>
                    <td className="num" style={{ textAlign: 'right', color: 'var(--ink2)' }}>{a ?? '–'}</td>
                    <td className="num" style={{ textAlign: 'right', fontSize: 17 }}>{b ?? '–'}</td>
                    <td className="num" style={{ textAlign: 'right', width: 56, color: d != null && d < 0 ? 'var(--good)' : 'var(--ink2)' }}>{d == null ? '' : (d > 0 ? '+' : '') + d.toFixed(1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      <section className="section">
        <h2 className="h2">{t('history')}</h2>
        {p.done.length ? [...p.done].reverse().slice(0, 12).map((s) => {
          const d = p.days.find((x) => x.id === s.dayId);
          return (
            <div key={s.id} className="li">
              <span className="grow"><span className="name" style={{ fontWeight: 500 }}>{d ? `${t('day')} ${d.dayNo} · ${d.name[settings.lang]}` : '—'}</span>
                <span className="small muted">{new Date(s.startedAt).toLocaleDateString()}</span></span>
              <span className="rx" style={{ fontSize: 16 }}>{s.endedAt ? Math.round((s.endedAt - s.startedAt) / 60000) : '–'} min</span>
            </div>
          );
        }) : <p className="muted">{t('noHistory')}</p>}
      </section>

      {adding && <CheckinSheet onClose={() => setAdding(false)} last={lastM} />}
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

function CheckinSheet({ onClose, last }: { onClose: () => void; last?: Checkin }) {
  const { t, settings } = useApp();
  const unit = settings.unit;
  const init = (v: number | null | undefined) => (v == null ? '' : String(v));
  const [date, setDate] = useState(todayKey());
  const [w, setW] = useState(last?.weightKg != null ? toDisplayWeight(last.weightKg, unit)!.toFixed(1) : '');
  const [m, setM] = useState<Record<string, string>>(Object.fromEntries(KEYS.map((k) => [k, init(last?.[k])])));
  const num = (s: string) => (s.trim() === '' || isNaN(Number(s)) ? null : Number(s));
  const submit = async () => {
    const kg = num(w);
    await save('checkins', {
      id: uid(), date, weightKg: kg == null ? null : +fromDisplayWeight(kg, unit).toFixed(2),
      waist: num(m.waist), hips: num(m.hips), chest: num(m.chest), arm: num(m.arm), thigh: num(m.thigh),
    } as Checkin);
    onClose();
  };
  return (
    <Sheet onClose={onClose} label={t('weighIn')}>
      <h2 className="h2" style={{ fontSize: 22, marginBottom: 12 }}>{t('weighIn')}</h2>
      <label className="field">{t('date')}<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <label className="field">{t('weight')} ({unit})<input inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} /></label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 10px' }}>
        {KEYS.map((k) => <label key={k} className="field">{t(k)} ({t('inches')})<input inputMode="decimal" value={m[k]} onChange={(e) => setM({ ...m, [k]: e.target.value })} /></label>)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <button className="btn outline" onClick={onClose}>{t('cancel')}</button>
        <button className="btn" onClick={() => void submit()}>{t('save')}</button>
      </div>
    </Sheet>
  );
}
