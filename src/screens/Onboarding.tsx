import { useState } from 'react';
import { useApp } from '../lib/app';
import { ensureProgram, save, todayKey, uid, updateSettings } from '../lib/db';
import { fromDisplayWeight } from '../lib/coach';
import { requestPersistentStorage } from '../lib/device';
import { DEFAULT_TARGETS, MEALS } from '../data/template';
import type { Checkin, FoodPlan } from '../lib/types';
import { Icon } from '../components/ui';
import { FoodPlanEditor } from '../components/FoodPlan';

export default function Onboarding() {
  const { t, settings } = useApp();
  const [step, setStep] = useState(0);
  const [ans, setAns] = useState<boolean[]>([false, false, false, false, false]);
  const [m, setM] = useState({ weight: '', waist: '', hips: '', chest: '', arm: '', thigh: '' });
  const total = 4;
  const num = (s: string) => (s.trim() === '' || isNaN(Number(s)) ? null : Number(s));

  const finish = async (food: FoodPlan) => {
    await ensureProgram();
    if (Object.values(m).some((v) => v.trim())) {
      const w = num(m.weight);
      await save('checkins', {
        id: uid(), date: todayKey(), weightKg: w == null ? null : +fromDisplayWeight(w, settings.unit).toFixed(2),
        waist: num(m.waist), hips: num(m.hips), chest: num(m.chest), arm: num(m.arm), thigh: num(m.thigh),
      } as Checkin);
    }
    await updateSettings({ onboarded: true, readiness: ans, food });
    void requestPersistentStorage();
  };

  return (
    <div className="shell">
      <div className="progressline"><i style={{ width: `${((step + 1) / total) * 100}%` }} /></div>
      <div className="topbar">
        {step > 0 ? <button className="icon-btn" onClick={() => setStep(step - 1)} aria-label="Back"><Icon name="back" /></button> : <span style={{ width: 44 }} />}
        <span className="small muted">{t('step', { n: step + 1, m: total })}</span>
        <span style={{ width: 44 }} />
      </div>

      {step === 0 && (
        <div className="pad" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <h1 className="h1" style={{ marginTop: 8 }}>FirstRep</h1>
          <p style={{ fontSize: 17, margin: '10px 0 24px' }}>{t('chooseLang')}</p>
          {(['en', 'my'] as const).map((l) => (
            <button key={l} className="li" style={{ minHeight: 60, fontSize: 18, fontWeight: settings.lang === l ? 700 : 400 }} onClick={() => void updateSettings({ lang: l })}>
              <span className="grow">{l === 'en' ? 'English' : 'မြန်မာ'}</span>{settings.lang === l && <Icon name="check" />}
            </button>
          ))}
          <div style={{ marginTop: 'auto', paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}>
            <button className="btn" onClick={() => setStep(1)}>{t('continue')}</button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="pad" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <h1 className="h1" style={{ fontSize: 32, marginTop: 8 }}>{t('safetyTitle')}</h1>
          <p style={{ margin: '10px 0 0', color: '#333' }}>{t('safetyText')}</p>
          <div style={{ marginTop: 18, borderTop: '1px solid var(--line)' }}>
            {(['q1', 'q2', 'q3', 'q4', 'q5'] as const).map((q, k) => (
              <div key={q} className="row" style={{ padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
                <span style={{ flex: 1, fontSize: 15 }}>{t(q)}</span>
                <div className="seg">
                  <button aria-pressed={ans[k]} onClick={() => setAns(ans.map((a, j) => (j === k ? true : a)))}>{t('yes')}</button>
                  <button aria-pressed={!ans[k]} onClick={() => setAns(ans.map((a, j) => (j === k ? false : a)))}>{t('no')}</button>
                </div>
              </div>
            ))}
          </div>
          {ans.some(Boolean) && <p role="status" style={{ color: '#8a2c0b', margin: '14px 0 0' }}><b>{t('doctorFirst')}</b></p>}
          <div style={{ marginTop: 'auto', padding: '16px 0 max(24px, env(safe-area-inset-bottom))', display: 'grid', gap: 10 }}>
            <button className="btn" onClick={() => setStep(2)}>{t('continue')}</button>
            <span className="small muted" style={{ textAlign: 'center' }}>{t('disclaimer')}</span>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="pad" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <h1 className="h1" style={{ fontSize: 32, marginTop: 8 }}>{t('startingPoint')}</h1>
          <p style={{ margin: '10px 0 16px', color: '#333' }}>{t('startingText')}</p>
          <label className="field">{t('weight')} ({settings.unit})<input inputMode="decimal" value={m.weight} onChange={(e) => setM({ ...m, weight: e.target.value })} /></label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 10px' }}>
            {(['waist', 'hips', 'chest', 'arm', 'thigh'] as const).map((k) => (
              <label key={k} className="field">{t(k)} ({t('inches')})<input inputMode="decimal" value={m[k]} onChange={(e) => setM({ ...m, [k]: e.target.value })} /></label>
            ))}
          </div>
          <div style={{ marginTop: 'auto', padding: '16px 0 max(24px, env(safe-area-inset-bottom))', display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10 }}>
            <button className="btn outline" onClick={() => setStep(3)}>{t('skip')}</button>
            <button className="btn" onClick={() => setStep(3)}>{t('continue')}</button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="pad" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <h1 className="h1" style={{ fontSize: 32, marginTop: 8 }}>{t('foodPlanTitle')}</h1>
          <div style={{ marginTop: 16 }}>
            <FoodPlanEditor current={settings.food} offLabel={t('notNow')}
              onSave={(food) => void finish(food)}
              onOff={() => void finish({ mode: 'off', targets: { ...DEFAULT_TARGETS }, meals: MEALS.map((meal) => ({ ...meal })) })} />
          </div>
        </div>
      )}
    </div>
  );
}
