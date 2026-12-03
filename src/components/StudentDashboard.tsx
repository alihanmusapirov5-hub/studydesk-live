import React, { useEffect, useState } from 'react';
import {
  QrCode,
  Play,
  Pause,
  LogOut,
  Check,
  Clock,
  CheckCircle2,
  ShieldAlert,
  KeyRound,
  RotateCw,
} from 'lucide-react';
import {
  AppState,
  DESKS_PER_CLASS,
  DeskOccupant,
  formatDuration,
  formatStudentShortName,
  getEtudeWindowInfo,
  getLiveElapsedSeconds,
  storageService,
  UserAccount,
} from '../services/storageService';
import { HomeworkBoard } from './HomeworkBoard';
import { QRScannerModal } from './QRScannerModal';
import { ClassRatingAndAwayPanel } from './ClassRatingAndAwayPanel';
import { ClassroomFloorplan } from './ClassroomFloorplan';

interface StudentDashboardProps {
  user: UserAccount;
  state: AppState;
  now: number;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  user,
  state,
  now,
}) => {
  const classId = user.classId;
  const currentClassroom = state.classrooms[classId];
  const classAccess = state.classAccess[classId];

  const [scannerTargetDesk, setScannerTargetDesk] = useState<number | null>(
    null
  );
  const [customTopicDraft, setCustomTopicDraft] = useState('');

  const activeSeat: DeskOccupant | null = (() => {
    for (const d of currentClassroom.desks) {
      if (d.occupant && d.occupant.studentId === user.id) {
        return d.occupant;
      }
    }
    return null;
  })();

  useEffect(() => {
    if (activeSeat) {
      setCustomTopicDraft(activeSeat.subject);
    }
  }, [activeSeat?.subject]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const deskParam = params.get('desk');
    if (deskParam && !activeSeat) {
      const dNum = parseInt(deskParam, 10);
      if (dNum >= 1 && dNum <= DESKS_PER_CLASS) {
        setScannerTargetDesk(dNum);
      }
    }
  }, []);

  const handleEmptyDeskClick = (deskNumber: number) => {
    setScannerTargetDesk(deskNumber);
  };

  const handleQRScanComplete = (
    customSubject: string,
    scannedToken: string
  ): { error?: string } => {
    if (scannerTargetDesk === null) return { error: 'Место не выбрано' };
    const res = storageService.occupyDeskAfterQR({
      user,
      classId,
      deskNumber: scannerTargetDesk,
      subject: customSubject,
      scannedToken,
    });
    if (!res.error) {
      setScannerTargetDesk(null);
    }
    return res;
  };

  const handleTopicSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSeat || !customTopicDraft.trim()) return;
    storageService.changeStudentSubject(user.id, customTopicDraft.trim());
  };

  const occupiedCount = currentClassroom.desks.filter(
    (d) => d.occupant !== null
  ).length;
  const etudeInfo = getEtudeWindowInfo(now);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* 1. Контрастный тёмно-синий баннер обязательного Этюда (19:00 – 20:30) */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white p-5 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300 shrink-0">
            <Clock className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm sm:text-base font-bold">
                Ежедневный Этюд (19:00 – 20:30) • Обязательная самоподготовка
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                {etudeInfo.phase === 'active_etude'
                  ? 'Идёт сейчас'
                  : etudeInfo.phase === 'after_2030'
                  ? 'После 20:30 (доп. время)'
                  : 'Обязательно'}
              </span>
            </div>
            <p className="text-xs text-blue-200/80 mt-0.5">
              Отсканируйте QR-код на доске куратора для посадки (в 20:30 таймер
              останавливается автоматически) либо отметьтесь в чате ниже, если вы вне кабинета.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono">
          <div className="px-3.5 py-2 rounded-xl bg-blue-950/80 border border-blue-800">
            <span className="text-blue-300">Занято мест: </span>
            <strong className="text-white">
              {occupiedCount} / {DESKS_PER_CLASS}
            </strong>
          </div>
        </div>
      </div>

      {/* 2. Личная карточка места и таймера ученика */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
        {activeSeat ? (
          <div className="space-y-4">
            {activeSeat.autoPausedAt2030 && !activeSeat.timerRunning && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs sm:text-sm font-bold text-amber-950">
                    Официальное время Этюда (20:30) завершено — таймер остановлен
                  </div>
                  <p className="text-xs text-amber-800">
                    Если вы остались заниматься дальше, нажмите «Продолжить учёбу» (до 22:00). Иначе освободите место.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => storageService.continueAfter2030(user.id)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer shadow-sm"
                  >
                    <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Продолжить учёбу</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => storageService.leaveDesk(user.id)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    <span>Завершить и уйти</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-blue-600 text-white font-mono font-bold text-sm flex flex-col items-center justify-center shadow-sm shrink-0">
                  <span className="text-[9px] uppercase opacity-80">Место</span>
                  <span>№{activeSeat.deskNumber}</span>
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-slate-900">
                      {formatStudentShortName(activeSeat.studentName)}
                    </span>
                    {activeSeat.status === 'verified' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                        <CheckCircle2
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                        Подтверждено куратором
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
                        <ShieldAlert
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                        Ожидает подтверждения
                      </span>
                    )}
                    {activeSeat.overtimeAfter2030 && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold">
                        Доп. время (до 22:00)
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Класс {classId} ({currentClassroom.roomName}) • Вход в{' '}
                    <strong className="font-mono">{activeSeat.arrivedAt}</strong>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="px-4 py-2 rounded-xl bg-slate-900 text-white flex items-center gap-2">
                  <Clock
                    className="w-4 h-4 text-blue-400"
                    aria-hidden="true"
                  />
                  <span className="font-mono tabular-nums font-bold text-base">
                    {formatDuration(getLiveElapsedSeconds(activeSeat, now))}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => storageService.toggleStudentTimer(user.id)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {activeSeat.timerRunning ? (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Пауза</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Продолжить</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => storageService.leaveDesk(user.id)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Освободить место</span>
                </button>
              </div>
            </div>

            <form
              onSubmit={handleTopicSave}
              className="pt-3.5 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <label
                htmlFor="student-active-topic"
                className="text-xs font-semibold text-slate-600 shrink-0"
              >
                Что я сейчас учу:
              </label>
              <input
                id="student-active-topic"
                type="text"
                value={customTopicDraft}
                onChange={(e) => setCustomTopicDraft(e.target.value)}
                placeholder="Напишите предмет и задание..."
                className="flex-1 min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Сохранить тему</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                <KeyRound className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-sm sm:text-base font-bold text-slate-900">
                  Вы ещё не заняли место на Этюд в классе {classId}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Выберите любое из {DESKS_PER_CLASS} мест ниже и отсканируйте
                  реальный QR-код на доске куратора.
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const firstEmpty = currentClassroom.desks.find(
                  (d) => d.occupant === null
                );
                if (firstEmpty) {
                  handleEmptyDeskClick(firstEmpty.deskNumber);
                }
              }}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-blue-600/20 transition-colors cursor-pointer"
            >
              <QrCode className="w-4 h-4" aria-hidden="true" />
              <span>Сканировать QR на доске и сесть</span>
            </button>
          </div>
        )}
      </section>

      {/* 3. Реалистичный план кабинета (3 ряда по 4 двухместные парты = 24 места) */}
      <ClassroomFloorplan
        classroom={currentClassroom}
        now={now}
        mode="student"
        currentUserId={user.id}
        onSelectEmptySeat={handleEmptyDeskClick}
      />

      {/* 4. Доска домашних заданий на Этюд */}
      <HomeworkBoard
        classId={classId}
        homework={currentClassroom.homework}
        canAlwaysEdit={false}
        allowLeaderToggle={true}
        authorName={user.fullName}
      />

      {/* 5. ТОП-5 Рейтинг и Чат локаций вне кабинета */}
      <ClassRatingAndAwayPanel
        currentUser={user}
        classId={classId}
        state={state}
        now={now}
      />

      <QRScannerModal
        isOpen={scannerTargetDesk !== null}
        classId={classId}
        roomName={currentClassroom.roomName}
        deskNumber={scannerTargetDesk || 1}
        qrToken={currentClassroom.qrToken}
        studentJoinCode={classAccess.studentJoinCode}
        onClose={() => setScannerTargetDesk(null)}
        onScanComplete={handleQRScanComplete}
      />
    </div>
  );
};
