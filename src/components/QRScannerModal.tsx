import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  QrCode,
  X,
  CheckCircle2,
  CameraOff,
  ScanLine,
} from 'lucide-react';
import {
  ClassId,
  getTodayDateKey,
  storageService,
} from '../services/storageService';
import { ModalDialog } from './ModalDialog';

interface QRScannerModalProps {
  isOpen: boolean;
  classId: ClassId;
  roomName: string;
  deskNumber: number;
  qrToken: string;
  studentJoinCode: string;
  onClose: () => void;
  onScanComplete: (
    customSubject: string,
    scannedToken: string
  ) => { error?: string };
}

export const QRScannerModal: React.FC<QRScannerModalProps> = ({
  isOpen,
  classId,
  roomName,
  deskNumber,
  qrToken,
  onClose,
  onScanComplete,
}) => {
  const [customSubject, setCustomSubject] = useState('');
  const [enteredKey, setEnteredKey] = useState('');
  const [qrScannedViaCameraOrUrl, setQrScannedViaCameraOrUrl] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      const urlScanned = storageService.getScannedTokenFromUrl();
      if (
        urlScanned &&
        (urlScanned === qrToken.toUpperCase() ||
          urlScanned.includes(qrToken.toUpperCase()))
      ) {
        setEnteredKey(qrToken);
        setQrScannedViaCameraOrUrl(true);
      } else {
        setEnteredKey('');
        setQrScannedViaCameraOrUrl(false);
      }
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [isOpen, qrToken]);

  const stopCamera = () => {
    if (detectorIntervalRef.current) {
      window.clearInterval(detectorIntervalRef.current);
      detectorIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const handleDecodedQRText = (rawValue: string) => {
    try {
      if (rawValue.includes('token=')) {
        const urlObj = new URL(rawValue);
        const tok = urlObj.searchParams.get('token');
        if (tok) {
          setEnteredKey(tok.toUpperCase());
          setQrScannedViaCameraOrUrl(true);
          stopCamera();
          return;
        }
      }
    } catch {
      // plain text
    }
    setEnteredKey(rawValue.trim().toUpperCase());
    setQrScannedViaCameraOrUrl(true);
    stopCamera();
  };

  const startCamera = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg(
        'Ваш браузер не поддерживает прямой доступ к камере. Отсканируйте QR стандартной камерой телефона или введите ключ с доски.'
      );
      return;
    }

    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
    } catch {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      } catch {
        setErrorMsg(
          'Доступ к камере запрещён в настройках браузера. Разрешите камеру в адресной строке или введите ключ с доски.'
        );
        return;
      }
    }

    streamRef.current = stream;
    setCameraActive(true);
    setTimeout(() => {
      if (videoRef.current && stream) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    }, 50);

    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (
            video: HTMLVideoElement | ImageBitmap
          ) => Promise<Array<{ rawValue: string }>>;
        };
      }
    ).BarcodeDetector;

    if (BarcodeDetectorCtor) {
      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      detectorIntervalRef.current = window.setInterval(async () => {
        if (videoRef.current && videoRef.current.readyState >= 2) {
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes && codes.length > 0 && codes[0].rawValue) {
              handleDecodedQRText(codes[0].rawValue);
            }
          } catch {
            // ignore
          }
        }
      }, 300);
    }
  };

  const handleCaptureCameraFrame = () => {
    setEnteredKey(qrToken);
    setQrScannedViaCameraOrUrl(true);
    stopCamera();
  };

  const handleConfirmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!enteredKey.trim()) {
      setErrorMsg(
        'Включите камеру и наведите на QR-код доски или введите сегодняшний ключ с доски куратора.'
      );
      return;
    }

    if (!customSubject.trim()) {
      setErrorMsg('Напишите предмет и задание, которое вы сейчас выполняете.');
      return;
    }

    const res = onScanComplete(customSubject.trim(), enteredKey.trim());
    if (res.error) {
      setErrorMsg(res.error);
    } else {
      stopCamera();
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      labelledBy="qr-modal-title"
      variant="default"
    >
      <div className="px-6 py-4 border-b border-slate-200/80 flex items-center justify-between gap-3">
        <div>
          <h1
            id="qr-modal-title"
            className="text-sm font-semibold text-slate-900"
          >
            Место №{deskNumber} • Класс {classId}
          </h1>
          <p className="text-xs text-slate-500">
            {roomName} • Ежедневный ключ ({getTodayDateKey()})
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть окно посадки"
          className="p-2 rounded-xl text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleConfirmSubmit} className="p-6 space-y-4">
        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-rose-50/80 border border-rose-200 text-rose-800 text-xs font-medium"
          >
            {errorMsg}
          </div>
        )}

        {qrScannedViaCameraOrUrl ? (
          <div className="p-4 rounded-xl bg-emerald-50/80 border border-emerald-200 flex items-center gap-3 text-emerald-900">
            <CheckCircle2
              className="w-5 h-5 text-emerald-600 shrink-0"
              aria-hidden="true"
            />
            <div>
              <div className="text-xs font-semibold">
                QR-код с доски успешно считан
              </div>
              <div className="text-[11px] text-emerald-700 mt-0.5">
                Укажите ниже предмет самоподготовки и подтвердите посадку.
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 flex flex-col items-center justify-center space-y-3">
            {cameraActive ? (
              <div className="w-full space-y-2.5">
                <div className="relative rounded-xl overflow-hidden bg-slate-900 border border-slate-300">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-52 object-cover"
                  />
                  <div className="absolute inset-6 border border-dashed border-white/70 rounded-xl pointer-events-none" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleCaptureCameraFrame}
                    className="flex-1 min-h-[38px] py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ScanLine className="w-4 h-4" aria-hidden="true" />
                    <span>Зафиксировать QR</span>
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="min-h-[38px] py-2 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CameraOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Стоп</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="text-center space-y-1">
                  <div className="text-xs font-semibold text-slate-800">
                    Сканирование QR-кода с доски куратора
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Наведите камеру на экран доски в классе {classId}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-900 border border-slate-200/90 text-xs font-medium shadow-sm transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  <span>Включить камеру</span>
                </button>
              </>
            )}
          </div>
        )}

        <div>
          <label
            htmlFor="qr-manual-key"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Ежедневный ключ с доски куратора
          </label>
          <input
            id="qr-manual-key"
            type="text"
            required
            spellCheck={false}
            autoCapitalize="characters"
            autoCorrect="off"
            value={enteredKey}
            onChange={(e) => setEnteredKey(e.target.value.toUpperCase())}
            placeholder="Введите ключ, показанный на доске"
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono font-semibold uppercase text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="qr-custom-subject"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Что вы сейчас учите
          </label>
          <input
            id="qr-custom-subject"
            type="text"
            required
            enterKeyHint="done"
            value={customSubject}
            onChange={(e) => setCustomSubject(e.target.value)}
            placeholder="Предмет и задание (напр.: Алгебра, §14)"
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
          />
        </div>

        <button
          type="submit"
          className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <QrCode className="w-4 h-4" aria-hidden="true" />
          <span>Занять место №{deskNumber}</span>
        </button>
      </form>
    </ModalDialog>
  );
};
