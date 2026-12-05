import { useState } from 'react';
import { useApp } from '../lib/app';
import { handPortionsTotal, type HandPortionKind, type HandPortions } from '../lib/food';
import type { Key } from '../lib/i18n';
import { Icon, Sheet } from './ui';

const KINDS: HandPortionKind[] = ['protein', 'carbs', 'veg', 'fat'];
const KIND_ICON: Record<HandPortionKind, string> = { protein: 'handPalm', carbs: 'handCup', veg: 'handFist', fat: 'handThumb' };
const KIND_LABEL: Record<HandPortionKind, Key> = { protein: 'handProtein', carbs: 'handCarbs', veg: 'handVeg', fat: 'handFat' };
const EMPTY: HandPortions = { protein: 0, carbs: 0, veg: 0, fat: 0 };

/** The "Hand" tab of the add-a-meal sheet (ROADMAP M2.17 #2) — four half-step portion steppers
 * (no scale, no app weighing needed) with a live kcal/protein total, reused wherever a meal gets
 * logged this way (Food tab's add sheet, #4). */
export function HandPortionSheet({ onClose, onSave }: { onClose: () => void; onSave: (portions: HandPortions) => void }) {
  const { t, settings } = useApp();
  const [portions, setPortions] = useState<HandPortions>(EMPTY);
  const total = handPortionsTotal(portions, settings.sex);
  const any = KINDS.some((k) => portions[k] > 0);
  const bump = (k: HandPortionKind, delta: number) => setPortions((p) => ({ ...p, [k]: Math.max(0, Math.round((p[k] + delta) * 2) / 2) }));

  return (
    <Sheet onClose={onClose} label={t('handPortionsTitle')}>
      <h2 className="h2" style={{ marginBottom: 12 }}>{t('handPortionsTitle')}</h2>
      {KINDS.map((k) => (
        <div key={k} className="between" style={{ alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--line2)' }}>
          <span className="row" style={{ gap: 10 }}>
            <Icon name={KIND_ICON[k]} size={26} />
            <span style={{ fontSize: 15 }}>{t(KIND_LABEL[k])}</span>
          </span>
          <span className="row" style={{ gap: 10 }}>
            <button className="icon-btn" style={{ border: '1px solid var(--line)' }} aria-label={`− ${t(KIND_LABEL[k])}`} onClick={() => bump(k, -0.5)}>−</button>
            <b className="num" style={{ width: 28, textAlign: 'center' }}>{portions[k]}</b>
            <button className="icon-btn" style={{ border: '1px solid var(--line)' }} aria-label={`+ ${t(KIND_LABEL[k])}`} onClick={() => bump(k, 0.5)}>+</button>
          </span>
        </div>
      ))}
      <div className="stats" style={{ margin: '16px 0' }}>
        <div><b style={{ fontSize: 24 }}>{total.kcal}</b><span>{t('kcal')}</span></div>
        <div><b style={{ fontSize: 24 }}>{total.protein} g</b><span>{t('protein')}</span></div>
      </div>
      <button className="btn" disabled={!any} onClick={() => onSave(portions)}>{t('save')}</button>
    </Sheet>
  );
}
