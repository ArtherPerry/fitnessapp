import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../lib/app';
import { alive, db, save, todayKey, uid, updateSettings } from '../lib/db';
import { handPortionsTotal, recentFoodIds } from '../lib/food';
import { canScanBarcode } from '../lib/barcode';
import { ensureFoodsLoaded, foodById, searchFoods } from '../lib/foods';
import type { Food } from '../data/foods';
import type { FoodLog, MealKey } from '../lib/types';
import { EMPTY_HAND_PORTIONS, HandPortionFields } from './HandPortionSheet';
import { BarcodeScanSheet } from './BarcodeScanSheet';
import { Icon, Sheet } from './ui';

const canScan = () =>
  typeof navigator !== 'undefined' &&
  canScanBarcode({ userAgent: navigator.userAgent, hasBarcodeDetector: typeof window !== 'undefined' && 'BarcodeDetector' in window, online: navigator.onLine });

type Tab = 'hand' | 'foods' | 'quick';

/** The Food tab's "+" sheet (ROADMAP M2.17 #4): Hand portions, a Foods search (Recent/Favourites
 * when the search box is empty), or a bare Quick kcal/protein number. Each tab saves its own
 * `foodLogs` row directly and closes — there's no shared "pending entry" to juggle across tabs. */
export function AddMealSheet({ meal, onClose }: { meal: MealKey; onClose: () => void }) {
  const { t, settings } = useApp();
  const [tab, setTab] = useState<Tab>('hand');
  const [portions, setPortions] = useState(EMPTY_HAND_PORTIONS);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Food | null>(null);
  const [qty, setQty] = useState(1);
  const [foodsReady, setFoodsReady] = useState(false);
  const [quickKcal, setQuickKcal] = useState('');
  const [quickProtein, setQuickProtein] = useState('');
  const [scanning, setScanning] = useState(false);

  useEffect(() => { if (tab === 'foods') void ensureFoodsLoaded().then(() => setFoodsReady(true)); }, [tab]);

  const favorites = settings.favoriteFoodIds ?? [];
  // eslint-disable-next-line react-hooks/exhaustive-deps -- foodsReady gates when FOODS actually has data
  const results = useMemo(() => searchFoods(query), [query, foodsReady]);

  const addHand = async () => {
    const total = handPortionsTotal(portions, settings.sex);
    await save('foodLogs', {
      id: uid(), date: todayKey(), meal, kind: 'hand', label: t('handPortionsTitle'), qty: 1,
      kcal: total.kcal, protein: total.protein, carbs: total.carbs, fat: total.fat, foodId: null,
    } as FoodLog);
    onClose();
  };

  const addFood = async (food: Food, servings: number) => {
    await save('foodLogs', {
      id: uid(), date: todayKey(), meal, kind: 'food', label: food.name[settings.lang], qty: servings,
      kcal: Math.round(food.kcal * servings), protein: Math.round(food.protein * servings),
      carbs: Math.round(food.carbs * servings), fat: Math.round(food.fat * servings), foodId: food.id,
    } as FoodLog);
    onClose();
  };

  const addQuick = async () => {
    const kcal = Math.max(0, parseInt(quickKcal) || 0);
    const protein = Math.max(0, parseInt(quickProtein) || 0);
    if (!kcal && !protein) return;
    await save('foodLogs', {
      id: uid(), date: todayKey(), meal, kind: 'quick', label: t('quickAdd'), qty: 1,
      kcal, protein, carbs: 0, fat: 0, foodId: null,
    } as FoodLog);
    onClose();
  };

  const toggleFavorite = (id: string) => {
    const next = favorites.includes(id) ? favorites.filter((x) => x !== id) : [...favorites, id];
    void updateSettings({ favoriteFoodIds: next });
  };

  const foodRow = (food: Food) => (
    <li key={food.id}>
      <button className="li" style={{ width: '100%', border: 0, background: 'none', textAlign: 'left' }} onClick={() => { setPicked(food); setQty(1); }}>
        <span className="grow">
          <span className="name" style={{ display: 'block' }}>{food.name[settings.lang]}</span>
          <span className="tiny muted">{food.serving[settings.lang]} · {food.kcal} {t('kcal')}</span>
        </span>
        <button className="icon-btn" aria-label={t('favourites')} onClick={(e) => { e.stopPropagation(); toggleFavorite(food.id); }}>
          <Icon name="up" size={16} fill={favorites.includes(food.id) ? 'currentColor' : 'none'} />
        </button>
      </button>
    </li>
  );

  return (
    <Sheet onClose={onClose} label={t('addToMeal')}>
      <h2 className="h2" style={{ marginBottom: 12 }}>{t('addToMeal')}</h2>
      <div className="underline-tabs" role="tablist" style={{ marginBottom: 14 }}>
        {(['hand', 'foods', 'quick'] as Tab[]).map((v) => (
          <button key={v} role="tab" aria-selected={tab === v} onClick={() => { setTab(v); setPicked(null); }}>
            {t(v === 'hand' ? 'tabHand' : v === 'foods' ? 'tabFoods' : 'tabQuick')}
          </button>
        ))}
      </div>

      {tab === 'hand' && (
        <>
          <HandPortionFields portions={portions} onChange={setPortions} />
          <button className="btn" disabled={Object.values(portions).every((v) => v === 0)} onClick={() => void addHand()}>{t('save')}</button>
        </>
      )}

      {tab === 'foods' && !picked && (
        <>
          <div className="row" style={{ gap: 8, marginBottom: 10 }}>
            <label className="search" style={{ flex: 1 }}>
              <Icon name="search" size={18} />
              <input aria-label={t('searchFoods')} placeholder={t('searchFoods')} value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            {canScan() && (
              <button className="icon-btn" style={{ border: '1px solid var(--line)' }} aria-label={t('scanBarcode')} onClick={() => setScanning(true)}>
                <Icon name="camera" size={18} />
              </button>
            )}
          </div>
          {query.trim() ? (
            <ul className="list">
              {results.map(foodRow)}
              {!results.length && <p className="muted small" style={{ margin: '8px 0' }}>{t('noFoodsMatch')}</p>}
            </ul>
          ) : (
            <>
              {favorites.length > 0 && (
                <>
                  <b className="small" style={{ display: 'block', margin: '4px 0' }}>{t('favourites')}</b>
                  <ul className="list">{favorites.map((id) => foodById(id)).filter((f): f is Food => !!f).map(foodRow)}</ul>
                </>
              )}
              <RecentFoods onPick={(food) => { setPicked(food); setQty(1); }} toggleFavorite={toggleFavorite} favorites={favorites} />
            </>
          )}
        </>
      )}

      {tab === 'foods' && picked && (
        <>
          <p className="h2" style={{ marginBottom: 10 }}>{picked.name[settings.lang]}</p>
          <div className="row" style={{ gap: 10, marginBottom: 14 }}>
            <button className="icon-btn" style={{ border: '1px solid var(--line)' }} aria-label={`- ${t('servings')}`} onClick={() => setQty((q) => Math.max(0.5, +(q - 0.5).toFixed(1)))}>−</button>
            <b className="num" style={{ width: 40, textAlign: 'center' }}>{qty}</b>
            <button className="icon-btn" style={{ border: '1px solid var(--line)' }} aria-label={`+ ${t('servings')}`} onClick={() => setQty((q) => +(q + 0.5).toFixed(1))}>+</button>
            <span className="small muted">{t('servings')} ({picked.serving[settings.lang]})</span>
          </div>
          <div className="stats" style={{ margin: '0 0 16px' }}>
            <div><b style={{ fontSize: 24 }}>{Math.round(picked.kcal * qty)}</b><span>{t('kcal')}</span></div>
            <div><b style={{ fontSize: 24 }}>{Math.round(picked.protein * qty)} g</b><span>{t('protein')}</span></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button className="btn outline" onClick={() => setPicked(null)}>{t('cancel')}</button>
            <button className="btn" onClick={() => void addFood(picked, qty)}>{t('save')}</button>
          </div>
        </>
      )}

      {tab === 'quick' && (
        <>
          <label className="field">{t('kcalLabel')}<input inputMode="numeric" value={quickKcal} onChange={(e) => setQuickKcal(e.target.value)} /></label>
          <label className="field">{t('proteinLabel')}<input inputMode="numeric" value={quickProtein} onChange={(e) => setQuickProtein(e.target.value)} /></label>
          <button className="btn" style={{ marginTop: 10 }} disabled={!quickKcal && !quickProtein} onClick={() => void addQuick()}>{t('save')}</button>
        </>
      )}
      {scanning && <BarcodeScanSheet meal={meal} onClose={() => { setScanning(false); onClose(); }} />}
    </Sheet>
  );
}

