import React, { useState } from 'react';
import {
  Search,
  FolderKey,
  Download,
  Building2,
  LayoutGrid,
  Trophy,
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

type HostSection = 'overview' | 'room' | 'rating';

export const HostDashboard: React.FC<HostDashboardProps> = ({
  user,
  state,
  now,
  onOpenSecretPanel,
}) => {
  const [activeSection, setActiveSection] = useState<HostSection>('overview');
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

  const handleInspectClass = (cid: ClassId) => {
    setInspectedClassId(cid);
    setActiveSection('room');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-10 space-y-5">
      {/* Светлая минималистичная шапка Завуча */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_2px_0_rgb(15_23_42/0.03)] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold text-slate-900">
              Панель Завуча • Мониторинг школы (7А–11Б)
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-mono">
              QR-дата: {getTodayDateKey()}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Официальный Этюд 19:00–20:30 (автоматический стоп в 20:30, закрытие
            в 22:00)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadEtudeReportCSV(state, undefined, now)}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 text-xs font-medium transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Общий отчёт (CSV)</span>
          </button>

          <button
            type="button"
            onClick={() => storageService.toggleEtudeMode()}
            className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
              state.etudeModeActive
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            Этюд: {state.etudeModeActive ? 'ВКЛ' : 'ВЫКЛ'}
          </button>

          <button
            type="button"
            onClick={onOpenSecretPanel}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors cursor-pointer"
          >
            <FolderKey className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Доступы и коды ({state.users.length})</span>
          </button>
        </div>
      </section>

      {/* 5 лаконичных карточек метрик в стиле Stripe */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4">
          <div className="text-xs text-slate-500">Всего учеников в школе</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-slate-900 mt-1">
            {totalRegisteredStudentsInSchool}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4">
          <div className="text-xs text-slate-500">Сейчас за партами</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-slate-900 mt-1">
            {totalPresent}
            <span className="text-sm font-normal text-slate-400">
              {' '}
              / {totalDesksInSchool}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4">
          <div className="text-xs text-slate-500">Подтверждено</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-emerald-700 mt-1">
            {verifiedCount}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4">
          <div className="text-xs text-slate-500">Ожидают куратора</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-amber-700 mt-1">
            {unverifiedCount}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-slate-500">Минут за сессию</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-slate-900 mt-1">
            {Math.round(totalHomeworkSeconds / 60)}
          </div>
        </div>
      </div>

      {/* Десктопные вкладки Завуча */}
      <div
        role="tablist"
        aria-label="Разделы завуча"
        className="hidden md:flex sd-tablist bg-transparent"
      >
        <button
          type="button"
          role="tab"
          id="host-tab-overview"
          aria-selected={activeSection === 'overview'}
          onClick={() => setActiveSection('overview')}
          className="sd-tab inline-flex items-center gap-2"
        >
          <Building2 className="w-4 h-4" aria-hidden="true" />
          <span>Все классы (7А–11Б)</span>
        </button>
        <button
          type="button"
          role="tab"
          id="host-tab-room"
          aria-selected={activeSection === 'room'}
          onClick={() => setActiveSection('room')}
          className="sd-tab inline-flex items-center gap-2"
        >
          <LayoutGrid className="w-4 h-4" aria-hidden="true" />
          <span>План кабинета ({inspectedClassId})</span>
        </button>
        <button
          type="button"
          role="tab"
          id="host-tab-rating"
          aria-selected={activeSection === 'rating'}
          onClick={() => setActiveSection('rating')}
          className="sd-tab inline-flex items-center gap-2"
        >
          <Trophy className="w-4 h-4" aria-hidden="true" />
          <span>ТОП-5 и Локации</span>
        </button>
      </div>

      {/* Содержимое вкладок */}
      <div>
        {/* ВКЛАДКА 1: ВСЕ КЛАССЫ И СПИСКИ ИХ УЧЕНИКОВ */}
        <div
          role="tabpanel"
          aria-labelledby="host-tab-overview"
          hidden={activeSection !== 'overview'}
        >
          {activeSection === 'overview' && (
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_2px_0_rgb(15_23_42/0.03)] p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                    Все классы (7А–11Б) и явка учеников
                  </h2>
                  <p className="text-xs text-slate-500">
                    Нажмите на карточку любого класса, чтобы открыть его план из{' '}
                    {DESKS_PER_CLASS} мест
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
                    className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl bg-slate-50/80 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              {trimmedSearch && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                  <div className="text-xs font-medium text-slate-700">
                    Найдено по запросу «{searchQuery}»:{' '}
                    {filteredStudents.length}
                  </div>
                  {filteredStudents.length === 0 ? (
                    <div className="text-xs text-slate-400">
                      Ученики не найдены.
                    </div>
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
                            onClick={() => handleInspectClass(stu.classId)}
                            className="p-3 rounded-xl bg-white border border-slate-200 hover:border-slate-900 text-left flex items-center justify-between cursor-pointer transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900">
                                {formatStudentShortName(stu.fullName)}{' '}
                                <span className="font-mono text-slate-500">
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

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                {CLASS_IDS.map((cid) => {
                  const room = state.classrooms[cid];
                  const studentsInClass = allSchoolStudents.filter(
                    (u) => u.classId === cid
                  );
                  const seatedDesks = room.desks.filter(
                    (d) => d.occupant !== null
                  );
                  const verifiedInClass = seatedDesks.filter(
                    (d) => d.occupant?.status === 'verified'
                  ).length;
                  const pendingInClass = seatedDesks.filter(
                    (d) => d.occupant?.status === 'pending'
                  ).length;

                  return (
                    <div
                      key={cid}
                      onClick={() => handleInspectClass(cid)}
                      className="p-4 rounded-2xl bg-white border border-slate-200/90 hover:border-slate-900 transition-all cursor-pointer flex flex-col justify-between group"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-base font-semibold text-slate-900">
                            {cid}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-slate-100 text-slate-600">
                            {studentsInClass.length} уч.
                          </span>
                        </div>

                        <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {room.roomName} •{' '}
                          {formatStudentShortName(room.curatorName)}
                        </div>

                        {/* Живая шкала заполненности класса */}
                        <div className="mt-3 space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600">
                            <span>
                              Парты: {seatedDesks.length}/{DESKS_PER_CLASS}
                            </span>
                            {pendingInClass > 0 && (
                              <span className="text-amber-700 font-sans font-medium">
                                Ожид.: {pendingInClass}
                              </span>
                            )}
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden flex">
                            <div
                              style={{
                                width: `${
                                  (verifiedInClass / DESKS_PER_CLASS) * 100
                                }%`,
                              }}
                              className="h-full bg-emerald-500"
                            />
                            <div
                              style={{
                                width: `${
                                  (pendingInClass / DESKS_PER_CLASS) * 100
                                }%`,
                              }}
                              className="h-full bg-amber-400"
                            />
                          </div>
                        </div>

                        {/* Список учеников класса */}
                        <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1 max-h-36 overflow-y-auto">
                          {studentsInClass.length === 0 ? (
                            <div className="text-[11px] text-slate-400">
                              Нет учеников
                            </div>
                          ) : (
                            studentsInClass.map((stu) => {
                              const desk = room.desks.find(
                                (d) =>
                                  d.occupant && d.occupant.studentId === stu.id
                              );
                              return (
                                <div
                                  key={stu.id}
                                  className="flex items-center justify-between text-[11px] py-0.5"
                                >
                                  <span className="font-medium text-slate-700 truncate">
                                    {formatStudentShortName(stu.fullName)}
                                  </span>
                                  <span
                                    className={`text-[10px] font-mono shrink-0 ml-1 ${
                                      desk
                                        ? 'text-emerald-700 font-semibold'
                                        : stu.currentLocationStatus
                                        ? 'text-amber-700'
                                        : 'text-slate-300'
                                    }`}
                                  >
                                    {desk
                                      ? `№${desk.deskNumber}`
                                      : stu.currentLocationStatus
                                      ? 'Вне'
                                      : '—'}
                                  </span>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>

                      <div className="mt-3 pt-2 border-t border-slate-100 text-[11px] font-medium text-slate-500 group-hover:text-slate-900">
                        Открыть план парт →
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* ВКЛАДКА 2: ПЛАН КАБИНЕТА (3 РЯДА ПО 4 ДВУХМЕСТНЫЕ ПАРТЫ) + ЗАДАНИЯ */}
        <div
          role="tabpanel"
          aria-labelledby="host-tab-room"
          hidden={activeSection !== 'room'}
        >
          {activeSection === 'room' && (
            <div className="space-y-5">
              {/* Быстрый переключатель классов */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {CLASS_IDS.map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setInspectedClassId(cid)}
                      className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                        inspectedClassId === cid
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-600'
                      }`}
                    >
                      {cid}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    downloadEtudeReportCSV(state, inspectedClassId, now)
                  }
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-medium cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Отчёт {inspectedClassId} (CSV)</span>
                </button>
              </div>

              <ClassroomFloorplan
                classroom={inspectedRoom}
                now={now}
                mode="staff"
                onConfirmSeat={(seatNum) =>
                  storageService.confirmStudentPresence(
                    inspectedClassId,
                    seatNum
                  )
                }
                onRejectSeat={(seatNum) =>
                  storageService.rejectStudentPresence(
                    inspectedClassId,
                    seatNum
                  )
                }
              />

              <HomeworkBoard
                classId={inspectedClassId}
                homework={inspectedRoom.homework}
                canAlwaysEdit={true}
                allowLeaderToggle={false}
                authorName={user.fullName}
              />
            </div>
          )}
        </div>

        {/* ВКЛАДКА 3: ТОП-5 И ЛОКАЦИИ */}
        <div
          role="tabpanel"
          aria-labelledby="host-tab-rating"
          hidden={activeSection !== 'rating'}
        >
          {activeSection === 'rating' && (
            <ClassRatingAndAwayPanel
              currentUser={user}
              classId={inspectedClassId}
              state={state}
              now={now}
              showAllClassesInChat={true}
            />
          )}
        </div>
      </div>

      {/* Нижняя мобильная панель навигации для Завуча */}
      <nav
        aria-label="Мобильная навигация завуча"
        className="md:hidden sd-mobile-bar"
      >
        <div className="grid grid-cols-3 gap-1 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setActiveSection('overview')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-medium cursor-pointer ${
              activeSection === 'overview'
                ? 'text-slate-900 bg-slate-100'
                : 'text-slate-500'
            }`}
          >
            <Building2 className="w-4 h-4 mb-0.5" aria-hidden="true" />
            <span>Классы</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('room')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-medium cursor-pointer ${
              activeSection === 'room'
                ? 'text-slate-900 bg-slate-100'
                : 'text-slate-500'
            }`}
          >
            <LayoutGrid className="w-4 h-4 mb-0.5" aria-hidden="true" />
            <span>Парты ({inspectedClassId})</span>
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
            <span>ТОП-5</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
