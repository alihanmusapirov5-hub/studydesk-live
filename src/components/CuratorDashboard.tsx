import React, { useState } from 'react';
import {
  Maximize2,
  Check,
  X,
  RefreshCw,
  QrCode,
  CheckCircle2,
  ShieldAlert,
  Users,
  Download,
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

export const CuratorDashboard: React.FC<CuratorDashboardProps> = ({
  user,
  state,
  now,
}) => {
  const assignedClassId = user.classId;
  const classroom = state.classrooms[assignedClassId];
  const classAccess = state.classAccess[assignedClassId];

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* 1. Контрастная тёмно-синяя шапка Куратора */}
      <section className="rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white p-5 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              Куратор • Класс {assignedClassId}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-500/25 text-blue-200 border border-blue-400/30">
              Код рег.: {classAccess.studentJoinCode}
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold mt-1.5">
            Класс {assignedClassId} ({classroom.roomName}) • Куратор:{' '}
            {formatStudentShortName(user.fullName)}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3.5 py-2 rounded-xl bg-blue-950/80 border border-blue-800 text-xs font-mono">
            За партами:{' '}
            <strong>
              {seatedOccupants.length}/{DESKS_PER_CLASS}
            </strong>{' '}
            (подтв.: {verifiedOccupants.length})
          </div>

          <button
            type="button"
            onClick={() =>
              downloadEtudeReportCSV(state, assignedClassId, now)
            }
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Отчёт (CSV)</span>
          </button>

          <button
            type="button"
            onClick={() => setFullscreenQR(true)}
            className="inline-flex items-center gap-2 min-h-[38px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Умный экран доски (QR)</span>
          </button>
        </div>
      </section>

      {/* 2. Блок QR-кода сегодня + Двухэтапная проверка присутствия */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-900 flex items-center gap-1.5">
                <QrCode
                  className="w-4 h-4 text-blue-600"
                  aria-hidden="true"
                />
                QR-ключ сегодня ({getTodayDateKey()})
              </span>
              <button
                type="button"
                onClick={() => storageService.regenerateRoomQR(assignedClassId)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Сменить</span>
              </button>
            </div>

            <div className="my-4 p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 flex flex-col items-center justify-center">
              <div className="p-3 bg-white rounded-xl border border-slate-200/90 shadow-sm">
                <QRCodeSVG value={boardQrUrl} size={160} level="M" />
              </div>
              <div className="mt-3 w-full grid grid-cols-2 gap-2 text-center">
                <div className="p-2 rounded-xl bg-blue-50/70 border border-blue-200/80">
                  <div className="text-[10px] text-blue-600 font-medium">
                    Ключ места
                  </div>
                  <div className="text-xs font-mono font-bold text-blue-950">
                    {classroom.qrToken}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-white border border-slate-200/80">
                  <div className="text-[10px] text-slate-400">Код класса</div>
                  <div className="text-xs font-mono font-bold text-slate-900">
                    {classAccess.studentJoinCode}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFullscreenQR(true)}
            className="w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Вывести QR на доску (Во весь экран)</span>
          </button>
        </div>

        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Двухэтапное подтверждение присутствия • {assignedClassId}
                </h2>
                <p className="text-xs text-slate-500">
                  Проверьте, что ученик сидит за партой, и нажмите «Подтвердить»
                </p>
              </div>

              {pendingOccupants.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    storageService.confirmAllInClass(assignedClassId)
                  }
                  className="min-h-[36px] px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer shadow-sm"
                >
                  Подтвердить всех ({pendingOccupants.length})
                </button>
              )}
            </div>

            <div className="mt-4 space-y-2.5 max-h-64 overflow-y-auto">
              {sortedOccupants.length === 0 ? (
                <div className="py-10 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
                  В кабинете {assignedClassId} сейчас никто не сидит за партами.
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
                          ? 'bg-amber-50/50 border-amber-200'
                          : 'bg-slate-50/60 border-slate-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                            isPending
                              ? 'bg-amber-500 text-white'
                              : 'bg-blue-600 text-white'
                          }`}
                        >
                          №{occ.deskNumber}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {formatStudentShortName(occ.studentName)}
                            </span>
                            {isPending ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-800 border border-amber-200">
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
                          <div className="text-xs text-slate-600 mt-0.5 truncate">
                            Вход {occ.arrivedAt} •{' '}
                            <strong className="text-blue-700">
                              {occ.subject}
                            </strong>{' '}
                            •{' '}
                            <span className="font-mono tabular-nums font-semibold text-slate-900">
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
                            className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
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
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Снять</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Список учеников класса на Этюд */}
          <div className="mt-4 pt-3.5 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <Users
                  className="w-3.5 h-3.5 text-blue-600"
                  aria-hidden="true"
                />
                Явка всех учеников класса {assignedClassId} (
                {allClassStudents.length} чел.)
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {allClassStudents.length === 0 ? (
                <span className="text-xs text-slate-400">
                  Ученики ещё не зарегистрировались в класс {assignedClassId}.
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
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : stu.currentLocationStatus
                          ? 'bg-amber-50 border-amber-200 text-amber-900'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <strong className="font-semibold">
                        {formatStudentShortName(stu.fullName)}
                      </strong>
                      <span className="text-[11px] opacity-80">
                        {seatedDesk
                          ? `✓ №${seatedDesk.deskNumber}`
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

      {/* 3. Реалистичный план 3 рядов по 4 двухместные парты (24 места) */}
      <ClassroomFloorplan
        classroom={classroom}
        now={now}
        mode="staff"
        onConfirmSeat={(seatNum) =>
          storageService.confirmStudentPresence(assignedClassId, seatNum)
        }
        onRejectSeat={(seatNum) =>
          storageService.rejectStudentPresence(assignedClassId, seatNum)
        }
      />

      {/* 4. Доска заданий на Этюд */}
      <HomeworkBoard
        classId={assignedClassId}
        homework={classroom.homework}
        canAlwaysEdit={true}
        allowLeaderToggle={false}
        authorName={user.fullName}
      />

      {/* 5. ТОП-5 Рейтинг и Чат локаций */}
      <ClassRatingAndAwayPanel
        currentUser={user}
        classId={assignedClassId}
        state={state}
        now={now}
      />

      {/* УМНЫЙ ЭКРАН ДОСКИ ДЛЯ ПРОЕКТОРА */}
      <ModalDialog
        isOpen={fullscreenQR}
        onClose={() => setFullscreenQR(false)}
        labelledBy="smartboard-projector-title"
        variant="projector"
        lightDismiss={false}
      >
        <div className="min-h-dvh w-full bg-[#F4F7FB] text-slate-900 flex flex-col justify-between p-6 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200">
            <div className="flex items-center gap-3.5">
              <img
                src="./favicon.svg"
                alt="StudyDesk"
                width={42}
                height={42}
                className="w-10.5 h-10.5 rounded-xl border border-slate-200"
              />
              <div>
                <h1
                  id="smartboard-projector-title"
                  className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900"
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
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Обновить QR</span>
              </button>
              <button
                type="button"
                onClick={() => setFullscreenQR(false)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Закрыть режим доски</span>
              </button>
            </div>
          </div>

          <div className="my-auto py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center max-w-6xl mx-auto w-full">
            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-sm p-8 flex flex-col items-center text-center">
              <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold mb-4">
                Сканируйте для посадки за парту ({getTodayDateKey()})
              </span>

              <div className="p-4 bg-white rounded-2xl border border-slate-200">
                <QRCodeSVG value={boardQrUrl} size={260} level="M" />
              </div>

              <div className="mt-6 w-full grid grid-cols-2 gap-3">
                <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200">
                  <div className="text-[11px] text-blue-700 font-medium">
                    Ключ посадки сегодня
                  </div>
                  <div className="text-lg font-mono font-bold text-blue-950 mt-0.5">
                    {classroom.qrToken}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500">
                    Код регистрации {assignedClassId}
                  </div>
                  <div className="text-lg font-mono font-bold text-slate-900 mt-0.5">
                    {classAccess.studentJoinCode}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-7 space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                      Текущее время
                    </div>
                    <div className="text-5xl sm:text-6xl font-mono tabular-nums font-bold tracking-tight text-slate-900 mt-1">
                      {etudeInfo.clockText}
                    </div>
                  </div>

                  <div className="text-left sm:text-right">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {etudeInfo.phase === 'active_etude'
                        ? 'До конца Этюда (20:30)'
                        : etudeInfo.phase === 'before_etude'
                        ? 'Расписание Этюда'
                        : 'Статус Этюда'}
                    </div>
                    <div className="text-2xl sm:text-3xl font-mono tabular-nums font-bold text-blue-700 mt-1">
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

                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>
                      Явка в кабинете:{' '}
                      <strong className="text-slate-900 font-mono">
                        {seatedOccupants.length} / {DESKS_PER_CLASS}
                      </strong>{' '}
                      (подтверждено: {verifiedOccupants.length})
                    </span>
                    <span className="font-mono text-blue-700 font-semibold">
                      {etudeInfo.progressPercent}% времени Этюда
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      style={{ width: `${etudeInfo.progressPercent}%` }}
                      className="h-full bg-blue-600 transition-all duration-500"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Pin className="w-4 h-4 text-blue-600" aria-hidden="true" />
                    <span>Задания на сегодняшний Этюд</span>
                  </h2>
                  <span className="text-xs text-slate-400">
                    Авто-стоп в 20:30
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
                        className="p-3.5 rounded-2xl bg-blue-50/40 border border-blue-100"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-900">
                            {hw.subject}
                          </span>
                          <span className="text-blue-700 font-mono">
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

          <div className="text-center text-xs text-slate-500">
            В 20:30 официальный Этюд завершается автоматически. Кто остаётся
            заниматься дальше — нажимает «Продолжить учёбу» вручную (до 22:00).
          </div>
        </div>
      </ModalDialog>
    </div>
  );
};
