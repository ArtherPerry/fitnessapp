import { useApp } from '../lib/app';
import { useDaily } from '../lib/hooks';
import { save } from '../lib/db';
import { MEALS, PORTIONS } from '../data/template';

export default function Food() {
  const { t, settings } = useApp();
  const lang = settings.lang;
  const daily = useDaily();
  if (!daily) return null;
  const tg = settings.targets;
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  const nextIdx = MEALS.findIndex((m) => Number(m.time.slice(0, 2)) + Number(m.time.slice(3)) / 60 > hour);
  const toggle = (i: number) => save('daily', { ...daily, portions: daily.portions.includes(i) ? daily.portions.filter((x) => x !== i) : [...daily.portions, i] });
  const setWater = (n: number) => save('daily', { ...daily, water: daily.water === n ? n - 1 : n });

  const group = (g: 'protein' | 'carbs' | 'fat', title: string) => {
    const rows = PORTIONS.map((p, i) => ({ p, i })).filter((x) => x.p.group === g);
    return (
      <section className="section">
        <div className="between"><h2 className="h2">{title}</h2><span className="small muted">{t('ticked', { n: rows.filter((r) => daily.portions.includes(r.i)).length, m: rows.length })}</span></div>
        {rows.map(({ p, i }) => (
          <label key={i} className="chk">
            <input type="checkbox" checked={daily.portions.includes(i)} onChange={() => void toggle(i)} />
            <span className="grow" style={{ fontSize: 15 }}>{p.name[lang]}</span>
            <span className="small" style={{ whiteSpace: 'nowrap' }}>{p.qty[lang]}</span>
          </label>
        ))}
      </section>
    );
  };

  return (
    <div className="page">
      <header className="pad" style={{ paddingTop: 20 }}>
        <h1 className="h1">{t('food')}</h1>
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
        {MEALS.map((m, k) => (
          <div key={m.key} className="row" style={{ padding: '7px 0', borderBottom: '1px solid var(--line2)', color: k < nextIdx || nextIdx < 0 ? 'var(--ink3)' : undefined }}>
            <span className="num" style={{ width: 48, fontSize: 16, color: k === nextIdx ? 'var(--accent-ink)' : undefined }}>{m.time}</span>
            <span style={{ flex: 1, fontSize: 15, fontWeight: k === nextIdx ? 700 : 400 }}>{t(m.key)}</span>
            <span className="small">{m.kcal} {t('kcal')}{m.protein ? ` · ${m.protein} g` : ''}</span>
          </div>
        ))}
        <p className="small muted" style={{ margin: '8px 0 0' }}>{t('lateTip')}</p>
      </section>

      {group('protein', t('proteinToday'))}
      {group('carbs', t('carbsToday'))}
      {group('fat', t('fatToday'))}

      <section className="section">
        <h2 className="h2">{t('avoid')}</h2>
        <p style={{ margin: '4px 0 0' }}>{t('avoidList')}</p>
      </section>
    </div>
  );
}
