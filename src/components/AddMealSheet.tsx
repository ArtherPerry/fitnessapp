import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../lib/app';
import { alive, db, save, todayKey, uid, updateSettings } from '../lib/db';
import { EMPTY_PLATE, plateMacros, recentFoodIds, type PlateState } from '../lib/food';
import { canScanBarcode } from '../lib/barcode';
import { ensureFoodsLoaded, FOOD_CATEGORIES, FOODS, foodById, foodsByCategory, searchFoods, type FoodCategory } from '../lib/foods';
import type { Food } from '../data/foods';
import type { FoodLog, MealKey } from '../lib/types';
import type { Key } from '../lib/i18n';
import { OIL_LABEL, PlateFields, PROTEIN_LABEL } from './PlateFields';
import { BarcodeScanSheet } from './BarcodeScanSheet';
import { Icon, Sheet } from './ui';

const canScan = () =>
  typeof navigator !== 'undefined' &&
  canScanBarcode({ userAgent: navigator.userAgent, hasBarcodeDetector: typeof window !== 'undefined' && 'BarcodeDetector' in window, online: navigator.onLine });

/** Preset serving amounts (ROADMAP M2.18 #2) — a short, tappable list instead of a free +/- 0.5
 * stepper that could wander arbitrarily high. */
const SERVING_AMOUNTS = [0.5, 1, 1.5, 2, 3];
const CATEGORY_LABEL: Record<FoodCategory, Key> = {
  'rice-curry': 'catRiceCurry', noodles: 'catNoodles', 'tea-shop': 'catTeaShop',
  'snacks-sweets': 'catSnacksSweets', drinks: 'catDrinks', fruit: 'catFruit', basics: 'catBasics',
};

type Tab = 'plate' | 'foods' | 'quick';

/** Rice + curry + oil + extras, as "Rice + chicken curry (2 pcs), normal oil" (ROADMAP M2.18 #3)
 * — plain string building, not worth a pure-function test of its own (unlike `plateMacros`): it's
 * UI copy assembly, not nutrition logic. */
function plateLabel(plate: PlateState, t: (k: Key, vars?: Record<string, string | number>) => string): string {
  const parts: string[] = [];
  if (plate.riceBowls > 0) parts.push(t('plateRiceLabel'));
  if (plate.protein) {
    const unit = plate.protein === 'egg' ? t('plateEggsUnit') : t('platePiecesUnit');
    parts.push(`${t(PROTEIN_LABEL[plate.protein])} ${t('plateCurryWord')} (${plate.proteinCount} ${unit})`);
  }
  if (plate.vegetables !== 'none') parts.push(t(plate.vegetables === 'boiled' ? 'plateVegBoiledLabel' : 'plateVegStirFriedLabel'));
  if (plate.soup) parts.push(t('plateSoup'));
  if (plate.friedSide) parts.push(t('plateFriedSide'));
  let label = parts.join(' + ');
  if (plate.protein) label += `, ${t(OIL_LABEL[plate.oil])} ${t('plateOilWord')}`;
  return label || t('tabPlate');
}

/** The Food tab's "+" sheet (ROADMAP M2.17 #4, M2.18 #2/#3): a Myanmar curry-rice Plate builder
 * (default for lunch/dinner), a Foods search/browse (Recent, Favourites and category chips when
 * the search box is empty), or a bare Quick kcal/protein number. Each tab saves its own
 * `foodLogs` row directly and closes — there's no shared "pending entry" to juggle across tabs. */
