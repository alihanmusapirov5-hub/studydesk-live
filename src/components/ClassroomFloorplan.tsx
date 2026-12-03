import React from 'react';
import { Check, X, Pause } from 'lucide-react';
import {
  ClassroomData,
  DESKS_PER_CLASS,
  Desk,
  formatDuration,
  formatStudentShortName,
  getLiveElapsedSeconds,
} from '../services/storageService';

interface ClassroomFloorplanProps {
  classroom: ClassroomData;
  now: number;
  mode: 'student' | 'staff';
  currentUserId?: string;
  onSelectEmptySeat?: (seatNumber: number) => void;
  onConfirmSeat?: (seatNumber: number) => void;
  onRejectSeat?: (seatNumber: number) => void;
}

const ROW_COLUMNS = [
  { title: '1-й ряд • у окна', startSeat: 1 },
  { title: '2-й ряд • центральный', startSeat: 9 },
  { title: '3-й ряд • у двери', startSeat: 17 },
];

export const ClassroomFloorplan: React.FC<ClassroomFloorplanProps> = ({
  classroom,
  now,
  mode,
  currentUserId,
  onSelectEmptySeat,
  onConfirmSeat,
  onRejectSeat,
}) => {
  const deskByNumber = new Map<number, Desk>();
  classroom.desks.forEach((d) => deskByNumber.set(d.deskNumber, d));

  const seatedDesks = classroom.desks.filter((d) => d.occupant !== null);
  const verifiedCount = seatedDesks.filter(
    (d) => d.occupant?.status === 'verified'
  ).length;
  const pendingCount = seatedDesks.filter(
    (d) => d.occupant?.status === 'pending'
  ).length;

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-5">
      {/* Заголовок плана и шкала заполненности класса */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-bold text-slate-900">
              План класса {classroom.classId} • {classroom.roomName}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-mono font-semibold tabular-nums">
              {seatedDesks.length} / {DESKS_PER_CLASS} мест
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Куратор: {formatStudentShortName(classroom.curatorName)} • 3 ряда по
            4 двухместные парты
          </p>
        </div>

        {/* Легенда статусов */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border border-blue-300 bg-white" />
            Свободно
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            Ожидание ({pendingCount})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            Подтверждено ({verifiedCount})
          </span>
        </div>
      </div>

      {/* Тонкая живая шкала заполненности кабинета */}
      <div className="space-y-1.5">
        <div
          role="progressbar"
          aria-label={`Заполненность класса ${classroom.classId}`}
          aria-valuenow={seatedDesks.length}
          aria-valuemin={0}
          aria-valuemax={DESKS_PER_CLASS}
          className="w-full h-2 rounded-full bg-slate-100 overflow-hidden flex"
        >
          <div
            style={{ width: `${(verifiedCount / DESKS_PER_CLASS) * 100}%` }}
            className="h-full bg-blue-600 transition-all duration-300"
          />
          <div
            style={{ width: `${(pendingCount / DESKS_PER_CLASS) * 100}%` }}
            className="h-full bg-amber-400 transition-all duration-300"
          />
        </div>
      </div>

      {/* Ориентация кабинета: Тёмно-синяя учебная доска спереди */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-blue-100 text-[11px] shadow-sm">
        <span className="hidden sm:inline font-mono text-blue-300/80">Окна</span>
        <span className="mx-auto font-semibold tracking-wider uppercase text-white">
          Интерактивная доска • Стол куратора
        </span>
        <span className="hidden sm:inline font-mono text-blue-300/80">Дверь</span>
      </div>

      {/* 3 школьных ряда с проходами между ними */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-6">
        {ROW_COLUMNS.map((colGroup, colIdx) => {
          const doubleDesks = [0, 1, 2, 3].map((pairOffset) => {
            const doubleDeskNumber = colIdx * 4 + pairOffset + 1; // Парта 1..12
            const leftSeatNum = colGroup.startSeat + pairOffset * 2;
            const rightSeatNum = leftSeatNum + 1;
            return {
              doubleDeskNumber,
              leftSeat: deskByNumber.get(leftSeatNum),
              rightSeat: deskByNumber.get(rightSeatNum),
              leftSeatNum,
              rightSeatNum,
            };
          });

          return (
            <div key={colGroup.title} className="space-y-3">
              <div className="text-xs font-semibold text-blue-900/80 text-center pb-1.5 border-b border-blue-100">
                {colGroup.title}
              </div>

              <div className="space-y-3">
                {doubleDesks.map((pair) => (
                  <div
                    key={pair.doubleDeskNumber}
                    className="p-2.5 rounded-2xl bg-slate-50/90 border border-slate-200/90 space-y-2"
                  >
                    <div className="flex items-center justify-between px-1 text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-600">
                        Парта {pair.doubleDeskNumber}
                      </span>
                      <span className="font-mono text-slate-400">
                        места {pair.leftSeatNum}–{pair.rightSeatNum}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { seatNum: pair.leftSeatNum, desk: pair.leftSeat },
                        { seatNum: pair.rightSeatNum, desk: pair.rightSeat },
                      ].map(({ seatNum, desk }) => {
                        const occ = desk?.occupant || null;
                        const isMe =
                          Boolean(occ) && occ?.studentId === currentUserId;

                         if (!occ) {
                          if (mode === 'student' && onSelectEmptySeat) {
                            return (
                              <button
                                key={seatNum}
                                type="button"
                                onClick={() => onSelectEmptySeat(seatNum)}
                                className="min-h-[3.75rem] p-2 rounded-xl bg-white hover:bg-blue-50/60 border border-dashed border-slate-300 hover:border-blue-600 transition-all flex flex-col justify-between text-left cursor-pointer group"
                              >
                                <div className="flex items-center justify-between w-full">
                                  <span className="text-[11px] font-mono font-semibold text-slate-500 group-hover:text-blue-700">
                                    №{seatNum}
                                  </span>
                                  <span className="text-[10px] text-blue-600 opacity-80 group-hover:opacity-100 font-semibold">
                                    + Занять
                                  </span>
                                </div>
                                <span className="text-[11px] text-slate-400 group-hover:text-blue-800">
                                  Свободно
                                </span>
                              </button>
                            );
                          }

                          return (
                            <div
                              key={seatNum}
                              className="min-h-[3.5rem] p-2 rounded-xl bg-white/70 border border-dashed border-slate-200 flex items-center justify-between"
                            >
                              <span className="text-[11px] font-mono text-slate-400">
                                №{seatNum}
                              </span>
                              <span className="text-[10px] text-slate-300">
                                Свободно
                              </span>
                            </div>
                          );
                        }

                        const elapsed = getLiveElapsedSeconds(occ, now);
                        const isVerified = occ.status === 'verified';

                        return (
                          <div
                            key={seatNum}
                            className={`min-h-[5.25rem] p-2.5 rounded-xl bg-white border-2 transition-all flex flex-col justify-between shadow-sm ${
                              isMe
                                ? 'bg-blue-50/40 border-blue-600'
                                : isVerified
                                ? 'border-emerald-400/90'
                                : 'border-amber-400/90'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                                  isMe
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                №{seatNum}
                                {isMe ? ' • Вы' : ''}
                              </span>

                              {mode === 'staff' ? (
                                <div className="flex items-center gap-1">
                                  {!isVerified && onConfirmSeat && (
                                    <button
                                      type="button"
                                      onClick={() => onConfirmSeat(seatNum)}
                                      aria-label={`Подтвердить место ${seatNum}`}
                                      title="Подтвердить присутствие"
                                      className="p-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                                    >
                                      <Check
                                        className="w-3 h-3"
                                        aria-hidden="true"
                                      />
                                    </button>
                                  )}
                                  {onRejectSeat && (
                                    <button
                                      type="button"
                                      onClick={() => onRejectSeat(seatNum)}
                                      aria-label={`Освободить место ${seatNum}`}
                                      title="Снять с парты"
                                      className="p-1 rounded-md bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 cursor-pointer"
                                    >
                                      <X
                                        className="w-3 h-3"
                                        aria-hidden="true"
                                      />
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <span
                                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                                    isVerified
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                                  }`}
                                >
                                  {isVerified ? '✓' : '⏳'}
                                </span>
                              )}
                            </div>

                            <div className="my-1 min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">
                                {formatStudentShortName(occ.studentName)}
                              </div>
                              <div className="text-[11px] text-blue-700 font-medium truncate">
                                {occ.subject}
                              </div>
                            </div>

                            <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-[10px] font-mono tabular-nums">
                              <span className="text-slate-400">
                                {occ.autoPausedAt2030 ? (
                                  <span className="inline-flex items-center gap-0.5 text-amber-700 font-sans font-semibold">
                                    <Pause
                                      className="w-2.5 h-2.5"
                                      aria-hidden="true"
                                    />
                                    20:30
                                  </span>
                                ) : (
                                  occ.arrivedAt
                                )}
                              </span>
                              <span className="font-bold text-slate-900">
                                {formatDuration(elapsed)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
