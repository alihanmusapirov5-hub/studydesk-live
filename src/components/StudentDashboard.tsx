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
  LayoutGrid,
  BookOpen,
  Trophy,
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

type StudentSection = 'classroom' | 'homework' | 'rating';

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  user,
  state,
  now,
}) => {
  const classId = user.classId;
  const currentClassroom = state.classrooms[classId];
  const classAccess = state.classAccess[classId];

  const [activeSection, setActiveSection] =
    useState<StudentSection>('classroom');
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

  const etudeInfo = getEtudeWindowInfo(now);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-10 space-y-5">
      {/* Компактная карточка статуса ученика и таймера Этюда */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_2px_0_rgb(15_23_42/0.03)] p-5">
        {activeSeat ? (
          <div className="space-y-4">
            {/* Уведомление, если в 20:30 таймер официально остановился */}
            {activeSeat.autoPausedAt2030 && !activeSeat.timerRunning && (
              <div className="p-4 rounded-xl bg-amber-50/90 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs sm:text-sm font-semibold text-amber-950">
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
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Продолжить учёбу</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => storageService.leaveDesk(user.id)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-medium cursor-pointer"
                  >
                    <span>Завершить и уйти</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-slate-900 text-white font-mono font-semibold text-xs flex flex-col items-center justify-center shrink-0">
                  <span className="text-[9px] text-slate-400 uppercase">
                    Место
                  </span>
                  <span>№{activeSeat.deskNumber}</span>
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-semibold text-slate-900">
                      {formatStudentShortName(activeSeat.studentName)}
                    </span>
                    {activeSeat.status === 'verified' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-xs font-medium">
                        <CheckCircle2
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                        Подтверждено куратором
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80 text-xs font-medium">
                        <ShieldAlert
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                        Ожидает подтверждения
                      </span>
                    )}
                    {activeSeat.overtimeAfter2030 && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-medium">
                        Доп. время (до 22:00)
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Класс {classId} ({currentClassroom.roomName}) • Вход в{' '}
                    <span className="font-mono">{activeSeat.arrivedAt}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200/90 flex items-center gap-2">
                  <Clock
                    className="w-4 h-4 text-slate-500"
                    aria-hidden="true"
                  />
                  <span className="font-mono tabular-nums font-semibold text-base text-slate-900">
                    {formatDuration(getLiveElapsedSeconds(activeSeat, now))}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => storageService.toggleStudentTimer(user.id)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-200/90 text-xs font-medium transition-colors cursor-pointer"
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
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Завершить и уйти</span>
                </button>
              </div>
            </div>

            <form
              onSubmit={handleTopicSave}
              className="pt-3.5 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <label
                htmlFor="student-active-topic"
                className="text-xs font-medium text-slate-600 shrink-0"
              >
                Текущий предмет:
              </label>
              <input
                id="student-active-topic"
                type="text"
                value={customTopicDraft}
                onChange={(e) => setCustomTopicDraft(e.target.value)}
                placeholder="Напишите предмет и задание..."
                className="flex-1 min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-50/70 border border-slate-200 text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-900 border border-slate-200/90 text-xs font-medium transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Обновить</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-semibold text-slate-900">
                  Вечерний Этюд (19:00 – 20:30) • Класс {classId}
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-medium">
                  {etudeInfo.phase === 'active_etude'
                    ? 'Идёт самоподготовка'
                    : etudeInfo.phase === 'after_2030'
                    ? 'После 20:30 (доп. время до 22:00)'
                    : 'Обязательная явка в 19:00'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Выберите свободное место на плане кабинета ниже и отсканируйте
                QR-код с доски куратора (в 20:30 таймер остановится автоматически).
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveSection('classroom');
                const firstEmpty = currentClassroom.desks.find(
                  (d) => d.occupant === null
                );
                if (firstEmpty) {
                  handleEmptyDeskClick(firstEmpty.deskNumber);
                }
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors cursor-pointer shrink-0"
            >
              <QrCode className="w-4 h-4" aria-hidden="true" />
              <span>Сканировать QR и занять место</span>
            </button>
          </div>
        )}
      </section>

      {/* Десктопные вкладки-разделы сверху (скрыты на мобильных, где работает нижняя панель) */}
      <div
        role="tablist"
        aria-label="Разделы ученика"
        className="hidden md:flex sd-tablist bg-transparent"
      >
        <button
          type="button"
          role="tab"
          id="stu-tab-classroom"
          aria-selected={activeSection === 'classroom'}
          onClick={() => setActiveSection('classroom')}
          className="sd-tab inline-flex items-center gap-2"
        >
          <LayoutGrid className="w-4 h-4" aria-hidden="true" />
          <span>Кабинет (24 места)</span>
        </button>
        <button
          type="button"
          role="tab"
          id="stu-tab-homework"
          aria-selected={activeSection === 'homework'}
          onClick={() => setActiveSection('homework')}
          className="sd-tab inline-flex items-center gap-2"
        >
          <BookOpen className="w-4 h-4" aria-hidden="true" />
          <span>Задания ({currentClassroom.homework.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          id="stu-tab-rating"
          aria-selected={activeSection === 'rating'}
          onClick={() => setActiveSection('rating')}
          className="sd-tab inline-flex items-center gap-2"
        >
          <Trophy className="w-4 h-4" aria-hidden="true" />
          <span>Рейтинг и Локации</span>
        </button>
      </div>

      {/* Панели вкладок (стили на внутреннем контейнере, как требует гайд tabs) */}
      <div>
        <div
          role="tabpanel"
          aria-labelledby="stu-tab-classroom"
          hidden={activeSection !== 'classroom'}
        >
          {activeSection === 'classroom' && (
            <ClassroomFloorplan
              classroom={currentClassroom}
              now={now}
              mode="student"
              currentUserId={user.id}
              onSelectEmptySeat={handleEmptyDeskClick}
            />
          )}
        </div>

        <div
          role="tabpanel"
          aria-labelledby="stu-tab-homework"
          hidden={activeSection !== 'homework'}
        >
          {activeSection === 'homework' && (
            <HomeworkBoard
              classId={classId}
              homework={currentClassroom.homework}
              canAlwaysEdit={false}
              allowLeaderToggle={true}
              authorName={user.fullName}
            />
          )}
        </div>

        <div
          role="tabpanel"
          aria-labelledby="stu-tab-rating"
          hidden={activeSection !== 'rating'}
        >
          {activeSection === 'rating' && (
            <ClassRatingAndAwayPanel
              currentUser={user}
              classId={classId}
              state={state}
              now={now}
            />
          )}
        </div>
      </div>

      {/* Нижняя мобильная панель навигации (только на телефонах) */}
      <nav
        aria-label="Мобильная навигация ученика"
        className="md:hidden sd-mobile-bar"
      >
        <div className="grid grid-cols-3 gap-1 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setActiveSection('classroom')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
              activeSection === 'classroom'
                ? 'text-slate-900 bg-slate-100'
                : 'text-slate-500'
            }`}
          >
            <LayoutGrid className="w-4 h-4 mb-0.5" aria-hidden="true" />
            <span>Кабинет</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('homework')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
              activeSection === 'homework'
                ? 'text-slate-900 bg-slate-100'
                : 'text-slate-500'
            }`}
          >
            <BookOpen className="w-4 h-4 mb-0.5" aria-hidden="true" />
            <span>Задания</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('rating')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
              activeSection === 'rating'
                ? 'text-slate-900 bg-slate-100'
                : 'text-slate-500'
            }`}
          >
            <Trophy className="w-4 h-4 mb-0.5" aria-hidden="true" />
            <span>Рейтинг и Чат</span>
          </button>
        </div>
      </nav>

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
