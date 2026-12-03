import React, { useState } from 'react';
import {
  Search,
  FolderKey,
  Download,
  Users,
  MapPin,
} from 'lucide-react';
import {
  AppState,
  ClassId,
  CLASS_IDS,
  DESKS_PER_CLASS,
  DeskOccupant,
  downloadEtudeReportCSV,
  formatStudentShortName,
  getLiveElapsedSeconds,
  getTodayDateKey,
  storageService,
  UserAccount,
} from '../services/storageService';
import { HomeworkBoard } from './HomeworkBoard';
import { ClassRatingAndAwayPanel } from './ClassRatingAndAwayPanel';
import { ClassroomFloorplan } from './ClassroomFloorplan';

interface HostDashboardProps {
  user: UserAccount;
  state: AppState;
  now: number;
  onOpenSecretPanel: () => void;
}

export const HostDashboard: React.FC<HostDashboardProps> = ({
  user,
  state,
  now,
  onOpenSecretPanel,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedClassId, setInspectedClassId] = useState<ClassId>('11B');

  const allSchoolStudents = state.users.filter((u) => u.role === 'student');
  const totalRegisteredStudentsInSchool = allSchoolStudents.length;

  const allOccupants: DeskOccupant[] = [];
  CLASS_IDS.forEach((cid) => {
    state.classrooms[cid].desks.forEach((d) => {
      if (d.occupant) {
        allOccupants.push(d.occupant);
      }
    });
  });

  const totalDesksInSchool = CLASS_IDS.length * DESKS_PER_CLASS; // 240 мест
  const totalPresent = allOccupants.length;
  const verifiedCount = allOccupants.filter(
    (o) => o.status === 'verified'
  ).length;
  const unverifiedCount = allOccupants.filter(
    (o) => o.status === 'pending'
  ).length;
  const totalHomeworkSeconds = allOccupants.reduce(
    (acc, o) => acc + getLiveElapsedSeconds(o, now),
    0
  );

  const trimmedSearch = searchQuery.trim().toLowerCase();
  const filteredStudents = trimmedSearch
    ? allSchoolStudents.filter(
        (u) =>
          u.fullName.toLowerCase().includes(trimmedSearch) ||
          u.classId.toLowerCase().includes(trimmedSearch) ||
          (u.currentLocationStatus || '').toLowerCase().includes(trimmedSearch)
      )
    : [];

  const inspectedRoom = state.classrooms[inspectedClassId];
  const inspectedClassStudents = allSchoolStudents.filter(
    (u) => u.classId === inspectedClassId
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* 1. Тёмно-синяя шапка Завуча */}
      <section className="rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white p-5 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold text-white">
              Панель Завуча • Мониторинг школы (7А–11Б)
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-500/25 border border-blue-400/30 text-blue-200 text-xs font-mono">
              QR-дата: {getTodayDateKey()}
            </span>
          </div>
          <p className="text-xs text-blue-200/80">
            Официальный Этюд 19:00–20:30 (автоматический стоп в 20:30, закрытие
            в 22:00)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => downloadEtudeReportCSV(state, undefined, now)}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Общий отчёт (CSV)</span>
          </button>

          <button
            type="button"
            onClick={() => storageService.toggleEtudeMode()}
            className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              state.etudeModeActive
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                : 'bg-white/10 text-slate-300 border-white/20'
            }`}
          >
            Этюд: {state.etudeModeActive ? 'ВКЛ' : 'ВЫКЛ'}
          </button>

          <button
            type="button"
            onClick={onOpenSecretPanel}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <FolderKey className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Доступы и коды ({state.users.length})</span>
          </button>
        </div>
      </section>

      {/* 2. 5 карточек общей сводки по школе */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white rounded-2xl border border-blue-200/80 shadow-sm p-4">
          <div className="text-xs font-medium text-blue-700">
            Всего учеников в школе
          </div>
          <div className="text-2xl font-mono tabular-nums font-bold text-slate-900 mt-1">
            {totalRegisteredStudentsInSchool}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4">
          <div className="text-xs text-slate-500">Сейчас за партами</div>
          <div className="text-2xl font-mono tabular-nums font-bold text-blue-700 mt-1">
            {totalPresent}
            <span className="text-sm font-normal text-slate-400">
              {' '}
              / {totalDesksInSchool}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4">
          <div className="text-xs text-slate-500">Подтверждено</div>
          <div className="text-2xl font-mono tabular-nums font-bold text-emerald-700 mt-1">
            {verifiedCount}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4">
          <div className="text-xs text-slate-500">Ожидают куратора</div>
          <div className="text-2xl font-mono tabular-nums font-bold text-amber-700 mt-1">
            {unverifiedCount}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-slate-500">Минут за сессию</div>
          <div className="text-2xl font-mono tabular-nums font-bold text-slate-900 mt-1">
            {Math.round(totalHomeworkSeconds / 60)}
          </div>
        </div>
      </div>

      {/* 3. Простой и наглядный список всех классов (7А–11Б) и сколько в них учеников */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Список классов школы (7А–11Б) и количество учеников
            </h2>
            <p className="text-xs text-slate-500">
              Нажмите на любой класс, чтобы посмотреть его учеников, парты и
              задания ниже в этом же окне
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              enterKeyHint="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск ученика, класса или локации..."
              aria-label="Поиск ученика по школе"
              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl bg-slate-50/80 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        {trimmedSearch && (
          <div className="p-4 rounded-xl bg-blue-50/40 border border-blue-200/80 space-y-2.5">
            <div className="text-xs font-semibold text-blue-900">
              Найдено по запросу «{searchQuery}»: {filteredStudents.length}
            </div>
            {filteredStudents.length === 0 ? (
              <div className="text-xs text-slate-500">Ученики не найдены.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {filteredStudents.map((stu) => {
                  const desk = state.classrooms[stu.classId]?.desks.find(
                    (d) => d.occupant && d.occupant.studentId === stu.id
                  );
                  return (
                    <button
                      key={stu.id}
                      type="button"
                      onClick={() => setInspectedClassId(stu.classId)}
                      className="p-3 rounded-xl bg-white border border-slate-200 hover:border-blue-600 text-left flex items-center justify-between cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900">
                          {formatStudentShortName(stu.fullName)}{' '}
                          <span className="font-mono text-blue-700">
                            ({stu.classId})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {desk
                            ? `Место №${desk.deskNumber} • ${desk.occupant?.subject}`
                            : stu.currentLocationStatus || 'Не за партой'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Компактные карточки 10 классов: Класс + Кабинет + Сколько учеников + За партами */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {CLASS_IDS.map((cid) => {
            const room = state.classrooms[cid];
            const studentsInClass = allSchoolStudents.filter(
              (u) => u.classId === cid
            );
            const seatedDesks = room.desks.filter((d) => d.occupant !== null);
            const verifiedInClass = seatedDesks.filter(
              (d) => d.occupant?.status === 'verified'
            ).length;
            const pendingInClass = seatedDesks.filter(
              (d) => d.occupant?.status === 'pending'
            ).length;
            const awayInClass = studentsInClass.filter(
              (u) =>
                Boolean(u.currentLocationStatus) &&
                !room.desks.some(
                  (d) => d.occupant && d.occupant.studentId === u.id
                )
            ).length;
            const isSelected = inspectedClassId === cid;

            return (
              <button
                key={cid}
                type="button"
                onClick={() => setInspectedClassId(cid)}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-blue-50/70 border-blue-600 ring-2 ring-blue-600/15 shadow-sm'
                    : 'bg-white border-slate-200/90 hover:border-blue-400 hover:bg-slate-50/50'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-base font-bold ${
                        isSelected ? 'text-blue-900' : 'text-slate-900'
                      }`}
                    >
                      Класс {cid}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-mono font-bold ${
                        isSelected
                          ? 'bg-blue-600 text-white'
                          : 'bg-blue-50 text-blue-700 border border-blue-100'
                      }`}
                    >
                      {studentsInClass.length} уч.
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-500 mt-1 truncate">
                    {room.roomName} • Куратор:{' '}
                    {formatStudentShortName(room.curatorName)}
                  </div>
                </div>

                <div className="mt-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-700">
                    <span>
                      Парты: <strong>{seatedDesks.length}</strong>/
                      {DESKS_PER_CLASS}
                    </span>
                    {awayInClass > 0 ? (
                      <span className="text-amber-700 font-sans font-medium">
                        Вне: {awayInClass}
                      </span>
                    ) : pendingInClass > 0 ? (
                      <span className="text-amber-700 font-sans font-medium">
                        Ожид.: {pendingInClass}
                      </span>
                    ) : null}
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden flex">
                    <div
                      style={{
                        width: `${(verifiedInClass / DESKS_PER_CLASS) * 100}%`,
                      }}
                      className="h-full bg-blue-600"
                    />
                    <div
                      style={{
                        width: `${(pendingInClass / DESKS_PER_CLASS) * 100}%`,
                      }}
                      className="h-full bg-amber-400"
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Сводка по выбранному классу и его ученикам */}
        <div className="pt-3 border-t border-slate-100 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
              <Users className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>
                Ученики класса {inspectedClassId} ({inspectedRoom.roomName}) —{' '}
                всего {inspectedClassStudents.length} чел.
              </span>
            </div>

            <button
              type="button"
              onClick={() =>
                downloadEtudeReportCSV(state, inspectedClassId, now)
              }
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-semibold cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Скачать отчёт {inspectedClassId} (CSV)</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {inspectedClassStudents.length === 0 ? (
              <span className="text-xs text-slate-400">
                В классе {inspectedClassId} пока нет зарегистрированных учеников.
              </span>
            ) : (
              inspectedClassStudents.map((stu) => {
                const seatedDesk = inspectedRoom.desks.find(
                  (d) => d.occupant && d.occupant.studentId === stu.id
                );
                return (
                  <span
                    key={stu.id}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs ${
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
                    <span className="text-[11px] opacity-85 flex items-center gap-0.5">
                      {seatedDesk ? (
                        `✓ Место №${seatedDesk.deskNumber}`
                      ) : stu.currentLocationStatus ? (
                        <>
                          <MapPin className="w-3 h-3 inline" aria-hidden="true" />
                          <span>{stu.currentLocationStatus}</span>
                        </>
                      ) : (
                        'Не за партой'
                      )}
                    </span>
                  </span>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* 4. План парт выбранного класса (3 ряда по 4 двухместные парты = 24 места) */}
      <ClassroomFloorplan
        classroom={inspectedRoom}
        now={now}
        mode="staff"
        onConfirmSeat={(seatNum) =>
          storageService.confirmStudentPresence(inspectedClassId, seatNum)
        }
        onRejectSeat={(seatNum) =>
          storageService.rejectStudentPresence(inspectedClassId, seatNum)
        }
      />

      {/* 5. Доска заданий выбранного класса */}
      <HomeworkBoard
        classId={inspectedClassId}
        homework={inspectedRoom.homework}
        canAlwaysEdit={true}
        allowLeaderToggle={false}
        authorName={user.fullName}
      />

      {/* 6. Общешкольный ТОП-5 и Лента отметок учеников вне кабинета */}
      <ClassRatingAndAwayPanel
        currentUser={user}
        classId={inspectedClassId}
        state={state}
        now={now}
        showAllClassesInChat={true}
      />
    </div>
  );
};
