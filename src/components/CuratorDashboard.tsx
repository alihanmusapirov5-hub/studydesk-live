import React, { useState } from 'react';
import {
  Maximize2,
  Check,
  X,
  RefreshCw,
  QrCode,
  CheckCircle2,
  ShieldAlert,
  Clock,
  Users,
  Download,
  LayoutGrid,
  BookOpen,
  Trophy,
  Pin,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AppState,
  DESKS_PER_CLASS,
  DeskOccupant,
  downloadEtudeReportCSV,
  formatDuration,
  formatStudentShortName,
  getEtudeWindowInfo,
  getLiveElapsedSeconds,
  getTodayDateKey,
  storageService,
  UserAccount,
} from '../services/storageService';
import { HomeworkBoard } from './HomeworkBoard';
import { ClassRatingAndAwayPanel } from './ClassRatingAndAwayPanel';
import { ClassroomFloorplan } from './ClassroomFloorplan';
import { ModalDialog } from './ModalDialog';

interface CuratorDashboardProps {
  user: UserAccount;
  state: AppState;
  now: number;
}

type CuratorSection = 'attendance' | 'homework' | 'rating';

export const CuratorDashboard: React.FC<CuratorDashboardProps> = ({
  user,
  state,
  now,
}) => {
  const assignedClassId = user.classId;
  const classroom = state.classrooms[assignedClassId];
  const classAccess = state.classAccess[assignedClassId];

  const [activeSection, setActiveSection] =
    useState<CuratorSection>('attendance');
  const [fullscreenQR, setFullscreenQR] = useState(false);

  const seatedOccupants: DeskOccupant[] = classroom.desks
    .filter((d) => d.occupant !== null)
    .map((d) => d.occupant!);

  const pendingOccupants = seatedOccupants.filter(
    (o) => o.status === 'pending'
  );
  const verifiedOccupants = seatedOccupants.filter(
    (o) => o.status === 'verified'
  );

  const sortedOccupants = [...seatedOccupants].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'pending' ? -1 : 1;
    return a.deskNumber - b.deskNumber;
  });

  const allClassStudents = state.users.filter(
    (u) => u.role === 'student' && u.classId === assignedClassId
  );

  const boardQrUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?classCode=${classAccess.studentJoinCode}&room=${assignedClassId}&token=${classroom.qrToken}`
      : classroom.qrToken;

  const etudeInfo = getEtudeWindowInfo(now);
  const pinnedHomework = classroom.homework.filter((h) => h.pinned);
  const smartboardHomework =
    pinnedHomework.length > 0
      ? pinnedHomework
      : classroom.homework.slice(0, 3);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-10 space-y-5">
      {/* Светлая карточка-шапка Куратора */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_2px_0_rgb(15_23_42/0.03)] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold text-slate-900">
              Класс {assignedClassId} • {classroom.roomName}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-mono">
              Код класса: {classAccess.studentJoinCode}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Куратор: {formatStudentShortName(user.fullName)} • Подтверждено:{' '}
            <strong className="text-slate-900">
              {verifiedOccupants.length}
            </strong>{' '}
            из {seatedOccupants.length} за партами (всего {DESKS_PER_CLASS} мест)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              downloadEtudeReportCSV(state, assignedClassId, now)
            }
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 text-xs font-medium transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Отчёт Этюда (CSV)</span>
          </button>

          <button
            type="button"
            onClick={() => setFullscreenQR(true)}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Умный экран доски (QR)</span>
          </button>
        </div>
      </section>

      {/* Вкладки сверху на ПК */}
      <div
        role="tablist"
        aria-label="Разделы куратора"
        className="hidden md:flex sd-tablist bg-transparent"
      >
        <button
          type="button"
          role="tab"
          id="cur-tab-attendance"
          aria-selected={activeSection === 'attendance'}
          onClick={() => setActiveSection('attendance')}
          className="sd-tab inline-flex items-center gap-2"
        >
          <LayoutGrid className="w-4 h-4" aria-hidden="true" />
          <span>
            Кабинет и явка ({seatedOccupants.length}/{DESKS_PER_CLASS})
          </span>
          {pendingOccupants.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold">
              {pendingOccupants.length}
            </span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          id="cur-tab-homework"
          aria-selected={activeSection === 'homework'}
          onClick={() => setActiveSection('homework')}
          className="sd-tab inline-flex items-center gap-2"
        >
          <BookOpen className="w-4 h-4" aria-hidden="true" />
          <span>Задания ({classroom.homework.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          id="cur-tab-rating"
          aria-selected={activeSection === 'rating'}
          onClick={() => setActiveSection('rating')}
          className="sd-tab inline-flex items-center gap-2"
        >
          <Trophy className="w-4 h-4" aria-hidden="true" />
          <span>Рейтинг и Локации</span>
        </button>
      </div>

      {/* Содержимое разделов */}
      <div>
        <div
          role="tabpanel"
          aria-labelledby="cur-tab-attendance"
          hidden={activeSection !== 'attendance'}
        >
          {activeSection === 'attendance' && (
            <div className="space-y-6">
              {/* Верхний ряд: Карточка QR + Очередь подтверждения */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* 1. Ежедневный QR-ключ */}
                <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_2px_0_rgb(15_23_42/0.03)] p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                        <QrCode
                          className="w-4 h-4 text-slate-700"
                          aria-hidden="true"
                        />
                        QR-ключ сегодня ({getTodayDateKey()})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          storageService.regenerateRoomQR(assignedClassId)
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        <span>Обновить</span>
                      </button>
                    </div>

                    <div className="my-4 p-4 rounded-2xl bg-slate-50/70 border border-slate-200/70 flex flex-col items-center justify-center">
                      <div className="p-3 bg-white rounded-xl border border-slate-200/80">
                        <QRCodeSVG value={boardQrUrl} size={156} level="M" />
                      </div>
                      <div className="mt-3 w-full grid grid-cols-2 gap-2 text-center">
                        <div className="p-2 rounded-xl bg-white border border-slate-200/80">
                          <div className="text-[10px] text-slate-400">
                            Ключ места
                          </div>
                          <div className="text-xs font-mono font-semibold text-slate-900">
                            {classroom.qrToken}
                          </div>
                        </div>
                        <div className="p-2 rounded-xl bg-white border border-slate-200/80">
                          <div className="text-[10px] text-slate-400">
                            Код класса
                          </div>
                          <div className="text-xs font-mono font-semibold text-slate-900">
                            {classAccess.studentJoinCode}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setFullscreenQR(true)}
                    className="w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Открыть на доске во весь экран</span>
                  </button>
                </div>

                {/* 2. Подтверждение присутствия и список явки класса */}
                <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_2px_0_rgb(15_23_42/0.03)] p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                      <div>
                        <h2 className="text-sm font-semibold text-slate-900">
                          Двухэтапная проверка присутствия
                        </h2>
                        <p className="text-xs text-slate-500">
                          Подтвердите учеников, фактически сидящих за партами
                        </p>
                      </div>

                      {pendingOccupants.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            storageService.confirmAllInClass(assignedClassId)
                          }
                          className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors cursor-pointer"
                        >
                          Подтвердить всех ({pendingOccupants.length})
                        </button>
                      )}
                    </div>

                    <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
                      {sortedOccupants.length === 0 ? (
                        <div className="py-10 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
                          Сейчас никто не сидит за партами в классе{' '}
                          {assignedClassId}.
                        </div>
                      ) : (
                        sortedOccupants.map((occ) => {
                          const isPending = occ.status === 'pending';
                          const elapsed = getLiveElapsedSeconds(occ, now);

                          return (
                            <div
                              key={`${occ.studentId}-${occ.deskNumber}`}
                              className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                                isPending
                                  ? 'bg-amber-50/40 border-amber-200'
                                  : 'bg-white border-slate-200/80'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 font-mono text-xs font-semibold text-slate-800 flex items-center justify-center shrink-0">
                                  №{occ.deskNumber}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-semibold text-slate-900">
                                      {formatStudentShortName(occ.studentName)}
                                    </span>
                                    {isPending ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                                        <ShieldAlert
                                          className="w-3 h-3"
                                          aria-hidden="true"
                                        />
                                        Ожидает
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        <CheckCircle2
                                          className="w-3 h-3"
                                          aria-hidden="true"
                                        />
                                        Подтверждён
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-xs text-slate-500 mt-0.5 truncate">
                                    Вход {occ.arrivedAt} • {occ.subject} •{' '}
                                    <span className="font-mono tabular-nums font-medium text-slate-800">
                                      {formatDuration(elapsed)}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 ml-auto shrink-0">
                                {isPending && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      storageService.confirmStudentPresence(
                                        assignedClassId,
                                        occ.deskNumber
                                      )
                                    }
                                    className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
                                  >
                                    <Check
                                      className="w-3.5 h-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>Подтвердить</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() =>
                                    storageService.rejectStudentPresence(
                                      assignedClassId,
                                      occ.deskNumber
                                    )
                                  }
                                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 text-xs font-medium cursor-pointer"
                                >
                                  <X
                                    className="w-3.5 h-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Снять</span>
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Сводка всех зарегистрированных учеников класса */}
                  <div className="mt-4 pt-3.5 border-t border-slate-100">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        Явка списка класса ({allClassStudents.length} чел.)
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {allClassStudents.length === 0 ? (
                        <span className="text-xs text-slate-400">
                          Ученики ещё не зарегистрировались в класс{' '}
                          {assignedClassId}.
                        </span>
                      ) : (
                        allClassStudents.map((stu) => {
                          const seatedDesk = classroom.desks.find(
                            (d) => d.occupant && d.occupant.studentId === stu.id
                          );
                          return (
                            <span
                              key={stu.id}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs ${
                                seatedDesk
                                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                  : stu.currentLocationStatus
                                  ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                                  : 'bg-slate-50 border-slate-200 text-slate-500'
                              }`}
                            >
                              <strong className="font-medium">
                                {formatStudentShortName(stu.fullName)}
                              </strong>
                              <span className="text-[11px] opacity-80">
                                {seatedDesk
                                  ? `№${seatedDesk.deskNumber}`
                                  : stu.currentLocationStatus || '—'}
                              </span>
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Реалистичный план 3 рядов по 4 двухместные парты */}
              <ClassroomFloorplan
                classroom={classroom}
                now={now}
                mode="staff"
                onConfirmSeat={(seatNum) =>
                  storageService.confirmStudentPresence(
                    assignedClassId,
                    seatNum
                  )
                }
                onRejectSeat={(seatNum) =>
                  storageService.rejectStudentPresence(assignedClassId, seatNum)
                }
              />
            </div>
          )}
        </div>

        <div
          role="tabpanel"
          aria-labelledby="cur-tab-homework"
          hidden={activeSection !== 'homework'}
        >
          {activeSection === 'homework' && (
            <HomeworkBoard
              classId={assignedClassId}
              homework={classroom.homework}
              canAlwaysEdit={true}
              allowLeaderToggle={false}
              authorName={user.fullName}
            />
          )}
        </div>

        <div
          role="tabpanel"
          aria-labelledby="cur-tab-rating"
          hidden={activeSection !== 'rating'}
        >
          {activeSection === 'rating' && (
            <ClassRatingAndAwayPanel
              currentUser={user}
              classId={assignedClassId}
              state={state}
              now={now}
            />
          )}
        </div>
      </div>

      {/* Нижняя мобильная навигация для телефона куратора */}
      <nav
        aria-label="Мобильная навигация куратора"
        className="md:hidden sd-mobile-bar"
      >
        <div className="grid grid-cols-3 gap-1 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setActiveSection('attendance')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-medium cursor-pointer ${
              activeSection === 'attendance'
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
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-medium cursor-pointer ${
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
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-medium cursor-pointer ${
              activeSection === 'rating'
                ? 'text-slate-900 bg-slate-100'
                : 'text-slate-500'
            }`}
          >
            <Trophy className="w-4 h-4 mb-0.5" aria-hidden="true" />
            <span>Рейтинг</span>
          </button>
        </div>
      </nav>

      {/* УМНЫЙ ЭКРАН ДОСКИ ДЛЯ ЭТЮДА (Светлый минимализм для проектора / интерактивной панели) */}
      <ModalDialog
        isOpen={fullscreenQR}
        onClose={() => setFullscreenQR(false)}
        labelledBy="smartboard-projector-title"
        variant="projector"
        lightDismiss={false}
      >
        <div className="min-h-dvh w-full bg-[#F8FAFC] text-slate-900 flex flex-col justify-between p-6 sm:p-10">
          {/* Верхняя строка доски */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200/90">
            <div className="flex items-center gap-3.5">
              <img
                src="./favicon.svg"
                alt="StudyDesk"
                width={40}
                height={40}
                className="w-10 h-10 rounded-xl border border-slate-200"
              />
              <div>
                <h1
                  id="smartboard-projector-title"
                  className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900"
                >
                  Класс {assignedClassId} • {classroom.roomName}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500">
                  Официальный Этюд: 19:00 – 20:30 (автоматическая остановка в
                  20:30)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => storageService.regenerateRoomQR(assignedClassId)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-medium cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Обновить QR</span>
              </button>
              <button
                type="button"
                onClick={() => setFullscreenQR(false)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Закрыть режим доски</span>
              </button>
            </div>
          </div>

          {/* Центральная сетка Умной Доски */}
          <div className="my-auto py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center max-w-6xl mx-auto w-full">
            {/* Левая колонка: Крупный QR-код и коды */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/90 shadow-sm p-8 flex flex-col items-center text-center">
              <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-medium mb-4">
                Сканируйте для посадки за парту ({getTodayDateKey()})
              </span>

              <div className="p-4 bg-white rounded-2xl border border-slate-200/90">
                <QRCodeSVG value={boardQrUrl} size={260} level="M" />
              </div>

              <div className="mt-6 w-full grid grid-cols-2 gap-3">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <div className="text-[11px] text-slate-500">
                    Ключ посадки сегодня
                  </div>
                  <div className="text-lg font-mono font-bold text-slate-900 mt-0.5">
                    {classroom.qrToken}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <div className="text-[11px] text-slate-500">
                    Код регистрации {assignedClassId}
                  </div>
                  <div className="text-lg font-mono font-bold text-slate-900 mt-0.5">
                    {classAccess.studentJoinCode}
                  </div>
                </div>
              </div>
            </div>

            {/* Правая колонка: Живые часы, таймер до 20:30, явка и закреплённые задания */}
            <div className="lg:col-span-7 space-y-6">
              {/* Карточка больших часов и статуса 20:30 */}
              <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-7 space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <div>
                    <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
                      Текущее время
                    </div>
                    <div className="text-5xl sm:text-6xl font-mono tabular-nums font-semibold tracking-tight text-slate-900 mt-1">
                      {etudeInfo.clockText}
                    </div>
                  </div>

                  <div className="text-left sm:text-right">
                    <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
                      {etudeInfo.phase === 'active_etude'
                        ? 'До конца Этюда (20:30)'
                        : etudeInfo.phase === 'before_etude'
                        ? 'Окончание Этюда в 20:30'
                        : 'Статус Этюда'}
                    </div>
                    <div className="text-2xl sm:text-3xl font-mono tabular-nums font-semibold text-slate-900 mt-1">
                      {etudeInfo.phase === 'active_etude' ? (
                        formatDuration(etudeInfo.remainingTo2030Sec)
                      ) : etudeInfo.phase === 'before_etude' ? (
                        '19:00 – 20:30'
                      ) : (
                        <span className="text-amber-700 font-sans text-xl">
                          Завершён в 20:30
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Полоса прогресса Этюда + Счётчик явки */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>
                      Явка в кабинете:{' '}
                      <strong className="text-slate-900 font-mono">
                        {seatedOccupants.length} / {DESKS_PER_CLASS}
                      </strong>{' '}
                      (подтверждено: {verifiedOccupants.length})
                    </span>
                    <span className="font-mono">
                      {etudeInfo.progressPercent}% времени Этюда
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      style={{ width: `${etudeInfo.progressPercent}%` }}
                      className="h-full bg-slate-900 transition-all duration-500"
                    />
                  </div>
                </div>
              </div>

              {/* Закреплённые домашние задания прямо на экране доски */}
              <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <Pin className="w-4 h-4 text-slate-500" aria-hidden="true" />
                    <span>Задания на сегодняшний Этюд</span>
                  </h2>
                  <span className="text-xs text-slate-400">
                    В 20:30 таймер останавливается автоматически
                  </span>
                </div>

                {smartboardHomework.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3">
                    Задания на доску пока не добавлены куратором.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {smartboardHomework.slice(0, 3).map((hw) => (
                      <div
                        key={hw.id}
                        className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/80"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-900">
                            {hw.subject}
                          </span>
                          <span className="text-slate-500 font-mono">
                            {hw.deadline}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-700 mt-1">
                          {hw.description}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="text-center text-xs text-slate-400">
            После 20:30 официальный Этюд завершается у всех автоматически. Те, кто остаётся заниматься дальше, нажимают «Продолжить учёбу» вручную (до 22:00).
          </div>
        </div>
      </ModalDialog>
    </div>
  );
};
