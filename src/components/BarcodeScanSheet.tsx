import { useEffect, useRef, useState } from 'react';
import { useApp } from '../lib/app';
import { fetchProductByBarcode, scaleProductMacros, type ScannedProduct } from '../lib/barcode';
import { cacheProduct, cachedProduct, save, todayKey, uid } from '../lib/db';
import type { FoodLog, MealKey } from '../lib/types';
import { Sheet } from './ui';

type BarcodeDetectorLike = { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type BarcodeDetectorCtor = new (opts: { formats: string[] }) => BarcodeDetectorLike;

type Status = 'scanning' | 'looking-up' | 'not-found' | 'found';

/** Scan a barcode with the camera (ROADMAP M2.17 #8), look it up (cache first, then Open Food
 * Facts), and log the grams entered. Only ever opened from behind `canScanBarcode()`, so by the
 * time this mounts the camera + `BarcodeDetector` are assumed to exist — no feature-detect here. */
export function BarcodeScanSheet({ meal, onClose }: { meal: MealKey; onClose: () => void }) {
  const { t } = useApp();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<Status>('scanning');
  const [product, setProduct] = useState<ScannedProduct | null>(null);
  const [grams, setGrams] = useState(100);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;

    const lookup = async (barcode: string) => {
      setStatus('looking-up');
      const cached = await cachedProduct(barcode);
      const found = cached ?? (await fetchProductByBarcode(barcode));
      if (found) {
        if (!cached) await cacheProduct(found);
        setProduct(found);
        setStatus('found');
      } else {
        setStatus('not-found');
      }
    };

    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      } catch {
        setStatus('not-found');
        return;
      }
      if (stopped) { stream.getTracks().forEach((tr) => tr.stop()); return; }
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const Detector = (window as unknown as { BarcodeDetector: BarcodeDetectorCtor }).BarcodeDetector;
      const detector = new Detector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
      const tick = () => {
        if (stopped || !videoRef.current) return;
        void detector.detect(videoRef.current).then((codes) => {
          if (stopped) return;
          if (codes[0]) {
            stopped = true;
            stream?.getTracks().forEach((tr) => tr.stop());
            void lookup(codes[0].rawValue);
          } else {
            raf = requestAnimationFrame(tick);
          }
        }).catch(() => { raf = requestAnimationFrame(tick); });
      };
      raf = requestAnimationFrame(tick);
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const addProduct = async () => {
    if (!product) return;
    const macros = scaleProductMacros(product, grams);
    await save('foodLogs', {
      id: uid(), date: todayKey(), meal, kind: 'barcode', label: product.name || t('barcodeUnknownProduct'), qty: grams,
      kcal: macros.kcal, protein: macros.protein, carbs: macros.carbs, fat: macros.fat, foodId: product.barcode,
    } as FoodLog);
    onClose();
  };

  return (
    <Sheet onClose={onClose} label={t('scanBarcode')}>
      <h2 className="h2" style={{ marginBottom: 12 }}>{t('scanBarcode')}</h2>

      {status === 'scanning' && (
        <>
          <video ref={videoRef} playsInline muted style={{ width: '100%', aspectRatio: '4/3', borderRadius: 10, background: 'var(--soft)', objectFit: 'cover' }} />
          <p className="small muted" style={{ margin: '10px 0 0' }}>{t('scanBarcodeHint')}</p>
        </>
      )}

      {status === 'looking-up' && <p className="muted">{t('lookingUp')}</p>}

      {status === 'not-found' && (
        <>
          <p className="muted" style={{ marginBottom: 14 }}>{t('barcodeNotFound')}</p>
          <button className="btn outline" onClick={onClose}>{t('cancel')}</button>
        </>
      )}

      {status === 'found' && product && (
        <>
          <p className="h2" style={{ marginBottom: 10 }}>{product.name || t('barcodeUnknownProduct')}</p>
          <div className="row" style={{ gap: 10, marginBottom: 14 }}>
            <button className="icon-btn" style={{ border: '1px solid var(--line)' }} aria-label={`- ${t('gramsLabel')}`} onClick={() => setGrams((g) => Math.max(0, g - 10))}>−</button>
            <b className="num" style={{ width: 60, textAlign: 'center' }}>{grams} g</b>
            <button className="icon-btn" style={{ border: '1px solid var(--line)' }} aria-label={`+ ${t('gramsLabel')}`} onClick={() => setGrams((g) => g + 10)}>+</button>
          </div>
          <div className="stats" style={{ margin: '0 0 10px' }}>
            <div><b style={{ fontSize: 24 }}>{scaleProductMacros(product, grams).kcal}</b><span>{t('kcal')}</span></div>
            <div><b style={{ fontSize: 24 }}>{scaleProductMacros(product, grams).protein} g</b><span>{t('protein')}</span></div>
          </div>
          <p className="tiny muted" style={{ margin: '0 0 14px' }}>{t('offCredit')}</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button className="btn outline" onClick={onClose}>{t('cancel')}</button>
            <button className="btn" onClick={() => void addProduct()}>{t('save')}</button>
          </div>
        </>
      )}
    </Sheet>
  );
}
