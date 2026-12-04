import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../lib/app';
import { splitMeals } from '../lib/coach';
import { alive, db } from '../lib/db';
import { bmr, lossTarget, proteinTarget, tdee } from '../lib/body';
import { DEFAULT_TARGETS, MEALS } from '../data/template';
import type { FoodPlan, FoodTargets, Meal } from '../lib/types';
import type { Key } from '../lib/i18n';
import { Icon, Sheet } from './ui';

const TARGET_KEYS = ['kcal', 'protein', 'carbs', 'fat', 'waterGlasses'] as const;
const TARGET_LABELS: Record<(typeof TARGET_KEYS)[number], Key> = {
  kcal: 'kcalLabel', protein: 'proteinLabel', carbs: 'carbsLabel', fat: 'fatLabel', waterGlasses: 'glasses',
};

/** The three-choice food plan setup, reused by Onboarding, the Food tab's empty state, and the
 * Settings/Food edit sheet (ROADMAP M1.8) — nothing food-related shows until one is picked.
 * `current` marks the already-chosen plan with a check, prefills a custom edit with its saved
 * values instead of fresh defaults, and hides "Turn off" when already off; `showIntro` is false
 * where the caller already has its own description, so it isn't shown twice (ROADMAP M1.9 #4). */
export function FoodPlanEditor({ current, showIntro = true, offLabel, onSave, onOff }: {
  current: FoodPlan;
  showIntro?: boolean;
  offLabel: string;
  onSave: (plan: FoodPlan) => void;
  onOff: () => void;
}) {
  const { t, settings } = useApp();
  const [custom, setCustom] = useState(false);
  // Suggested calories for weight loss (ROADMAP M2.11) — null the moment any input is missing
  // (weight, height, birth year or sex), same as every other body.ts estimate.
  const lastWeightKg = useLiveQuery(
    async () => alive(await db.checkins.toArray()).filter((c) => c.weightKg != null).sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.weightKg ?? null,
    [],
  );
  const age = settings.birthYear != null ? new Date().getFullYear() - settings.birthYear : null;
  const suggestedKcal = lossTarget(tdee(bmr(lastWeightKg ?? null, settings.heightCm, age, settings.sex), settings.activity), settings.sex);
  // 1.6 g/kg of body weight (ROADMAP M2.13 #5) — only needs the latest weight, unlike suggestedKcal.
  const suggestedProtein = proteinTarget(lastWeightKg ?? null);
  const [targets, setTargets] = useState<FoodTargets>({ ...current.targets });
  // Editing an already-custom plan starts from its saved values; otherwise a generic 30/40/10/20
  // split of the targets, not the gym's own meal numbers — those only fit its specific plan
  // (ROADMAP M1.9 #3). Freely editable from here either way.
  const [meals, setMeals] = useState<Meal[]>(
    current.mode === 'custom' ? current.meals.map((m) => ({ ...m })) : splitMeals(MEALS, current.targets.kcal, current.targets.protein),
  );
  // A saved custom plan's meals are the user's own numbers, not a computed split, so editing the
  // targets afterward must not silently overwrite them. A fresh plan keeps re-splitting live as
  // the targets change, until the user edits a meal field by hand — then it's theirs to keep too.
  const [mealsTouched, setMealsTouched] = useState(current.mode === 'custom');
  useEffect(() => {
    if (mealsTouched) return;
    setMeals((ms) => splitMeals(ms, targets.kcal, targets.protein));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targets.kcal, targets.protein, mealsTouched]);
  const updateMeal = (i: number, patch: Partial<Meal>) => {
    setMealsTouched(true);
    setMeals(meals.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  };
  const num = (s: string) => Math.max(0, parseInt(s) || 0);
  const mealsKcal = meals.reduce((a, m) => a + m.kcal, 0);

  if (!custom) {
    return (
      <div style={{ display: 'grid', gap: 2 }}>
        {showIntro && <p className="small muted" style={{ margin: '0 0 8px' }}>{t('foodPlanIntro')}</p>}
        <button className="li" onClick={() => onSave({ mode: 'gym', targets: { ...DEFAULT_TARGETS }, meals: MEALS.map((m) => ({ ...m })) })}>
          <span className="grow">
            <span className="name" style={{ display: 'block' }}>{t('useGymPlan')}</span>
            <span className="tiny muted">
              {DEFAULT_TARGETS.kcal} {t('kcal')} · {DEFAULT_TARGETS.protein} g {t('protein')} · {DEFAULT_TARGETS.carbs} g {t('carbs')} · {DEFAULT_TARGETS.fat} g {t('fat')} · {DEFAULT_TARGETS.waterGlasses} {t('glassesShort')}
            </span>
            {suggestedKcal != null && <span className="tiny muted" style={{ display: 'block', marginTop: 2 }}>{t('suggestedLoss', { n: suggestedKcal })}</span>}
            {suggestedProtein != null && <span className="tiny muted" style={{ display: 'block', marginTop: 2 }}>{t('suggestedProtein', { n: suggestedProtein })}</span>}
          </span>
          <Icon name={current.mode === 'gym' ? 'check' : 'fwd'} />
        </button>
        <button className="li" onClick={() => setCustom(true)}>
          <span className="grow name">{t('setMyOwn')}</span><Icon name={current.mode === 'custom' ? 'check' : 'fwd'} />
        </button>
        {current.mode !== 'off' && (
          <button className="li" onClick={onOff}>
            <span className="grow name">{offLabel}</span><Icon name="fwd" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 0 }}>
      {suggestedKcal != null && (
        <p className="small muted row" style={{ justifyContent: 'space-between', alignItems: 'center', margin: '0 0 10px' }}>
          {t('suggestedLoss', { n: suggestedKcal })}
          <button className="link" style={{ padding: 0 }} onClick={() => setTargets({ ...targets, kcal: suggestedKcal })}>{t('useThis')}</button>
        </p>
      )}
      {suggestedProtein != null && (
        <p className="small muted row" style={{ justifyContent: 'space-between', alignItems: 'center', margin: '0 0 10px' }}>
          {t('suggestedProtein', { n: suggestedProtein })}
          <button className="link" style={{ padding: 0 }} onClick={() => setTargets({ ...targets, protein: suggestedProtein })}>{t('useThis')}</button>
        </p>
      )}
      {TARGET_KEYS.map((k) => (
        <label key={k} className="field">{t(TARGET_LABELS[k])}
          <input inputMode="numeric" value={targets[k]} onChange={(e) => setTargets({ ...targets, [k]: num(e.target.value) })} />
        </label>
      ))}
      {meals.map((meal, i) => (
        <div key={meal.key} style={{ marginTop: i === 0 ? 8 : 16 }}>
          <b style={{ fontSize: 15, display: 'block', marginBottom: 6 }}>{t(meal.key as Key)}</b>
          <label className="field">{t('mealTime')}
            <input type="time" value={meal.time} onChange={(e) => updateMeal(i, { time: e.target.value })} />
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 10px' }}>
            <label className="field">{t('kcalLabel')}
              <input inputMode="numeric" value={meal.kcal} onChange={(e) => updateMeal(i, { kcal: num(e.target.value) })} />
            </label>
            <label className="field">{t('proteinLabel')}
              <input inputMode="numeric" value={meal.protein} onChange={(e) => updateMeal(i, { protein: num(e.target.value) })} />
            </label>
          </div>
        </div>
      ))}
      <p className={mealsKcal === targets.kcal ? 'small muted' : 'small accent'} style={{ margin: '8px 0 0' }}>
        {t('mealsSum', { n: mealsKcal, t: targets.kcal })}
      </p>
      <button className="btn" style={{ marginTop: 12 }} onClick={() => onSave({ mode: 'custom', targets, meals })}>{t('save')}</button>
    </div>
  );
}

export function FoodPlanSheet({ current, onClose, onSave, onOff }: { current: FoodPlan; onClose: () => void; onSave: (plan: FoodPlan) => void; onOff: () => void }) {
  const { t } = useApp();
  return (
    <Sheet onClose={onClose} label={t('foodPlanTitle')}>
      <h2 className="h2" style={{ marginBottom: 12 }}>{t('foodPlanTitle')}</h2>
      <FoodPlanEditor current={current} offLabel={t('turnOff')}
        onSave={(plan) => { onSave(plan); onClose(); }}
        onOff={() => { onOff(); onClose(); }} />
    </Sheet>
  );
}
