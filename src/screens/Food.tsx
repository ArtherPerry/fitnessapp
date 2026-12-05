import { useState } from 'react';
import { useApp } from '../lib/app';
import { useDaily } from '../lib/hooks';
import { save, todayKey, uid, updateSettings } from '../lib/db';
import { foodPlanActive, showPortionChecklist } from '../lib/coach';
import { handPortionsTotal, type HandPortions } from '../lib/food';
import { FoodPlanEditor, FoodPlanSheet } from '../components/FoodPlan';
import { HandPortionSheet } from '../components/HandPortionSheet';
import { Icon, Skeleton } from '../components/ui';
import type { FoodPlan, MealKey } from '../lib/types';
import type { Key } from '../lib/i18n';

export default function Food() {
  const { t, settings } = useApp();
  const daily = useDaily();
  const [editing, setEditing] = useState(false);
  const [loggingMeal, setLoggingMeal] = useState<MealKey | null>(null);
  if (!daily) return <Skeleton rows={4} />;
  const { mode, targets: tg, meals } = settings.food;
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  const nextIdx = meals.findIndex((m) => Number(m.time.slice(0, 2)) + Number(m.time.slice(3)) / 60 > hour);
  const setWater = (n: number) => save('daily', { ...daily, water: daily.water === n ? n - 1 : n });
  const savePlan = (plan: FoodPlan) => void updateSettings({ food: plan });
  const saveHandPortions = async (portions: HandPortions) => {
    if (!loggingMeal) return;
    const total = handPortionsTotal(portions, settings.sex);
    await save('foodLogs', {
      id: uid(), date: todayKey(), meal: loggingMeal, kind: 'hand', label: t('handPortionsTitle'), qty: 1,
      kcal: total.kcal, protein: total.protein, carbs: total.carbs, fat: total.fat, foodId: null,
    } as never);
    setLoggingMeal(null);
  };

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

  return (
    <div className="page">
      <header className="pad between" style={{ paddingTop: 20, alignItems: 'flex-end' }}>
        <h1 className="h1">{t('food')}</h1>
        <button className="link" onClick={() => setEditing(true)}>{t('edit')}</button>
      </header>
      <div className="stats" style={{ margin: '14px 20px 0' }}>
        <div><b style={{ fontSize: 26 }}>{tg.kcal}</b><span>{t('kcal')}</span></div>
        <div><b style={{ fontSize: 26 }}>{tg.protein} g</b><span>{t('protein')}</span></div>
        <div><b style={{ fontSize: 26 }}>{tg.carbs} g</b><span>{t('carbs')}</span></div>
        <div><b style={{ fontSize: 26 }}>{tg.fat} g</b><span>{t('fat')}</span></div>
      </div>

      <section className="section">
        <div className="between"><h2 className="h2">{t('water')}</h2><span className="small muted">{t('glassesOf', { n: daily.water, t: tg.waterGlasses })} · {(daily.water * 0.25).toFixed(2)} L</span></div>
        <div className="glasses" style={{ marginTop: 8 }}>
          {Array.from({ length: tg.waterGlasses }, (_, k) => (
            <button key={k} className={`glass${k < daily.water ? ' full' : ''}`} aria-label={`${k + 1}`} onClick={() => void setWater(k + 1)} />
          ))}
        </div>
      </section>

      <section className="section">
        <h2 className="h2">{t('meals')}</h2>
        {meals.map((m, k) => (
          <div key={m.key} className="row" style={{ padding: '7px 0', borderBottom: '1px solid var(--line2)', color: k < nextIdx || nextIdx < 0 ? 'var(--ink3)' : undefined }}>
            <span className="num" style={{ width: 48, fontSize: 16, color: k === nextIdx ? 'var(--accent-ink)' : undefined }}>{m.time}</span>
            <span style={{ flex: 1, fontSize: 15, fontWeight: k === nextIdx ? 700 : 400 }}>{t(m.key as Key)}</span>
            <span className="small">{m.kcal} {t('kcal')}{m.protein ? ` · ${m.protein} g` : ''}</span>
            <button className="icon-btn" aria-label={t('handPortionsTitle')} onClick={() => setLoggingMeal(m.key as MealKey)}><Icon name="plus" size={18} /></button>
          </div>
        ))}
        {showPortionChecklist(mode) && <p className="small muted" style={{ margin: '8px 0 0' }}>{t('lateTip')}</p>}
      </section>

      {showPortionChecklist(mode) && (
        <section className="section">
          <h2 className="h2">{t('avoid')}</h2>
          <p style={{ margin: '4px 0 0' }}>{t('avoidList')}</p>
        </section>
      )}

      {editing && <FoodPlanSheet current={settings.food} onClose={() => setEditing(false)} onSave={savePlan} onOff={() => savePlan({ mode: 'off', targets: tg, meals })} />}
      {loggingMeal && <HandPortionSheet onClose={() => setLoggingMeal(null)} onSave={(p) => void saveHandPortions(p)} />}
    </div>
  );
}
