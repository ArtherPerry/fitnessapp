import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../lib/app';
import { db } from '../lib/db';
import { exName, thumbOf } from '../lib/exercises';
import { easeOutCubic } from '../lib/motion';
import type { Exercise } from '../lib/types';

const P: Record<string, string> = {
  today: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  plan: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  learn: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7',
  food: 'M6 3v8a3 3 0 0 0 6 0V3M9 3v18M17 3c-2 0-3 3-3 6s1 4 3 4v8',
  progress: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  close: 'M6 6l12 12M18 6 6 18', back: 'M15 6l-6 6 6 6', fwd: 'M9 6l6 6-6 6', arrow: 'M5 12h14M13 6l6 6-6 6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1.5-4 4.5-6 8-6s6.5 2 8 6',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5', check: 'M8.5 12.5l2.5 2.5 4.5-5M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  down: 'M12 5v14M6 13l6 6 6-6', swap: 'M4 7h13l-3-3M20 17H7l3 3', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  plus: 'M12 5v14M5 12h14', camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  play: 'M7 5l12 7-12 7z', pause: 'M7 5h3v14H7zM14 5h3v14h-3z', up: 'M12 19V5M6 11l6-6 6 6', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  flat: 'M5 12h14',
  calendar: 'M4 7a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 10h16M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01',
  flag: 'M6 21V4M6 4h12l-3 4 3 4H6',
  ruler: 'M4 16l8-8M13 3l8 8-13 13-8-8zM10 10l1.5 1.5M13 7l1.5 1.5M16 4l1.5 1.5',
  // Hand-portion steppers (ROADMAP M2.17 #2) — four fingers raised, cupped bowl, a fist, a thumb.
  handPalm: 'M9 11V6a1 1 0 1 1 2 0v4M11 10V4a1 1 0 1 1 2 0v6M13 10V5a1 1 0 1 1 2 0v5M15 11V8a1 1 0 1 1 2 0v4a5 5 0 0 1-5 5h-2a5 5 0 0 1-4-2l-2.5-3.5a1 1 0 0 1 1.6-1.2L7 14V7a1 1 0 1 1 2 0v4',
  handCup: 'M3 12c0 4.5 4 8 9 8s9-3.5 9-8M3 12a2 2 0 0 1 2-2c1 0 1.5.5 2 1M21 12a2 2 0 0 0-2-2c-1 0-1.5.5-2 1M8 9v3M16 9v3',
  handFist: 'M7 13V9a1 1 0 1 1 2 0v1M9 12V7a1 1 0 1 1 2 0v2M11 12V6a1 1 0 1 1 2 0v2M13 13V9a1 1 0 1 1 2 0v4a5 5 0 0 1-5 5 5 5 0 0 1-5-5v-1.5a1 1 0 0 1 2 0',
  handThumb: 'M7 11h3v10H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM10 11l2.5-6a1.8 1.8 0 0 1 3.4 1.2L15 11h4a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 21H10z',
};

export function Icon({ name, size = 22, stroke = 1.9, fill = 'none' }: { name: keyof typeof P | string; size?: number; stroke?: number; fill?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={fill === 'none' ? 'currentColor' : 'none'}
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[name] ?? ''} /></svg>
  );
}

export function TabBar() {
  const { t } = useApp();
  const tabs = [['/', 'today'], ['/plan', 'plan'], ['/learn', 'learn'], ['/food', 'food'], ['/progress', 'progress']] as const;
  return (
    <nav className="tabs" aria-label="Main">
      {tabs.map(([to, k]) => (
        <NavLink key={k} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
          <Icon name={k} size={24} /> <span>{t(k)}</span>
        </NavLink>
      ))}
    </nav>
  );
}

/** Thumbnail: the user's own photo if they added one, else the illustration, else the list number. */
export function Thumb({ ex, n, size = 48 }: { ex?: Exercise; n?: number; size?: number }) {
  const own = useOwnPhoto(ex?.id);
  const src = own ?? thumbOf(ex);
  const { settings } = useApp();
  if (!src) return <span className="thumb ph" style={{ width: size, height: size }} aria-hidden="true">{n ?? '·'}</span>;
  return <img className="thumb" src={src} alt="" style={{ width: size, height: size }} loading="lazy" title={exName(ex, settings.lang)} />;
}

