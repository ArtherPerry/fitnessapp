import { useApp } from '../lib/app';
import { handPortionsTotal, type HandPortionKind, type HandPortions } from '../lib/food';
import type { Key } from '../lib/i18n';
import { Icon } from './ui';

const KINDS: HandPortionKind[] = ['protein', 'carbs', 'veg', 'fat'];
const KIND_ICON: Record<HandPortionKind, string> = { protein: 'handPalm', carbs: 'handCup', veg: 'handFist', fat: 'handThumb' };
const KIND_LABEL: Record<HandPortionKind, Key> = { protein: 'handProtein', carbs: 'handCarbs', veg: 'handVeg', fat: 'handFat' };
export const EMPTY_HAND_PORTIONS: HandPortions = { protein: 0, carbs: 0, veg: 0, fat: 0 };

/** The "Hand" tab of the add-a-meal sheet (ROADMAP M2.17 #2/#4) — four half-step portion steppers
 * (no scale, no app weighing needed) with a live kcal/protein total. Controlled: the parent
 * (`AddMealSheet`) owns `portions` and does the actual saving, so this is just the fields. */
export function HandPortionFields({ portions, onChange }: { portions: HandPortions; onChange: (p: HandPortions) => void }) {
  const { t, settings } = useApp();
  const total = handPortionsTotal(portions, settings.sex);
  const bump = (k: HandPortionKind, delta: number) => onChange({ ...portions, [k]: Math.max(0, Math.round((portions[k] + delta) * 2) / 2) });

  return (
    <>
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
    </>
  );
}