export function AddMealSheet({ meal, onClose }: { meal: MealKey; onClose: () => void }) {
  const { t, settings } = useApp();
  const [tab, setTab] = useState<Tab>(meal === 'lunch' || meal === 'dinner' ? 'plate' : 'foods');
  const [plate, setPlate] = useState<PlateState>(EMPTY_PLATE);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FoodCategory | null>(null);
  const [picked, setPicked] = useState<Food | null>(null);
  const [qty, setQty] = useState(1);
  const [foodsReady, setFoodsReady] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickKcal, setQuickKcal] = useState('');
  const [quickProtein, setQuickProtein] = useState('');
  const [scanning, setScanning] = useState(false);

  useEffect(() => { if (tab === 'foods') void ensureFoodsLoaded().then(() => setFoodsReady(true)); }, [tab]);

  const favorites = settings.favoriteFoodIds ?? [];
  // eslint-disable-next-line react-hooks/exhaustive-deps -- foodsReady gates when FOODS actually has data
  const results = useMemo(() => searchFoods(query), [query, foodsReady]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- foodsReady gates when FOODS actually has data
  const categoryResults = useMemo(() => (category ? foodsByCategory(FOODS, category) : []), [category, foodsReady]);

  const addPlate = async () => {
    const total = plateMacros(plate);
    await save('foodLogs', {
      id: uid(), date: todayKey(), meal, kind: 'plate', label: plateLabel(plate, t), qty: 1,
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
      id: uid(), date: todayKey(), meal, kind: 'quick', label: quickName.trim() || t('quickAdd'), qty: 1,
      kcal, protein, carbs: 0, fat: 0, foodId: null,
    } as FoodLog);
    onClose();
  };

  const toggleFavorite = (id: string) => {
    const next = favorites.includes(id) ? favorites.filter((x) => x !== id) : [...favorites, id];
    void updateSettings({ favoriteFoodIds: next });
  };

  const pick = (food: Food) => { setPicked(food); setQty(1); };

  return (
    <Sheet onClose={onClose} label={t('addToMeal')}>
      <h2 className="h2" style={{ marginBottom: 12 }}>{t('addToMeal')}</h2>
      <div className="underline-tabs" role="tablist" style={{ marginBottom: 14 }}>
        {(['plate', 'foods', 'quick'] as Tab[]).map((v) => (
          <button key={v} role="tab" aria-selected={tab === v} onClick={() => { setTab(v); setPicked(null); }}>
            {t(v === 'plate' ? 'tabPlate' : v === 'foods' ? 'tabFoods' : 'tabQuick')}
          </button>
        ))}
      </div>

      {tab === 'plate' && (
        <>
          <PlateFields plate={plate} onChange={setPlate} />
          <button className="btn" disabled={plate.riceBowls === 0 && !plate.protein && plate.vegetables === 'none' && !plate.soup && !plate.friedSide} onClick={() => void addPlate()}>{t('save')}</button>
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
              {results.map((f) => <FoodRow key={f.id} food={f} lang={settings.lang} t={t} isFavorite={favorites.includes(f.id)} onToggleFavorite={toggleFavorite} onPick={pick} />)}
              {!results.length && <p className="muted small" style={{ margin: '8px 0' }}>{t('noFoodsMatch')}</p>}
            </ul>
          ) : (
            <>
              {favorites.length > 0 && (
                <>
                  <b className="small" style={{ display: 'block', margin: '4px 0' }}>{t('favourites')}</b>
                  <ul className="list">
                    {favorites.map((id) => foodById(id)).filter((f): f is Food => !!f)
                      .map((f) => <FoodRow key={f.id} food={f} lang={settings.lang} t={t} isFavorite onToggleFavorite={toggleFavorite} onPick={pick} />)}
                  </ul>
                </>
              )}
              <RecentFoods onPick={pick} toggleFavorite={toggleFavorite} favorites={favorites} />
              <div className="chips" role="radiogroup" aria-label={t('tabFoods')} style={{ margin: '10px 0' }}>
                {FOOD_CATEGORIES.map((c) => (
                  <button key={c} type="button" className="chip" aria-pressed={category === c} onClick={() => setCategory(category === c ? null : c)}>
                    {t(CATEGORY_LABEL[c])}
                  </button>
                ))}
              </div>
              {category && (
                <ul className="list">
                  {categoryResults.map((f) => <FoodRow key={f.id} food={f} lang={settings.lang} t={t} isFavorite={favorites.includes(f.id)} onToggleFavorite={toggleFavorite} onPick={pick} />)}
                </ul>
              )}
            </>
          )}
        </>
      )}

      {tab === 'foods' && picked && (
        <>
          <p className="h2" style={{ marginBottom: 10 }}>{picked.name[settings.lang]}</p>
          <div className="chips" role="radiogroup" aria-label={t('servings')} style={{ marginBottom: 14 }}>
            {SERVING_AMOUNTS.map((a) => (
              <button key={a} type="button" className="chip" aria-pressed={qty === a} onClick={() => setQty(a)}>{a}</button>
            ))}
          </div>
          <div className="stats" style={{ margin: '0 0 16px' }}>
            <div><b style={{ fontSize: 24 }}>{Math.round(picked.kcal * qty)}</b><span>{t('kcal')}</span></div>
            <div><b style={{ fontSize: 24 }}>{Math.round(picked.protein * qty)} g</b><span>{t('protein')}</span></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button className="btn outline" onClick={() => setPicked(null)}>{t('cancel')}</button>
            <button className="btn" onClick={() => void addFood(picked, qty)}>{t('add')}</button>
          </div>
        </>
      )}

      {tab === 'quick' && (
        <>
          <label className="field">{t('quickNameLabel')}<input value={quickName} onChange={(e) => setQuickName(e.target.value)} /></label>
          <label className="field">{t('kcalLabel')}<input inputMode="numeric" value={quickKcal} onChange={(e) => setQuickKcal(e.target.value)} /></label>
          <label className="field">{t('proteinLabel')}<input inputMode="numeric" value={quickProtein} onChange={(e) => setQuickProtein(e.target.value)} /></label>
          <button className="btn" style={{ marginTop: 10 }} disabled={!quickKcal && !quickProtein} onClick={() => void addQuick()}>{t('save')}</button>
        </>
      )}
      {scanning && <BarcodeScanSheet meal={meal} onClose={() => { setScanning(false); onClose(); }} />}
    </Sheet>
  );
}