export function useOwnPhoto(id?: string) {
  const row = useLiveQuery(() => (id ? db.media.get(id) : undefined), [id]);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!row) { setUrl(null); return; }
    const u = URL.createObjectURL(row.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [row]);
  return url;
}

/** Start and end poses alternating like a short animation; tap a pose to hold it. */
export function Demo({ ex, height = 300 }: { ex: Exercise; height?: number }) {
  const { t } = useApp();
  const own = useOwnPhoto(ex.id);
  const imgs = ex.images;
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    if (!playing || imgs.length < 2) return;
    const h = setInterval(() => setI((x) => (x + 1) % imgs.length), 1400);
    return () => clearInterval(h);
  }, [playing, imgs.length]);
  useEffect(() => { setI(0); setPlaying(true); }, [ex.id]);
  if (!imgs.length && !own) {
    return (
      <div className="media" style={{ height, alignItems: 'center', flexDirection: 'column', gap: 8, background: 'var(--soft)' }}>
        <Icon name="camera" size={32} />
        <span className="small muted" style={{ maxWidth: 260, textAlign: 'center' }}>{t('addPhoto')}</span>
      </div>
    );
  }
  const src = !imgs.length ? own! : imgs[i].src;
  return (
    <div className="media" style={{ height }}>
      <img src={src} alt={`${ex.name.en}, ${imgs[i]?.pose === 'peak' ? 'end position' : 'start position'}`} style={{ width: height, height }} />
      {imgs.length > 1 && (
        <>
          <div className="seg" style={{ position: 'absolute', left: 12, bottom: 12, background: '#fff', borderColor: '#fff' }}>
            <button aria-pressed={i === 0} onClick={() => { setI(0); setPlaying(false); }}>1 · {t('start')}</button>
            <button aria-pressed={i === 1} onClick={() => { setI(1); setPlaying(false); }}>2 · {t('bottom')}</button>
          </div>
          <button className="icon-btn" onClick={() => setPlaying((p) => !p)} aria-label={playing ? t('pause') : t('resume')}
            style={{ position: 'absolute', right: 12, bottom: 12, background: '#fff', borderRadius: 8 }}>
            <Icon name={playing ? 'pause' : 'play'} size={18} fill="#111" />
          </button>
        </>
      )}
    </div>
  );
}

export function Sheet({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => {
    sheetOpened();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => { window.removeEventListener('keydown', k); sheetClosed(); };
  }, [onClose]);
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}

type ToastState = { msg: string; action?: { label: string; onClick: () => void } };

/** Pure toast/sheet-open transitions (M1.8 #3) — a toast fired while any sheet is open is held
 * until every sheet has closed, instead of rendering on top of it; opening a sheet hides a toast
 * that's already showing, and closing the last one restores it. */
export type ToastQueueState = { sheetDepth: number; current: ToastState | null; queued: ToastState | null };
export const EMPTY_TOAST_QUEUE: ToastQueueState = { sheetDepth: 0, current: null, queued: null };
export const queueShowToast = (s: ToastQueueState, t: ToastState): ToastQueueState =>
  s.sheetDepth > 0 ? { ...s, queued: t } : { ...s, current: t, queued: null };
export const queueDismissToast = (s: ToastQueueState): ToastQueueState => ({ ...s, current: null, queued: null });
export const queueOpenSheet = (s: ToastQueueState): ToastQueueState =>
  s.sheetDepth > 0 ? { ...s, sheetDepth: s.sheetDepth + 1 } : { sheetDepth: 1, current: null, queued: s.current ?? s.queued };
export const queueCloseSheet = (s: ToastQueueState): ToastQueueState => {
  const sheetDepth = Math.max(0, s.sheetDepth - 1);
  return sheetDepth === 0 && s.queued ? { sheetDepth, current: s.queued, queued: null } : { ...s, sheetDepth };
};

