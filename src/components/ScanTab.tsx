import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  Check,
  Flashlight,
  FlashlightOff,
  ImagePlus,
  Info,
  Keyboard,
  PackagePlus,
  Plus,
  RefreshCw,
  ScanBarcode,
  SwitchCamera,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Product } from '../types';
import { playScanFeedback } from '../utils/audio';
import { formatINR } from '../utils/format';
import { getTranslations } from '../utils/i18n';

type ScanMode = 'billing' | 'restock';

interface TorchControl {
  isSupported: () => boolean;
  apply: (value: boolean) => Promise<void>;
}

interface ExtendedCapabilities {
  focusMode?: string[];
  zoom?: { min: number; max: number; step?: number };
}

interface NativeBarcodeResult {
  rawValue?: string;
}

interface NativeBarcodeDetector {
  detect: (source: ImageBitmapSource) => Promise<NativeBarcodeResult[]>;
}

interface CameraOption {
  id: string;
  label: string;
}

const NATIVE_FORMATS = [
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'code_93',
  'itf',
  'qr_code',
];

function createNativeBarcodeDetector(): NativeBarcodeDetector | null {
  try {
    const win = window as unknown as {
      BarcodeDetector?: new (opts: { formats: string[] }) => NativeBarcodeDetector;
    };
    if (!win.BarcodeDetector) return null;
    return new win.BarcodeDetector({ formats: NATIVE_FORMATS });
  } catch {
    return null;
  }
}

function getTorchControl(scanner: Html5Qrcode | null): TorchControl | null {
  if (!scanner) return null;
  try {
    const raw = scanner as unknown as {
      getRunningTrackCameraCapabilities?: () => {
        torchFeature?: () => TorchControl;
      };
    };
    const torch = raw.getRunningTrackCameraCapabilities?.()?.torchFeature?.();
    return torch && typeof torch.isSupported === 'function' ? torch : null;
  } catch {
    return null;
  }
}

function getActiveVideoElement(): HTMLVideoElement | null {
  return document.querySelector('#kirana-qr-reader video') as HTMLVideoElement | null;
}

function getActiveVideoTrack(): MediaStreamTrack | null {
  const video = getActiveVideoElement();
  const stream = video?.srcObject as MediaStream | null;
  return stream?.getVideoTracks()?.[0] ?? null;
}

