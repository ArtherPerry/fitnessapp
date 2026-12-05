import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../lib/app';
import { useDaily } from '../lib/hooks';
import { alive, db, remove, save, todayKey, uid, updateSettings } from '../lib/db';
import { foodPlanActive, showPortionChecklist } from '../lib/coach';
import { gymMealMacros, loggingStreak, recentIntakeAverage, sameAsYesterday, sumMacros, yesterdayKey } from '../lib/food';
import { FoodPlanEditor, FoodPlanSheet } from '../components/FoodPlan';
import { AddMealSheet } from '../components/AddMealSheet';
import { Icon, Skeleton, toastAction } from '../components/ui';
import type { FoodLog, FoodPlan, MealKey } from '../lib/types';
import type { Key } from '../lib/i18n';

export default function Food() {
  const { t, settings } = useApp();
  const daily = useDaily();
  const today = todayKey();
  const todayLogs = useLiveQuery(async () => alive(await db.foodLogs.where('date').equals(today).toArray()), [today]);
  const yesterdayLogs = useLiveQuery(async () => alive(await db.foodLogs.where('date').equals(yesterdayKey(today)).toArray()), [today]);
  const allLogs = useLiveQuery(async () => alive(await db.foodLogs.toArray()), []);
  const [editing, setEditing] = useState(false);
  const [addingMeal, setAddingMeal] = useState<MealKey | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [gymTipsOpen, setGymTipsOpen] = useState(false);
  if (!daily || !todayLogs) return <Skeleton rows={4} />;
  const { mode, targets: tg, meals } = settings.food;
  const savePlan = (plan: FoodPlan) => void updateSettings({ food: plan });

  if (!foodPlanActive(mode)) {
    return (
      <div className="page">
        <header className="pad" style={{ paddingTop: 20 }}>
          <h1 className="h1">{t('food')}</h1>
        </header>
        <div className="pad" style={{ paddingTop: 20 }}>
          <h2 className="h2" style={{ marginBottom: 4 }}>{t('foodPlanOffTitle')}</h2>
          <p className="muted" style={{ margin: '0 0 16px' }}>{t('foodPlanOffText')}</p>
          <FoodPlanEditor current={settings.food} showIntro={false} offLabel={t('turnOff')} onSave={savePlan} onOff={() => savePlan({ mode: 'off', targets: tg, meals })} />
        </div>
      </div>
    );
  }

  const portionsOnly = !!settings.foodPortionsOnly;
  const totals = sumMacros(todayLogs);
  const streak = loggingStreak(allLogs ?? [], today);
  const weekAvg = recentIntakeAverage(allLogs ?? [], today, 7);
  const setWater = (n: number) => save('daily', { ...daily, water: Math.max(0, n) });
  const deleteLog = async (log: FoodLog) => {
    await remove('foodLogs', log.id);
    toastAction(t('removed'), { label: t('undo'), onClick: () => void save('foodLogs', { ...log, deletedAt: null }) });
  };
  const addSameAsYesterday = async (meal: MealKey) => {
    for (const row of sameAsYesterday(yesterdayLogs ?? [], meal, today)) await save('foodLogs', { ...row, id: uid() } as FoodLog);
  };
  const addGymMeal = async (meal: MealKey) => {
    const macros = gymMealMacros(meal);
    await save('foodLogs', {
      id: uid(), date: today, meal, kind: 'quick', label: t('gymMealButton', { meal: t(meal as Key) }), qty: 1,
      kcal: macros.kcal, protein: macros.protein, carbs: macros.carbs, fat: macros.fat, foodId: null,
    } as FoodLog);
  };

  return (
    <div className="page">
      <header className="pad between" style={{ paddingTop: 20, alignItems: 'flex-end' }}>
        <h1 className="h1">{t('food')}</h1>
        <button className="link" onClick={() => setEditing(true)}>{t('edit')}</button>
      </header>

      <div className="pad" style={{ paddingTop: 10 }}>
        <button
          style={{ width: '100%', border: '1px solid var(--line)', borderRadius: 10, padding: 16, display: 'grid', gap: 8, background: 'none', textAlign: 'left' }}
          onClick={() => setShowDetails((v) => !v)}
        >
          {portionsOnly ? (
            <p style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{t('mealsLoggedToday', { n: new Set(todayLogs.map((l) => l.meal)).size })}</p>
          ) : (
            <>
              <div className="between" style={{ alignItems: 'baseline' }}>
                <span className="num" style={{ fontSize: 40 }}>{totals.protein}<span style={{ fontSize: 18 }}> g</span></span>
                <span className="muted">/ {tg.protein} g {t('protein')}</span>
              </div>
              <div className="progressline"><i style={{ width: `${Math.min(100, (totals.protein / tg.protein) * 100)}%` }} /></div>
              <div className="between" style={{ alignItems: 'baseline', marginTop: 4 }}>
                <span className="num" style={{ fontSize: 20 }}>{totals.kcal}</span>
                <span className="small muted">/ {tg.kcal} {t('kcal')}</span>
              </div>
              <div className="progressline"><i style={{ width: `${Math.min(100, (totals.kcal / tg.kcal) * 100)}%` }} /></div>
              {showDetails && (
                <p className="small muted" style={{ margin: '4px 0 0' }}>{totals.carbs} / {tg.carbs} g {t('carbs')} · {totals.fat} / {tg.fat} g {t('fat')}</p>
              )}
            </>
          )}
        </button>
        {(streak > 0 || weekAvg) && (
          <div className="between small muted" style={{ marginTop: 8 }}>
            {streak > 0 && <span>{t('foodStreak', { n: streak })}</span>}
            {!portionsOnly && weekAvg && <span>{t('foodWeeklyAvg', { kcal: weekAvg.avg.kcal, protein: weekAvg.avg.protein })}</span>}
          </div>
        )}
      </div>

      <section className="section">
        <div className="between"><h2 className="h2">{t('water')}</h2><span className="small muted">{t('glassesOf', { n: daily.water, t: tg.waterGlasses })} · {(daily.water * 0.25).toFixed(2)} L</span></div>
        <div className="row" style={{ gap: 10, marginTop: 8 }}>
          <button className="icon-btn" style={{ width: 32, height: 32, border: '1px solid var(--line)' }} aria-label={t('waterMinus')} onClick={() => void setWater(daily.water - 1)}>−</button>
          <div className="progressline" style={{ flex: 1 }}><i style={{ width: `${Math.min(100, (daily.water / tg.waterGlasses) * 100)}%` }} /></div>
          <button className="icon-btn" style={{ width: 52, height: 52, border: '1px solid var(--line)', fontSize: 20 }} aria-label={t('waterPlus')} onClick={() => void setWater(daily.water + 1)}>+</button>
        </div>
      </section>

      {meals.map((m) => {
        const key = m.key as MealKey;
        const items = todayLogs.filter((l) => l.meal === key);
        const mealTotal = sumMacros(items);
        const yesterdayHasItems = (yesterdayLogs ?? []).some((l) => l.meal === key);
        const gymMacros = mode === 'gym' ? gymMealMacros(key) : null;
        return (
          <section className="section" key={m.key}>
            <h2 className="h2">{t(m.key as Key)}</h2>
            {items.length > 0 && (
              <ul className="list" style={{ marginTop: 8 }}>
                {items.map((it) => (
                  <li key={it.id} className="li">
                    <span className="grow name">{it.label}</span>
                    {!portionsOnly && <span className="small" style={{ marginRight: 8 }}>{it.kcal} {t('kcal')}</span>}
                    <button className="icon-btn" aria-label={t('remove')} onClick={() => void deleteLog(it)}><Icon name="close" size={16} /></button>
                  </li>
                ))}
              </ul>
            )}
            {items.length === 0 && <p className="small muted" style={{ margin: '6px 0' }}>{t('noMealLogged')}</p>}
            {!portionsOnly && items.length > 0 && <p className="small muted" style={{ margin: '4px 0 10px' }}>{mealTotal.kcal} {t('kcal')}</p>}
            {gymMacros && items.length === 0 && (
              <button className="li" style={{ width: '100%', border: 0, background: 'none', textAlign: 'left', margin: '2px 0 10px' }} onClick={() => void addGymMeal(key)}>
                <span className="grow small">{t('gymMealSuggestion', { meal: t(key as Key).toLowerCase(), kcal: gymMacros.kcal, protein: gymMacros.protein })}</span>
              </button>
            )}
            {yesterdayHasItems && items.length === 0 && (
              <button className="link" style={{ display: 'block', margin: '0 0 10px' }} onClick={() => void addSameAsYesterday(key)}>{t('sameAsYesterday')}</button>
            )}
            <button className="btn quiet" style={{ width: '100%' }} onClick={() => setAddingMeal(key)}>{t('addFoodButton')}</button>
          </section>
        );
      })}

      {showPortionChecklist(mode) && (
        <section className="section">
          <button className="between" style={{ width: '100%', background: 'none', border: 0, padding: 0 }} onClick={() => setGymTipsOpen((v) => !v)}>
            <h2 className="h2">{t('gymTips')}</h2>
            <Icon name={gymTipsOpen ? 'up' : 'down'} size={18} />
          </button>
          {gymTipsOpen && (
            <div style={{ marginTop: 8 }}>
              <p className="small muted" style={{ margin: 0 }}>{t('lateTip')}</p>
              <p style={{ margin: '10px 0 0', fontWeight: 600 }}>{t('avoid')}</p>
              <p style={{ margin: '4px 0 0' }}>{t('avoidList')}</p>
            </div>
          )}
        </section>
      )}

      {editing && <FoodPlanSheet current={settings.food} onClose={() => setEditing(false)} onSave={savePlan} onOff={() => savePlan({ mode: 'off', targets: tg, meals })} />}
      {addingMeal && <AddMealSheet meal={addingMeal} onClose={() => setAddingMeal(null)} />}
    </div>
  );
}