let setQueue: (f: (s: ToastQueueState) => ToastQueueState) => void = () => {};
export const toast = (m: string) => setQueue((s) => queueShowToast(s, { msg: m }));
/** A toast with a button (e.g. Undo) stays up 10 s instead of 2.4 s (UI_DESIGN §3 Toast). */
export const toastAction = (m: string, action: { label: string; onClick: () => void }) => setQueue((s) => queueShowToast(s, { msg: m, action }));
/** Dismiss whatever toast is showing — e.g. the Undo toast once the summary shows; Undo isn't valid after that. */
export const dismissToast = () => setQueue(queueDismissToast);
const sheetOpened = () => setQueue(queueOpenSheet);
const sheetClosed = () => setQueue(queueCloseSheet);
/** How far above the viewport bottom the toast should sit — Player sets this so it never covers
 * its bottom action bar or (on the rest screen) the next-up card (M1.8 #3); null = the CSS default. */
let setClearance: (px: number | null) => void = () => {};
export const toastClearance = (px: number | null) => setClearance(px);

export function Toaster() {
  const [q, setQ] = useState<ToastQueueState>(EMPTY_TOAST_QUEUE);
  const [clearance, setClearanceState] = useState<number | null>(null);
  useEffect(() => { setQueue = setQ; setClearance = setClearanceState; }, []);
  useEffect(() => {
    if (!q.current) return;
    const h = window.setTimeout(() => setQ(queueDismissToast), q.current.action ? 10000 : 2400);
    return () => clearTimeout(h);
  }, [q.current]);
  if (!q.current) return null;
  const t = q.current;
  return (
    <div className="toast" role="status" style={{ display: 'flex', alignItems: 'center', gap: 14, ...(clearance != null ? { top: 'auto', bottom: clearance } : {}) }}>
      <span>{t.msg}</span>
      {t.action && (
        <button style={{ background: 'none', border: 0, color: '#fff', fontWeight: 700, textDecoration: 'underline', padding: 0 }}
          onClick={() => { t.action!.onClick(); setQ(queueDismissToast); }}>{t.action.label}</button>
      )}
    </div>
  );
}

/** Shown in place of a screen's `return null` while its first `useLiveQuery` is still loading
 * (UI_DESIGN §5 States: "never a blank screen"). `hero` adds a 190-high block below the title,
 * matching Today/Guide/Progress's picture; `rows` is the number of list-row placeholders. */
export function Skeleton({ container = 'page', hero = false, rows = 3 }: { container?: 'page' | 'shell'; hero?: boolean; rows?: number }) {
  return (
    <div className={container} aria-hidden="true">
      <div className="pad" style={{ paddingTop: 20, display: 'grid', gap: 10 }}>
        <div className="skel" style={{ width: 100, height: 13 }} />
        <div className="skel" style={{ width: 160, height: 30 }} />
      </div>
      {hero && <div className="skel" style={{ height: 190, margin: '14px 0 0', borderRadius: 0 }} />}
      <div className="pad" style={{ paddingTop: 16, display: 'grid', gap: 10 }}>
        {Array.from({ length: rows }, (_, i) => <div key={i} className="skel" style={{ height: 56 }} />)}
      </div>
    </div>
  );
}

/** Counts up from 0 to `to` over `ms` (UI_DESIGN §6: "Record on summary: count-up of the number,
 * 400 ms, no confetti"). Renders the final value immediately under reduced motion. */
export function CountUp({ to, ms = 400 }: { to: number; ms?: number }) {
  const [display, setDisplay] = useState(0);
  const reduced = useRef(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (reduced.current) { setDisplay(to); return; }
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      setDisplay(Math.round(to * easeOutCubic(t)));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return <>{display}</>;
}

export function Confirm({ text, yes, no, onYes, onNo }: { text: string; yes: string; no: string; onYes: () => void; onNo: () => void }) {
  return (
    <Sheet onClose={onNo} label={text}>
      <p style={{ margin: '0 0 16px', fontSize: 17, fontWeight: 600 }}>{text}</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <button className="btn outline" onClick={onNo}>{no}</button>
        <button className="btn" onClick={onYes}>{yes}</button>
      </div>
    </Sheet>
  );
}
