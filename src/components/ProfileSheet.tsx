import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../lib/app';
import { cmToFtIn, ftInToCm } from '../lib/coach';
import { alive, db, updateSettings } from '../lib/db';
import { suggestActivity } from '../lib/body';
import type { Settings } from '../lib/types';
import { Sheet } from './ui';

const ACTIVITIES = ['light', 'moderate', 'active'] as const;
const ACTIVITY_LABEL = { light: 'activityLight', moderate: 'activityModerate', active: 'activityActive' } as const;

/** Height, birth year, sex and activity level for the body estimates on Progress (ROADMAP M2.11)
 * — every field is optional and skippable; nothing here is required to use the app. */
export function ProfileSheet({ onClose }: { onClose: () => void }) {
  const { t, settings } = useApp();
  const unit = settings.unit;
  const prefillFtIn = settings.heightCm != null ? cmToFtIn(settings.heightCm) : null;
  const [heightCm, setHeightCm] = useState(unit === 'kg' && settings.heightCm != null ? String(settings.heightCm) : '');
  const [heightFt, setHeightFt] = useState(prefillFtIn ? String(prefillFtIn.ft) : '');
  const [heightIn, setHeightIn] = useState(prefillFtIn ? String(prefillFtIn.in) : '');
  const [birthYear, setBirthYear] = useState(settings.birthYear != null ? String(settings.birthYear) : '');
  const [sex, setSex] = useState<Settings['sex']>(settings.sex);
  const [activity, setActivity] = useState<Settings['activity']>(settings.activity);
  const num = (s: string) => (s.trim() === '' || isNaN(Number(s)) ? null : Number(s));
  // Suggests, never overrides — existing users keep whatever they already picked (ROADMAP M2.13
  // #2); only shown when there's at least one done session in the last 28 days to go on.
  const recentDone = useLiveQuery(async () => alive(await db.sessions.toArray()).filter((s) => s.status === 'done'), []);
  const suggested = recentDone && recentDone.length > 0 ? suggestActivity(recentDone) : null;

  const submit = async () => {
    const heightFromFtIn = heightFt.trim() || heightIn.trim() ? ftInToCm(num(heightFt) ?? 0, num(heightIn) ?? 0) : null;
    const height = unit === 'kg' ? num(heightCm) : heightFromFtIn;
    await updateSettings({ heightCm: height, birthYear: num(birthYear), sex, activity });
    onClose();
  };

  return (
    <Sheet onClose={onClose} label={t('profile')}>
      <h2 className="h2" style={{ fontSize: 22, marginBottom: 12 }}>{t('profile')}</h2>
      {unit === 'kg' ? (
        <label className="field">{t('height')} (cm)<input inputMode="decimal" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} /></label>
      ) : (
        <div>
          <span className="small muted">{t('height')}</span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 10px' }}>
            <label className="field">{t('heightFt')}<input inputMode="numeric" value={heightFt} onChange={(e) => setHeightFt(e.target.value)} /></label>
            <label className="field">{t('heightIn')}<input inputMode="numeric" value={heightIn} onChange={(e) => setHeightIn(e.target.value)} /></label>
          </div>
        </div>
      )}
      <label className="field">{t('birthYear')}<input inputMode="numeric" placeholder="1995" value={birthYear} onChange={(e) => setBirthYear(e.target.value)} /></label>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', padding: '10px 0' }}>
        <span>{t('sex')}</span>
        <div className="seg">
          {(['male', 'female'] as const).map((v) => (
            <button key={v} aria-pressed={sex === v} onClick={() => setSex(sex === v ? null : v)}>{t(v)}</button>
          ))}
        </div>
      </div>
      <div style={{ padding: '10px 0 16px' }}>
        <span className="small muted" style={{ display: 'block', marginBottom: 8 }}>{t('activityLabel')}</span>
        <div className="seg" style={{ width: '100%' }}>
          {ACTIVITIES.map((v) => <button key={v} style={{ flex: 1 }} aria-pressed={activity === v} onClick={() => setActivity(v)}>{t(ACTIVITY_LABEL[v])}</button>)}
        </div>
        {suggested && suggested !== activity && (
          <p className="small muted" style={{ margin: '8px 0 0' }}>
            {t('basedOnWorkouts', { a: t(ACTIVITY_LABEL[suggested]) })} · <button className="link" style={{ padding: 0 }} onClick={() => setActivity(suggested)}>{t('useThis')}</button>
          </p>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <button className="btn outline" onClick={onClose}>{t('cancel')}</button>
        <button className="btn" onClick={() => void submit()}>{t('save')}</button>
      </div>
    </Sheet>
  );
}
