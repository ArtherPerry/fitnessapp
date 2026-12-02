import { useState } from 'react';
import { useApp } from '../lib/app';
import { fromDisplayWeight, MEASURE_KEYS, toDisplayWeight } from '../lib/coach';
import { remove, save, todayKey, uid } from '../lib/db';
import type { Checkin } from '../lib/types';
import { Sheet } from './ui';

/** Add or edit a check-in (ROADMAP M1.8) — shared by Progress and Settings' "Body measurements" row. */
export function CheckinSheet({ onClose, editing, last }: { onClose: () => void; editing?: Checkin; last?: Checkin }) {
  const { t, settings } = useApp();
  const unit = settings.unit;
  const prefill = editing ?? last;
  const init = (v: number | null | undefined) => (v == null ? '' : String(v));
  const [date, setDate] = useState(editing?.date ?? todayKey());
  const [w, setW] = useState(prefill?.weightKg != null ? toDisplayWeight(prefill.weightKg, unit)!.toFixed(1) : '');
  const [m, setM] = useState<Record<string, string>>(Object.fromEntries(MEASURE_KEYS.map((k) => [k, init(prefill?.[k])])));
  const num = (s: string) => (s.trim() === '' || isNaN(Number(s)) ? null : Number(s));
  const title = editing ? t('editMeasurements') : t('addMeasurements');
  const submit = async () => {
    const kg = num(w);
    await save('checkins', {
      id: editing?.id ?? uid(), date, weightKg: kg == null ? null : +fromDisplayWeight(kg, unit).toFixed(2),
      waist: num(m.waist), hips: num(m.hips), chest: num(m.chest), arm: num(m.arm), thigh: num(m.thigh),
    } as Checkin);
    onClose();
  };
  return (
    <Sheet onClose={onClose} label={title}>
      <h2 className="h2" style={{ fontSize: 22, marginBottom: 12 }}>{title}</h2>
      <label className="field">{t('date')}<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <label className="field">{t('weight')} ({unit})<input inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} /></label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 10px' }}>
        {MEASURE_KEYS.map((k) => <label key={k} className="field">{t(k)} ({t('inches')})<input inputMode="decimal" value={m[k]} onChange={(e) => setM({ ...m, [k]: e.target.value })} /></label>)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: editing ? '1fr 1fr 1fr' : '1fr 1fr', gap: 10 }}>
        {editing && <button className="btn outline" style={{ color: 'var(--accent-ink)' }} onClick={() => { void remove('checkins', editing.id); onClose(); }}>{t('remove')}</button>}
        <button className="btn outline" onClick={onClose}>{t('cancel')}</button>
        <button className="btn" onClick={() => void submit()}>{t('save')}</button>
      </div>
    </Sheet>
  );
}