/** Recent foods come from the user's own logging history, not a separate store — its own small
 * component since it needs a live `foodLogs` query, unlike the rest of this sheet (DB-free until Save). */
function RecentFoods({ onPick, toggleFavorite, favorites }: { onPick: (f: Food) => void; toggleFavorite: (id: string) => void; favorites: string[] }) {
  const { t, settings } = useApp();
  const logs = useLiveQuery(async () => alive(await db.foodLogs.toArray()), []);
  const recentIds = recentFoodIds(logs ?? []);
  const items = recentIds.map((id) => foodById(id)).filter((f): f is Food => !!f);
  if (!items.length) return null;
  return (
    <>
      <b className="small" style={{ display: 'block', margin: '4px 0' }}>{t('recent')}</b>
      <ul className="list">
        {items.map((food) => (
          <li key={food.id}>
            <button className="li" style={{ width: '100%', border: 0, background: 'none', textAlign: 'left' }} onClick={() => onPick(food)}>
              <span className="grow">
                <span className="name" style={{ display: 'block' }}>{food.name[settings.lang]}</span>
                <span className="tiny muted">{food.serving[settings.lang]} · {food.kcal} {t('kcal')}</span>
              </span>
              <button className="icon-btn" aria-label={t('favourites')} onClick={(e) => { e.stopPropagation(); toggleFavorite(food.id); }}>
                <Icon name="up" size={16} fill={favorites.includes(food.id) ? 'currentColor' : 'none'} />
              </button>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
