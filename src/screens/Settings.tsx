import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../lib/app';
import { alive, db, updateSettings } from '../lib/db';
import { getSupabase, lastSync, syncConfigured, syncNow } from '../lib/sync';
import { download, isStoragePersisted } from '../lib/device';
import {
  applyBackup, backupRowCount, buildBackup, daysSinceBackup, getLastBackupAt, isSupportedBackup, markBackedUp, shouldNudgeBackup, type BackupFile,
} from '../lib/backup';
import type { FoodPlan } from '../lib/types';
import { FoodPlanSheet } from '../components/FoodPlan';
import { CheckinSheet } from '../components/CheckinSheet';
import { ProfileSheet } from '../components/ProfileSheet';
import { InstallRow } from '../components/InstallPrompt';
import { checkForUpdatesNow } from '../lib/updates';
import { Confirm, Icon, toast } from '../components/ui';

export default function Settings() {
  const { t, settings } = useApp();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [user, setUser] = useState<string | null>(null);
  const [last, setLast] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [wipe, setWipe] = useState(false);
  const [foodOpen, setFoodOpen] = useState(false);
  const [measuring, setMeasuring] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [lastBackup, setLastBackup] = useState<number | null>(null);
  const [importFile, setImportFile] = useState<BackupFile | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const foodStatus = settings.food.mode === 'gym' ? t('foodPlanGym') : settings.food.mode === 'custom' ? t('foodPlanCustom') : t('foodPlanOffStatus');
  const saveFoodPlan = (plan: FoodPlan) => void updateSettings({ food: plan });
  const lastCheckin = useLiveQuery(async () => alive(await db.checkins.toArray()).sort((a, b) => a.date.localeCompare(b.date)).at(-1), []);

  useEffect(() => {
    void lastSync().then(setLast);
    void isStoragePersisted().then(setPersisted);
    void getLastBackupAt().then(setLastBackup);
    if (!syncConfigured) return;
    let unsubscribe: (() => void) | undefined;
    void getSupabase().then((supabase) => {
      if (!supabase) return;
      void supabase.auth.getUser().then(({ data }) => setUser(data.user?.email ?? null));
      const { data } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user?.email ?? null));
      unsubscribe = () => data.subscription.unsubscribe();
    });
    return () => unsubscribe?.();
  }, []);

  const runSync = async () => {
    setBusy(true);
    try { const r = await syncNow(); setLast(await lastSync()); toast(`↑${r.pushed} ↓${r.pulled}`); }
    catch (e) { toast(String((e as Error).message ?? e)); }
    finally { setBusy(false); }
  };
  const exportBackup = async () => {
    const file = await buildBackup();
    download(`firstrep-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(file, null, 1));
    await markBackedUp();
    setLastBackup(await getLastBackupAt());
  };
  const onImportFile = async (f?: File) => {
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      if (!isSupportedBackup(parsed)) { toast(t('importInvalid')); return; }
      setImportFile(parsed);
    } catch { toast(t('importInvalid')); }
  };
  const confirmImport = async () => {
    if (!importFile) return;
    const result = await applyBackup(importFile);
    setImportFile(null);
    toast(t('importDone', { n: result.reduce((a, r) => a + r.imported, 0) }));
  };
  const checkUpdates = async () => {
    setCheckingUpdate(true);
    const result = await checkForUpdatesNow();
    setCheckingUpdate(false);
    // 'found' needs no toast of its own here — onNeedRefresh already flipped the shared state this
    // check just confirmed, so the usual update banner shows on its own (ROADMAP M2.16 #4).
    if (result === 'upToDate') toast(t('upToDate'));
  };
  const seg = <T extends string>(val: T, opts: [T, string][], on: (v: T) => void) => (
    <div className="seg">{opts.map(([v, l]) => <button key={v} aria-pressed={val === v} onClick={() => on(v)}>{l}</button>)}</div>
  );

  return (
    <div className="shell">
      <div className="topbar"><button className="icon-btn" onClick={() => nav(-1)} aria-label={t('cancel')}><Icon name="back" /></button></div>
      <div className="pad" style={{ paddingBottom: 40 }}>
        <h1 className="h1" style={{ marginBottom: 16 }}>{t('settings')}</h1>
        <Row label={t('language')}>{seg(settings.lang, [['en', 'English'], ['my', 'မြန်မာ']], (v) => void updateSettings({ lang: v }))}</Row>
        <Row label={t('units')}>{seg(settings.unit, [['lb', 'lb'], ['kg', 'kg']], (v) => void updateSettings({ unit: v }))}</Row>
        <Row label={t('sound')}>{seg(settings.sound ? 'on' : 'off', [['on', t('on')], ['off', t('off')]], (v) => void updateSettings({ sound: v === 'on' }))}</Row>
        <Row label={t('foodPortionsOnly')}>{seg(settings.foodPortionsOnly ? 'on' : 'off', [['on', t('on')], ['off', t('off')]], (v) => void updateSettings({ foodPortionsOnly: v === 'on' }))}</Row>
        <button className="between" style={{ width: '100%', alignItems: 'center', padding: '10px 0', border: 0, borderBottom: '1px solid var(--line2)', background: 'none' }} onClick={() => setFoodOpen(true)}>
          <span>{t('foodPlanRow')}</span><span className="small muted">{foodStatus}</span>
        </button>
        <button className="between" style={{ width: '100%', alignItems: 'center', padding: '10px 0', border: 0, borderBottom: '1px solid var(--line2)', background: 'none' }} onClick={() => setMeasuring(true)}>
          <span>{t('bodyMeasurementsRow')}</span><Icon name="fwd" />
        </button>
        <button className="between" style={{ width: '100%', alignItems: 'center', padding: '10px 0', border: 0, borderBottom: '1px solid var(--line2)', background: 'none' }} onClick={() => setEditingProfile(true)}>
          <span>{t('profile')}</span><Icon name="fwd" />
        </button>

        <h2 className="h2" style={{ margin: '24px 0 8px' }}>{t('sync')}</h2>
        {!syncConfigured ? <p className="muted" style={{ margin: 0 }}>{t('syncOff')}</p> : user ? (
          <div style={{ display: 'grid', gap: 10 }}>
            <p style={{ margin: 0 }}>{t('signedInAs', { e: user })}</p>
            {last && <p className="small muted" style={{ margin: 0 }}>{t('lastSync', { t: new Date(last).toLocaleString() })}</p>}
            <div className="row">
              <button className="btn" style={{ width: 'auto' }} disabled={busy} onClick={() => void runSync()}>{t('syncNow')}</button>
              <button className="link" onClick={() => void getSupabase().then((supabase) => supabase?.auth.signOut())}>{t('signOut')}</button>
            </div>
          </div>
        ) : (
          <form onSubmit={async (e) => {
            e.preventDefault();
            const supabase = await getSupabase();
            const { error } = await supabase!.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
            toast(error ? error.message : t('linkSent'));
          }}>
            <label className="field">{t('email')}<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
            <button className="btn">{t('signIn')}</button>
          </form>
        )}

        <h2 className="h2" style={{ margin: '24px 0 8px' }}>{t('backup')}</h2>
        <div style={{ display: 'grid', gap: 10 }}>
          <button className="btn outline" onClick={() => void exportBackup()}>{t('exportBackup')}</button>
          <label className="btn outline" style={{ textAlign: 'center', cursor: 'pointer' }}>
            {t('importBackup')}
            <input type="file" accept="application/json" style={{ display: 'none' }} onChange={(e) => void onImportFile(e.target.files?.[0])} />
          </label>
          {!syncConfigured && shouldNudgeBackup(lastBackup, false, Date.now()) && (
            <p className="small muted" style={{ margin: 0 }}>
              {lastBackup == null ? t('lastBackupNever') : t('lastBackupDaysAgo', { n: daysSinceBackup(lastBackup, Date.now()) })}
            </p>
          )}
        </div>

        <h2 className="h2" style={{ margin: '24px 0 8px' }}>{t('about')}</h2>
        <InstallRow />
        <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
          <button className="btn quiet" style={{ width: '100%', color: 'var(--accent-ink)' }} onClick={() => setWipe(true)}>{t('resetAll')}</button>
        </div>
        {persisted != null && <p className="small muted" style={{ marginTop: 20, marginBottom: 0 }}>{persisted ? t('storageKept') : t('storageMayClear')}</p>}
        <p className="small muted" style={{ marginTop: 8 }}>{t('disclaimer')}</p>
        <p className="small muted"><a href="https://repdb.co" target="_blank" rel="noreferrer">{t('credit')}</a></p>
        <p className="tiny muted">FirstRep {__APP_VERSION__} · {__COMMIT__}</p>
        <button className="link" style={{ marginTop: 4 }} disabled={checkingUpdate} onClick={() => void checkUpdates()}>
          {checkingUpdate ? t('checkingForUpdates') : t('checkForUpdates')}
        </button>
      </div>
      {wipe && <Confirm text={t('resetAllQ')} yes={t('del')} no={t('cancel')} onNo={() => setWipe(false)}
        onYes={async () => { await db.delete(); location.hash = '#/'; location.reload(); }} />}
      {importFile && (
        <Confirm text={t('importBackupQ', { n: backupRowCount(importFile), d: new Date(importFile.exportedAt).toLocaleDateString() })}
          yes={t('importBackup')} no={t('cancel')} onNo={() => setImportFile(null)} onYes={() => void confirmImport()} />
      )}
      {foodOpen && <FoodPlanSheet current={settings.food} onClose={() => setFoodOpen(false)} onSave={saveFoodPlan} onOff={() => saveFoodPlan({ mode: 'off', targets: settings.food.targets, meals: settings.food.meals })} />}
      {measuring && <CheckinSheet onClose={() => setMeasuring(false)} last={lastCheckin} />}
      {editingProfile && <ProfileSheet onClose={() => setEditingProfile(false)} />}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="between" style={{ alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--line2)' }}><span>{label}</span>{children}</div>;
}