export const ScanTab: React.FC = () => {
  const {
    products,
    settings,
    addToCart,
    upsertProduct,
    adjustStock,
    setExactStock,
    addToast,
  } = useStore();
  const t = getTranslations(settings.language);

  const [mode, setMode] = useState<ScanMode>('billing');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [zoomSupported, setZoomSupported] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [zoomMax, setZoomMax] = useState(2);
  const [rearCameras, setRearCameras] = useState<CameraOption[]>([]);
  const [cameraIndex, setCameraIndex] = useState(0);
  const [manualBarcode, setManualBarcode] = useState('');
  const [cameraRetryNonce, setCameraRetryNonce] = useState(0);

  // Inline quick-add sheet for unknown barcodes
  const [newProductBarcode, setNewProductBarcode] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newStock, setNewStock] = useState('12');
  const [newLowAlert, setNewLowAlert] = useState(String(settings.defaultLowStockAlert));

  // Restock sheet for scanned product in Stock Check / Restock mode
  const [restockBarcode, setRestockBarcode] = useState<string | null>(null);
  const [customRestockQty, setCustomRestockQty] = useState('');

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const modeRef = useRef<ScanMode>(mode);
  const productsRef = useRef<Product[]>(products);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  const handleDetectedBarcode = useCallback(
    (rawCode: string, bypassCooldown = false) => {
      const code = rawCode.trim();
      if (!code) return;

      const now = Date.now();
      if (
        !bypassCooldown &&
        lastScanRef.current.code === code &&
        now - lastScanRef.current.at < 1200
      ) {
        return;
      }
      lastScanRef.current = { code, at: now };
      playScanFeedback();

      const existing = productsRef.current.find((p) => p.barcode === code);

      if (modeRef.current === 'billing') {
        if (existing) {
          addToCart({
            barcode: existing.barcode,
            name: existing.name,
            price: existing.price,
            qty: 1,
          });
          addToast(`+1 ${existing.name} (${formatINR(existing.price)})`, 'success');
        } else {
          setNewProductBarcode(code);
          setNewName('');
          setNewPrice('');
          setNewStock('12');
          setNewLowAlert(String(settings.defaultLowStockAlert));
        }
      } else {
        if (existing) {
          setRestockBarcode(existing.barcode);
          setCustomRestockQty('');
        } else {
          setNewProductBarcode(code);
          setNewName('');
          setNewPrice('');
          setNewStock('12');
          setNewLowAlert(String(settings.defaultLowStockAlert));
        }
      }
    },
    [addToast, addToCart, settings.defaultLowStockAlert]
  );

  const applyCameraFocusAndZoom = useCallback(async (targetZoom?: number) => {
    const track = getActiveVideoTrack();
    if (!track || typeof track.getCapabilities !== 'function') return;
    try {
      const caps = track.getCapabilities() as unknown as ExtendedCapabilities;
      const advanced: Record<string, unknown> = {};
      if (caps.focusMode?.includes('continuous')) {
        advanced.focusMode = 'continuous';
      }
      if (caps.zoom && targetZoom !== undefined) {
        const clamped = Math.min(caps.zoom.max, Math.max(caps.zoom.min, targetZoom));
        advanced.zoom = clamped;
      }
      if (Object.keys(advanced).length > 0) {
        await track.applyConstraints({ advanced: [advanced as MediaTrackConstraintSet] });
      }
    } catch {
      // Ignore unsupported track constraints
    }
  }, []);

  // Discover rear camera lenses (Samsung/Android phones often expose multiple back lenses)
  useEffect(() => {
    let active = true;
    Html5Qrcode.getCameras()
      .then((devices) => {
        if (!active || !devices.length) return;
        const back = devices.filter((d) => /back|rear|environment/i.test(d.label));
        const list = back.length > 0 ? back : devices;
        setRearCameras(list.map((d) => ({ id: d.id, label: d.label })));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    let nativeLoopId: number | null = null;
    const readerId = 'kirana-qr-reader';

    const startScanner = async () => {
      setCameraError(null);
      setTorchSupported(false);
      setTorchOn(false);
      setZoomSupported(false);
      setZoomed(false);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        if (mounted) {
          setCameraError(t.scan.cameraUnavailable);
          setCameraActive(false);
        }
        return;
      }

      try {
        const scanner = new Html5Qrcode(readerId, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.CODE_93,
            Html5QrcodeSupportedFormats.ITF,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
          useBarCodeDetectorIfSupported: true,
          verbose: false,
        });

        scannerRef.current = scanner;

        const selectedCamera = rearCameras[cameraIndex];
        const cameraConfig: string | MediaTrackConstraints = selectedCamera
          ? selectedCamera.id
          : { facingMode: 'environment' };

        // Full-frame HD scan (no qrbox cropping -> sharper 1D barcode decoding + no double mask)
        await scanner.start(
          cameraConfig,
          {
            fps: 15,
            disableFlip: false,
            videoConstraints: selectedCamera
              ? {
                  deviceId: { exact: selectedCamera.id },
                  width: { ideal: 1920 },
                  height: { ideal: 1080 },
                }
              : {
                  facingMode: { ideal: 'environment' },
                  width: { ideal: 1920 },
                  height: { ideal: 1080 },
                },
          },
          (decodedText) => {
            handleDetectedBarcode(decodedText, false);
          },
          () => {
            // Ignore per-frame scan misses
          }
        );

        if (!mounted) {
          if (scanner.isScanning) {
            await scanner.stop().catch(() => undefined);
          }
          scanner.clear();
          return;
        }

        setCameraActive(true);

        const torch = getTorchControl(scanner);
        if (torch && torch.isSupported()) {
          setTorchSupported(true);
        }

        // Direct full-res native Android BarcodeDetector loop (reads fine 1D barcodes much faster)
        const nativeDetector = createNativeBarcodeDetector();
        if (nativeDetector) {
          let busy = false;
          nativeLoopId = window.setInterval(() => {
            if (!mounted || busy) return;
            const video = getActiveVideoElement();
            if (!video || video.readyState < 2) return;
            busy = true;
            nativeDetector
              .detect(video)
              .then((codes) => {
                const first = codes.find((c) => c.rawValue && c.rawValue.trim().length > 0);
                if (first?.rawValue && mounted) {
                  handleDetectedBarcode(first.rawValue, false);
                }
              })
              .catch(() => undefined)
              .finally(() => {
                busy = false;
              });
          }, 140);
        }

        // Enable continuous autofocus and detect zoom support
        window.setTimeout(() => {
          if (!mounted) return;
          const track = getActiveVideoTrack();
          if (track && typeof track.getCapabilities === 'function') {
            const caps = track.getCapabilities() as unknown as ExtendedCapabilities;
            if (caps.zoom && caps.zoom.max >= 1.5) {
              setZoomSupported(true);
              setZoomMax(Math.min(2.5, caps.zoom.max));
            }
          }
          void applyCameraFocusAndZoom();
        }, 350);
      } catch (err) {
        if (mounted) {
          const msg = err instanceof Error ? err.message : t.scan.cameraUnavailable;
          setCameraError(msg || t.scan.cameraUnavailable);
          setCameraActive(false);
        }
      }
    };

    void startScanner();

    return () => {
      mounted = false;
      if (nativeLoopId !== null) {
        window.clearInterval(nativeLoopId);
      }
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (scanner) {
        const stopAndClear = async () => {
          try {
            if (scanner.isScanning) {
              await scanner.stop();
            }
          } catch {
            // Ignore stop errors on rapid tab switch
          }
          try {
            scanner.clear();
          } catch {
            // Ignore clear errors
          }
        };
        void stopAndClear();
      }
    };
  }, [
    applyCameraFocusAndZoom,
    cameraIndex,
    cameraRetryNonce,
    handleDetectedBarcode,
    rearCameras,
    t.scan.cameraUnavailable,
  ]);

  const handleToggleTorch = async () => {
    const torch = getTorchControl(scannerRef.current);
    if (!torch || !torch.isSupported()) return;
    try {
      const next = !torchOn;
      await torch.apply(next);
      setTorchOn(next);
    } catch {
      addToast('Flashlight unavailable on this camera', 'warning');
    }
  };

  const handleToggleZoom = async () => {
    const next = !zoomed;
    await applyCameraFocusAndZoom(next ? zoomMax : 1);
    setZoomed(next);
  };

  const handleSwitchLens = () => {
    if (rearCameras.length < 2) return;
    const nextIdx = (cameraIndex + 1) % rearCameras.length;
    setCameraIndex(nextIdx);
    addToast(`Switching to Rear Lens ${nextIdx + 1}/${rearCameras.length}`, 'info');
  };

  const handleTapRefocus = async () => {
    const track = getActiveVideoTrack();
    if (!track || typeof track.getCapabilities !== 'function') return;
    try {
      const caps = track.getCapabilities() as unknown as ExtendedCapabilities;
      if (caps.focusMode?.includes('single-shot')) {
        await track.applyConstraints({
          advanced: [{ focusMode: 'single-shot' } as unknown as MediaTrackConstraintSet],
        });
      }
      if (caps.focusMode?.includes('continuous')) {
        window.setTimeout(() => {
          void track.applyConstraints({
            advanced: [{ focusMode: 'continuous' } as unknown as MediaTrackConstraintSet],
          });
        }, 250);
      }
      addToast('Refocusing camera...', 'info');
    } catch {
      // Ignore if device handles autofocus automatically
    }
  };

  // Native camera photo scan fallback (uses phone's native macro/autofocus for tiny barcodes)
  const handlePhotoScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const nativeDetector = createNativeBarcodeDetector();
      if (nativeDetector && typeof createImageBitmap === 'function') {
        const bitmap = await createImageBitmap(file);
        const results = await nativeDetector.detect(bitmap);
        bitmap.close();
        const found = results.find((r) => r.rawValue && r.rawValue.trim().length > 0);
        if (found?.rawValue) {
          handleDetectedBarcode(found.rawValue, true);
          return;
        }
      }

      const scanner = scannerRef.current;
      if (scanner) {
        const decoded = await scanner.scanFile(file, false);
        if (decoded) {
          handleDetectedBarcode(decoded, true);
          return;
        }
      }
      addToast('No barcode detected in photo. Try closer lighting.', 'warning');
    } catch {
      addToast('Could not read barcode from photo. Try again.', 'warning');
    } finally {
      if (photoInputRef.current) {
        photoInputRef.current.value = '';
      }
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualBarcode.trim()) return;
    handleDetectedBarcode(manualBarcode.trim(), true);
    setManualBarcode('');
  };

  const handleSaveNewProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProductBarcode || !newName.trim() || !(Number(newPrice) > 0)) {
      addToast('Enter product name and price', 'error');
      return;
    }

    const saved = upsertProduct({
      barcode: newProductBarcode,
      name: newName.trim(),
      price: Number(newPrice),
      stock: Math.max(0, Number(newStock) || 0),
      lowStockAlert: Math.max(0, Number(newLowAlert) || settings.defaultLowStockAlert),
      trackStock: true,
    });

    if (mode === 'billing') {
      addToCart({
        barcode: saved.barcode,
        name: saved.name,
        price: saved.price,
        qty: 1,
      });
      addToast(`Saved & added ${saved.name} to bill`, 'success');
    } else {
      setRestockBarcode(saved.barcode);
      addToast(`Saved ${saved.name} to inventory`, 'success');
    }

    setNewProductBarcode(null);
  };

  const restockProduct = restockBarcode
    ? products.find((p) => p.barcode === restockBarcode)
    : undefined;

  const handleQuickRestock = (delta: number) => {
    if (!restockProduct) return;
    const updated = adjustStock(restockProduct.barcode, delta, 'restock');
    if (updated) {
      addToast(`${updated.name}: +${delta} added (Stock: ${updated.stock})`, 'success');
    }
  };

  const handleCustomAddStock = () => {
    if (!restockProduct) return;
    const qty = Math.round(Number(customRestockQty) || 0);
    if (qty <= 0) return;
    handleQuickRestock(qty);
    setCustomRestockQty('');
  };

  const handleSetExactCount = () => {
    if (!restockProduct) return;
    const exact = Math.round(Number(customRestockQty));
    if (!Number.isFinite(exact) || exact < 0) return;
    const updated = setExactStock(restockProduct.barcode, exact, 'restock');
    if (updated) {
      addToast(`${updated.name}: Stock set to ${updated.stock}`, 'success');
      setCustomRestockQty('');
    }
  };

  return (
    <div className="space-y-3 pb-36">
      {/* Mode Toggle Pill */}
      <div className="bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => {
            setMode('billing');
            setRestockBarcode(null);
          }}
          className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${
            mode === 'billing'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ScanBarcode className="w-4 h-4" />
          <span>{t.scan.billingMode}</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('restock')}
          className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${
            mode === 'restock'
              ? 'bg-slate-900 text-emerald-400 shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <PackagePlus className="w-4 h-4" />
          <span>{t.scan.restockMode}</span>
        </button>
      </div>

      {mode === 'restock' && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 flex items-start gap-2 text-xs text-amber-950">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="leading-snug">{t.scan.restockTip}</p>
        </div>
      )}

      {/* Camera Preview Container */}
      <div
        onClick={() => {
          if (cameraActive && !cameraError) void handleTapRefocus();
        }}
        className="relative bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-md h-[265px] flex items-center justify-center"
      >
        <div id="kirana-qr-reader" className="w-full h-full" />

        {cameraActive && !cameraError && (
          <>
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="w-[86%] h-32 rounded-2xl border-2 border-emerald-400/90 relative">
                <span className="absolute left-3 right-3 top-1/2 h-0.5 bg-emerald-400/80 animate-pulse" />
              </div>
            </div>

            <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5">
              <span className="px-2.5 py-1 rounded-full bg-slate-900/80 text-white text-[11px] font-semibold flex items-center gap-1.5 border border-white/15">
                <Camera className="w-3.5 h-3.5 text-emerald-400" />
                {mode === 'billing' ? 'Full-HD Scan' : 'Stock Scan'}
              </span>

              <div className="flex items-center gap-1.5">
                {rearCameras.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSwitchLens();
                    }}
                    className="min-h-[36px] px-2.5 rounded-full bg-slate-900/80 text-white text-xs font-bold flex items-center gap-1 border border-white/20"
                    title="Switch Rear Camera Lens"
                  >
                    <SwitchCamera className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Lens {cameraIndex + 1}</span>
                  </button>
                )}

                {zoomSupported && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleToggleZoom();
                    }}
                    className={`min-h-[36px] px-2.5 rounded-full text-xs font-bold flex items-center gap-1 border transition ${
                      zoomed
                        ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                        : 'bg-slate-900/80 text-white border-white/20'
                    }`}
                  >
                    {zoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                    <span>{zoomed ? '1x' : '2x'}</span>
                  </button>
                )}

                {torchSupported && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleToggleTorch();
                    }}
                    className={`min-h-[36px] px-2.5 rounded-full text-xs font-bold flex items-center gap-1 border transition ${
                      torchOn
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-900/80 text-white border-white/20'
                    }`}
                  >
                    {torchOn ? (
                      <>
                        <FlashlightOff className="w-3.5 h-3.5" />
                        <span>{t.scan.torchOff}</span>
                      </>
                    ) : (
                      <>
                        <Flashlight className="w-3.5 h-3.5" />
                        <span>{t.scan.torchOn}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            <div className="pointer-events-none absolute bottom-2 left-0 right-0 text-center">
              <span className="px-2.5 py-0.5 rounded-full bg-slate-900/75 text-[11px] text-slate-200">
                Tap Lens / 2x if blurry • Or use Photo Scan below
              </span>
            </div>
          </>
        )}

        {cameraError && (
          <div className="absolute inset-0 bg-slate-900/95 p-5 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-12 h-12 rounded-full bg-slate-800 text-amber-400 flex items-center justify-center">
              <CameraOff className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Camera Unavailable</p>
              <p className="text-xs text-slate-300 mt-1 max-w-xs">{cameraError}</p>
            </div>
            <button
              type="button"
              onClick={() => setCameraRetryNonce((n) => n + 1)}
              className="min-h-[42px] px-4 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" />
              {t.scan.retryCamera}
            </button>
          </div>
        )}
      </div>

      {/* Manual Barcode Entry + Native Photo Scan */}
      <form onSubmit={handleManualSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Keyboard className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            inputMode="numeric"
            value={manualBarcode}
            onChange={(e) => setManualBarcode(e.target.value)}
            placeholder={t.scan.manualPlaceholder}
            className="w-full min-h-[48px] pl-10 pr-3 rounded-xl bg-white border border-slate-300 focus:border-emerald-500 focus:outline-none text-sm font-medium"
          />
        </div>
        <button
          type="button"
          onClick={() => photoInputRef.current?.click()}
          className="min-h-[48px] px-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 font-bold text-xs flex items-center gap-1.5 shrink-0"
          title="Scan with Native Camera Photo"
        >
          <ImagePlus className="w-4 h-4" />
          <span>Photo</span>
        </button>
        <button
          type="submit"
          className="min-h-[48px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm shrink-0"
        >
          {t.scan.addBtn}
        </button>
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => void handlePhotoScan(e)}
          className="hidden"
        />
      </form>

      {/* Quick Tap Barcoded Items */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
          Quick Tap Products ({mode === 'billing' ? 'Add to Bill' : 'Check / Restock'})
        </p>
        <div className="flex flex-wrap gap-1.5">
          {products.slice(0, 6).map((p) => (
            <button
              key={p.barcode}
              type="button"
              onClick={() => handleDetectedBarcode(p.barcode, true)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-left transition"
            >
              <span className="text-xs font-semibold text-slate-800">{p.name}</span>
              <span className="ml-1.5 text-xs font-bold text-emerald-700 tabular-nums">
                {formatINR(p.price)}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Restock Card (in Stock Check / Restock mode) */}
      {mode === 'restock' && restockProduct && (
        <div className="bg-white rounded-2xl border-2 border-slate-900 shadow-lg p-4 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-[11px] font-mono text-slate-600">
                {restockProduct.barcode}
              </span>
              <h3 className="text-base font-bold text-slate-900 mt-1">{restockProduct.name}</h3>
              <p className="text-sm font-bold text-emerald-700 tabular-nums">
                {formatINR(restockProduct.price)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase font-bold text-slate-500">Current Stock</p>
              <p
                className={`text-2xl font-extrabold tabular-nums ${
                  restockProduct.stock === 0
                    ? 'text-rose-600'
                    : restockProduct.stock <= restockProduct.lowStockAlert
                      ? 'text-amber-600'
                      : 'text-emerald-600'
                }`}
              >
                {restockProduct.stock}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[1, 6, 12, 24].map((qty) => (
              <button
                key={qty}
                type="button"
                onClick={() => handleQuickRestock(qty)}
                className="min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm tabular-nums transition"
              >
                +{qty}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="number"
              min="0"
              value={customRestockQty}
              onChange={(e) => setCustomRestockQty(e.target.value)}
              placeholder="Custom qty (e.g. 50)"
              className="flex-1 min-h-[46px] px-3 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums"
            />
            <button
              type="button"
              onClick={handleCustomAddStock}
              className="min-h-[46px] px-3.5 rounded-xl bg-slate-900 text-white text-xs font-bold shrink-0"
            >
              Add Stock
            </button>
            <button
              type="button"
              onClick={handleSetExactCount}
              className="min-h-[46px] px-3 rounded-xl bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold shrink-0"
            >
              Set Exact
            </button>
          </div>
        </div>
      )}

      {/* Fast Inline Add-Product Sheet for New Barcodes */}
      {newProductBarcode && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">New Barcode Found</h3>
                <p className="text-xs font-mono text-emerald-700">{newProductBarcode}</p>
              </div>
              <button
                type="button"
                onClick={() => setNewProductBarcode(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNewProduct} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Parle-G 70g"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm font-medium"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Price (₹)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="10"
                    className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Stock Qty
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Low Alert
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newLowAlert}
                    onChange={(e) => setNewLowAlert(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-2"
              >
                {mode === 'billing' ? (
                  <>
                    <Plus className="w-5 h-5" />
                    Save & Add to Bill
                  </>
                ) : (
                  <>
                    <Check className="w-5 h-5" />
                    Save Product
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
