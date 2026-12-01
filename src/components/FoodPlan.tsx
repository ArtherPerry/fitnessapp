import { useState } from 'react';
import { useApp } from '../lib/app';
import { DEFAULT_TARGETS, MEALS } from '../data/template';
import type { FoodPlan, FoodTargets, Meal } from '../lib/types';
import type { Key } from '../lib/i18n';
import { Icon, Sheet } from './ui';

const TARGET_KEYS = ['kcal', 'protein', 'carbs', 'fat', 'waterGlasses'] as const;

/** The three-choice food plan setup, reused by Onboarding, the Food tab's empty state, and the
 * Settings/Food edit sheet (ROADMAP M1.8) — nothing food-related shows until one is picked. */
export function FoodPlanEditor({ offLabel, onSave, onOff }: {
  offLabel: string;
  onSave: (plan: FoodPlan) => void;
  onOff: () => void;
}) {
  const { t } = useApp();
  const [custom, setCustom] = useState(false);
  const [targets, setTargets] = useState<FoodTargets>({ ...DEFAULT_TARGETS });
  const [meals, setMeals] = useState<Meal[]>(MEALS.map((m) => ({ ...m })));

  if (!custom) {
    return (
      <div style={{ display: 'grid', gap: 2 }}>
        <p className="small muted" style={{ margin: '0 0 8px' }}>{t('foodPlanIntro')}</p>
        <button className="li" onClick={() => onSave({ mode: 'gym', targets: { ...DEFAULT_TARGETS }, meals: MEALS.map((m) => ({ ...m })) })}>
          <span className="grow">
            <span className="name" style={{ display: 'block' }}>{t('useGymPlan')}</span>
            <span className="tiny muted">
              {DEFAULT_TARGETS.kcal} {t('kcal')} · {DEFAULT_TARGETS.protein} g {t('protein')} · {DEFAULT_TARGETS.carbs} g {t('carbs')} · {DEFAULT_TARGETS.fat} g {t('fat')} · {DEFAULT_TARGETS.waterGlasses} {t('glassesShort')}
            </span>
          </span>
          <Icon name="fwd" />
        </button>
        <button className="li" onClick={() => setCustom(true)}>
          <span className="grow name">{t('setMyOwn')}</span><Icon name="fwd" />
        </button>
        <button className="li" onClick={onOff}>
          <span className="grow name">{offLabel}</span><Icon name="fwd" />
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 0 }}>
      {TARGET_KEYS.map((k) => (
        <label key={k} className="field">{k === 'waterGlasses' ? t('glasses') : t(k)}
          <input inputMode="numeric" value={targets[k]} onChange={(e) => setTargets({ ...targets, [k]: Math.max(0, parseInt(e.target.value) || 0) })} />
        </label>
      ))}
      {meals.map((meal, i) => (
        <label key={meal.key} className="field">{t(meal.key as Key)}
          <input type="time" value={meal.time} onChange={(e) => setMeals(meals.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)))} />
        </label>
      ))}
      <button className="btn" style={{ marginTop: 12 }} onClick={() => onSave({ mode: 'custom', targets, meals })}>{t('save')}</button>
    </div>
  );
}

export function FoodPlanSheet({ onClose, onSave, onOff }: { onClose: () => void; onSave: (plan: FoodPlan) => void; onOff: () => void }) {
  const { t } = useApp();
  return (
    <Sheet onClose={onClose} label={t('foodPlanTitle')}>
      <h2 className="h2" style={{ marginBottom: 12 }}>{t('foodPlanTitle')}</h2>
      <FoodPlanEditor offLabel={t('turnOff')}
        onSave={(plan) => { onSave(plan); onClose(); }}
        onOff={() => { onOff(); onClose(); }} />
    </Sheet>
  );
}
