import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  QrCode,
  X,
  CheckCircle2,
  CameraOff,
  SwitchCamera,
  ScanLine,
  KeyRound,
} from 'lucide-react';
import {
  ClassId,
  getTodayDateKey,
  storageService,
  validateBoardQrPayload,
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
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(
    'environment'
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorIntervalRef = useRef<number | null>(null);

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

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      const validUrlToken = storageService.getScannedTokenFromUrl(
        classId,
        qrToken
      );
      if (validUrlToken) {
        setEnteredKey(validUrlToken);
        setQrScannedViaCameraOrUrl(true);
      } else {
        setEnteredKey('');
        setQrScannedViaCameraOrUrl(false);
      }
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [isOpen, classId, qrToken]);

  const processDecodedCandidate = (rawValue: string): boolean => {
    const check = validateBoardQrPayload(rawValue, classId, qrToken);
    if (check.valid && check.normalizedToken) {
      setEnteredKey(check.normalizedToken);
      setQrScannedViaCameraOrUrl(true);
      setErrorMsg(null);
      stopCamera();
      return true;
    }
    setErrorMsg(
      check.error ||
        'Этот QR-код не подходит. Наведите камеру на сегодняшний QR-код доски вашего класса.'
    );
    return false;
  };

  const startCamera = async (requestedFacing: 'environment' | 'user' = facingMode) => {
    stopCamera();
    setErrorMsg(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg(
        'Ваш браузер не поддерживает прямой доступ к камере. Отсканируйте QR-код стандартной камерой телефона или введите сегодняшний ключ с доски ниже.'
      );
      return;
    }

    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: requestedFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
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
          'Доступ к камере запрещён в настройках браузера. Разрешите камеру в значке замка адресной строки или введите сегодняшний ключ с доски вручную.'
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

    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
    }

    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (
            video: HTMLVideoElement | ImageBitmap
          ) => Promise<Array<{ rawValue: string }>>;
        };
      }
    ).BarcodeDetector;

    const nativeDetector = BarcodeDetectorCtor
      ? new BarcodeDetectorCtor({ formats: ['qr_code'] })
      : null;

    detectorIntervalRef.current = window.setInterval(async () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2) return;

      const vw = video.videoWidth;
      const vh = video.videoHeight;
      if (!vw || !vh) return;

      // 1. Попытка нативного распознавания (если поддерживается браузером)
      if (nativeDetector) {
        try {
          const codes = await nativeDetector.detect(video);
          if (codes && codes.length > 0 && codes[0].rawValue) {
            if (processDecodedCandidate(codes[0].rawValue)) {
              return;
            }
          }
        } catch {
          // переходим к попиксельному декодеру jsQR
        }
      }

      // 2. Универсальный попиксельный декодер jsQR (работает на iOS Safari, Android, Windows и Mac)
      const scale = Math.min(1, 640 / Math.max(vw, vh));
      const cw = Math.max(1, Math.floor(vw * scale));
      const ch = Math.max(1, Math.floor(vh * scale));
      canvas.width = cw;
      canvas.height = ch;

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, cw, ch);
      const imageData = ctx.getImageData(0, 0, cw, ch);
      const decoded = jsQR(imageData.data, cw, ch, {
        inversionAttempts: 'attemptBoth',
      });

      if (decoded && decoded.data) {
        processDecodedCandidate(decoded.data);
      }
    }, 220);
  };

  const handleSwitchCamera = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    if (cameraActive) {
      startCamera(nextFacing);
    }
  };

  const handleResetScanned = () => {
    setQrScannedViaCameraOrUrl(false);
    setEnteredKey('');
    setErrorMsg(null);
  };

  const handleConfirmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const check = validateBoardQrPayload(enteredKey, classId, qrToken);
    if (!check.valid || !check.normalizedToken) {
      setErrorMsg(
        check.error ||
          'Сначала отсканируйте реальный QR-код на доске куратора камерой или введите точный сегодняшний ключ с доски.'
      );
      return;
    }

    if (!customSubject.trim()) {
      setErrorMsg('Напишите предмет и задание, которое вы сейчас выполняете.');
      return;
    }

    const res = onScanComplete(customSubject.trim(), check.normalizedToken);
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
      <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white flex items-center justify-between gap-3">
        <div>
          <h1 id="qr-modal-title" className="text-sm font-bold text-white">
            Посадка на место №{deskNumber} • Класс {classId}
          </h1>
          <p className="text-xs text-blue-200/80">
            {roomName} • Проверка ежедневного QR ({getTodayDateKey()})
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть окно посадки"
          className="p-2 rounded-xl text-blue-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleConfirmSubmit} className="p-6 space-y-4">
        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
          >
            {errorMsg}
          </div>
        )}

        {qrScannedViaCameraOrUrl ? (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3 text-emerald-900">
            <div className="flex items-center gap-3">
              <CheckCircle2
                className="w-5 h-5 text-emerald-600 shrink-0"
                aria-hidden="true"
              />
              <div>
                <div className="text-xs font-bold">
                  Настоящий QR-код класса {classId} подтверждён!
                </div>
                <div className="text-[11px] text-emerald-700 mt-0.5">
                  Укажите ниже предмет самоподготовки и займите место №{deskNumber}.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResetScanned}
              className="text-[11px] font-semibold text-emerald-800 underline hover:text-emerald-950 shrink-0 cursor-pointer"
            >
              Пересканировать
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-blue-200/80 bg-blue-50/40 p-4 flex flex-col items-center justify-center space-y-3">
            {cameraActive ? (
              <div className="w-full space-y-2.5">
                <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-blue-300 shadow-inner">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-56 object-cover"
                  />
                  <div className="absolute inset-6 border-2 border-dashed border-blue-400/90 rounded-2xl pointer-events-none flex items-end justify-center pb-2">
                    <span className="px-2.5 py-1 rounded-full bg-slate-950/75 text-blue-200 text-[11px] font-medium flex items-center gap-1.5">
                      <ScanLine className="w-3.5 h-3.5 text-blue-400 animate-pulse" aria-hidden="true" />
                      Наведите рамку на QR-код доски {classId}...
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleSwitchCamera}
                    className="flex-1 min-h-[38px] py-2 px-3 rounded-xl bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <SwitchCamera className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Сменить камеру</span>
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="min-h-[38px] py-2 px-3.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CameraOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Выключить</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="text-center space-y-1">
                  <div className="text-xs font-bold text-slate-900">
                    Сканирование настоящего QR-кода с доски куратора
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Камера автоматически распознает только сегодняшний QR-код кабинета{' '}
                    <strong>{classId}</strong> (чужие и вчерашние коды отклоняются)
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => startCamera()}
                  className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-blue-600/20 transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  <span>Включить камеру для сканирования QR</span>
                </button>
              </>
            )}
          </div>
        )}

        {!qrScannedViaCameraOrUrl && (
          <details className="rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-2.5">
            <summary className="text-xs font-semibold text-slate-700 cursor-pointer select-none flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
              <span>Нет камеры на ноутбуке? Ввести сегодняшний ключ с доски</span>
            </summary>
            <div className="mt-2.5 pt-2.5 border-t border-slate-200/80">
              <label
                htmlFor="qr-manual-key"
                className="block text-[11px] font-medium text-slate-600 mb-1"
              >
                Полный ежедневный ключ с экрана доски ({classId})
              </label>
              <input
                id="qr-manual-key"
                type="text"
                spellCheck={false}
                autoCapitalize="characters"
                autoCorrect="off"
                value={enteredKey}
                onChange={(e) => setEnteredKey(e.target.value.toUpperCase())}
                placeholder={`Например: KEY-${classId}-XXXX`}
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono font-semibold uppercase text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
              />
            </div>
          </details>
        )}

        <div>
          <label
            htmlFor="qr-custom-subject"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Что вы сейчас учите на Этюде
          </label>
          <input
            id="qr-custom-subject"
            type="text"
            required
            enterKeyHint="done"
            value={customSubject}
            onChange={(e) => setCustomSubject(e.target.value)}
            placeholder="Предмет и задание (напр.: Алгебра, §14)"
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
          />
        </div>

        <button
          type="submit"
          className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm shadow-blue-600/20 transition-colors cursor-pointer"
        >
          <QrCode className="w-4 h-4" aria-hidden="true" />
          <span>Подтвердить QR и занять место №{deskNumber}</span>
        </button>
      </form>
    </ModalDialog>
  );
};
