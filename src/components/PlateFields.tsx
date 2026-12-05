import { useApp } from '../lib/app';
import { plateMacros, type OilLevel, type PlateProtein, type PlateState, type VegStyle } from '../lib/food';
import type { Key } from '../lib/i18n';

const RICE_AMOUNTS = [0, 0.5, 1, 1.5, 2];
const PROTEINS: PlateProtein[] = ['chicken', 'pork', 'fish', 'mutton', 'beef', 'egg', 'tofu', 'beans'];
/** Shared with `AddMealSheet`'s saved-log label builder, so the chip text and the logged
 * description always agree. */
export const PROTEIN_LABEL: Record<PlateProtein, Key> = {
  chicken: 'plateChicken', pork: 'platePork', fish: 'plateFish', mutton: 'plateMutton',
  beef: 'plateBeef', egg: 'plateEgg', tofu: 'plateTofu', beans: 'plateBeans',
};
const OIL_LEVELS: OilLevel[] = ['light', 'normal', 'oily'];
export const OIL_LABEL: Record<OilLevel, Key> = { light: 'plateOilLight', normal: 'plateOilNormal', oily: 'plateOilOily' };

/** The "Plate" tab of the add-a-meal sheet (ROADMAP M2.18 #3) — a Myanmar curry-rice builder:
 * rice bowls, one curry protein with a piece/egg count and an oil level, and three independent
 * extras toggles. Controlled, like the old `HandPortionFields` it replaces: the parent owns
 * `plate` and does the actual saving. */
export function PlateFields({ plate, onChange }: { plate: PlateState; onChange: (p: PlateState) => void }) {
  const { t } = useApp();
  const total = plateMacros(plate);
  const countMax = plate.protein === 'egg' ? 3 : 4;
  const countUnit = plate.protein === 'egg' ? t('plateEggsUnit') : t('platePiecesUnit');

  return (
    <>
      <b className="small" style={{ display: 'block', margin: '4px 0' }}>{t('plateRiceLabel')} ({t('plateRiceBowls')})</b>
      <div className="chips" role="radiogroup" aria-label={t('plateRiceLabel')} style={{ marginBottom: 14 }}>
        {RICE_AMOUNTS.map((n) => (
          <button key={n} type="button" className="chip" aria-pressed={plate.riceBowls === n} onClick={() => onChange({ ...plate, riceBowls: n })}>{n}</button>
        ))}
      </div>

      <b className="small" style={{ display: 'block', margin: '4px 0' }}>{t('plateCurryTitle')}</b>
      <div className="chips" role="radiogroup" aria-label={t('plateCurryTitle')} style={{ marginBottom: 14 }}>
        {PROTEINS.map((p) => (
          <button key={p} type="button" className="chip" aria-pressed={plate.protein === p}
            onClick={() => onChange({ ...plate, protein: plate.protein === p ? null : p, proteinCount: 1 })}>
            {t(PROTEIN_LABEL[p])}
          </button>
        ))}
      </div>

      {plate.protein && (
        <>
          <div className="chips" role="radiogroup" aria-label={countUnit} style={{ marginBottom: 14 }}>
            {Array.from({ length: countMax }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" className="chip" aria-pressed={plate.proteinCount === n} onClick={() => onChange({ ...plate, proteinCount: n })}>
                {n} {countUnit}
              </button>
            ))}
          </div>

          <b className="small" style={{ display: 'block', margin: '4px 0' }}>{t('plateOilTitle')}</b>
          <div className="chips" role="radiogroup" aria-label={t('plateOilTitle')} style={{ marginBottom: 14 }}>
            {OIL_LEVELS.map((o) => (
              <button key={o} type="button" className="chip" aria-pressed={plate.oil === o} onClick={() => onChange({ ...plate, oil: o })}>{t(OIL_LABEL[o])}</button>
            ))}
          </div>
        </>
      )}

      <b className="small" style={{ display: 'block', margin: '4px 0' }}>{t('plateVegTitle')}</b>
      <div className="chips" role="radiogroup" aria-label={t('plateVegTitle')} style={{ marginBottom: 14 }}>
        {(['boiled', 'stir-fried'] as Exclude<VegStyle, 'none'>[]).map((v) => (
          <button key={v} type="button" className="chip" aria-pressed={plate.vegetables === v}
            onClick={() => onChange({ ...plate, vegetables: plate.vegetables === v ? 'none' : v })}>
            {t(v === 'boiled' ? 'plateVegBoiled' : 'plateVegStirFried')}
          </button>
        ))}
        <button type="button" className="chip" aria-pressed={plate.soup} onClick={() => onChange({ ...plate, soup: !plate.soup })}>{t('plateSoup')}</button>
        <button type="button" className="chip" aria-pressed={plate.friedSide} onClick={() => onChange({ ...plate, friedSide: !plate.friedSide })}>{t('plateFriedSide')}</button>
      </div>

      <div className="stats" style={{ margin: '16px 0' }}>
        <div><b style={{ fontSize: 24 }}>{total.kcal}</b><span>{t('kcal')}</span></div>
        <div><b style={{ fontSize: 24 }}>{total.protein} g</b><span>{t('protein')}</span></div>
      </div>
    </>
  );
}