/** One food row shared by search results, Favourites, Recent and the category browse lists
 * (ROADMAP M2.18 #2) — a clear "+ Add" button alongside the favourite star, not just an implicit
 * whole-row tap, though the row itself is also still tappable for a bigger, forgiving target. */
function FoodRow({ food, lang, t, isFavorite, onToggleFavorite, onPick }: {
  food: Food; lang: 'en' | 'my'; t: (k: Key, vars?: Record<string, string | number>) => string;
  isFavorite: boolean; onToggleFavorite: (id: string) => void; onPick: (f: Food) => void;
}) {
  return (
    <li className="li">
      <button type="button" className="grow" style={{ border: 0, background: 'none', textAlign: 'left', padding: 0, display: 'flex', flexDirection: 'column' }} onClick={() => onPick(food)}>
        <span className="name">{food.name[lang]}</span>
        <span className="tiny muted">{food.serving[lang]} · {food.kcal} {t('kcal')}</span>
      </button>
      <button className="icon-btn" aria-label={t('favourites')} onClick={() => onToggleFavorite(food.id)}>
        <Icon name="up" size={16} fill={isFavorite ? 'currentColor' : 'none'} />
      </button>
      <button className="btn quiet" style={{ width: 'auto', minHeight: 44, padding: '0 14px', gap: 4 }} onClick={() => onPick(food)}>
        <Icon name="plus" size={14} /> {t('add')}
      </button>
    </li>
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
        {items.map((food) => <FoodRow key={food.id} food={food} lang={settings.lang} t={t} isFavorite={favorites.includes(food.id)} onToggleFavorite={toggleFavorite} onPick={onPick} />)}
      </ul>
    </>
  );
}
