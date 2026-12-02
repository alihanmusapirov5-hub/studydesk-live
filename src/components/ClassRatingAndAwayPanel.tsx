import React, { useState } from 'react';
import {
  Trophy,
  MapPin,
  Send,
  Clock,
  CheckCircle2,
  MessageSquare,
} from 'lucide-react';
import {
  AppState,
  AWAY_LOCATIONS,
  ClassId,
  CLASS_IDS,
  DESKS_PER_CLASS,
  formatDuration,
  formatStudentShortName,
  getStudentTotalStudySeconds,
  storageService,
  UserAccount,
} from '../services/storageService';

interface ClassRatingAndAwayPanelProps {
  currentUser: UserAccount;
  classId: ClassId;
  state: AppState;
  now: number;
  showAllClassesInChat?: boolean;
}

export const ClassRatingAndAwayPanel: React.FC<
  ClassRatingAndAwayPanelProps
> = ({
  currentUser,
  classId,
  state,
  now,
  showAllClassesInChat = false,
}) => {
  const [selectedLocation, setSelectedLocation] = useState(AWAY_LOCATIONS[0]);
  const [chatMessage, setChatMessage] = useState('');
  const [ratingTab, setRatingTab] = useState<'students' | 'classes'>(
    'students'
  );

  const targetStudentsPool = showAllClassesInChat
    ? state.users.filter((u) => u.role === 'student')
    : state.users.filter((u) => u.role === 'student' && u.classId === classId);

  const top5Students = targetStudentsPool
    .map((u) => {
      const totalSecs = getStudentTotalStudySeconds(u, state, now);
      const isSeated = state.classrooms[u.classId]?.desks.some(
        (d) => d.occupant && d.occupant.studentId === u.id
      );
      return {
        ...u,
        shortName: formatStudentShortName(u.fullName),
        liveTotalSeconds: totalSecs,
        isSeated,
      };
    })
    .sort((a, b) => b.liveTotalSeconds - a.liveTotalSeconds)
    .slice(0, 5);

  const top5Classes = CLASS_IDS.map((cid) => {
    const studentsOfClass = state.users.filter(
      (u) => u.role === 'student' && u.classId === cid
    );
    const totalClassSeconds = studentsOfClass.reduce(
      (acc, u) => acc + getStudentTotalStudySeconds(u, state, now),
      0
    );
    const seatedNow = state.classrooms[cid].desks.filter(
      (d) => d.occupant !== null
    ).length;
    return {
      classId: cid,
      totalSeconds: totalClassSeconds,
      studentsCount: studentsOfClass.length,
      seatedNow,
    };
  })
    .sort((a, b) => b.totalSeconds - a.totalSeconds)
    .slice(0, 5);

  const relevantMessages = showAllClassesInChat
    ? state.awayMessages
    : state.awayMessages.filter((m) => m.classId === classId);

  const handleSendStatus = (e: React.FormEvent) => {
    e.preventDefault();
    storageService.postAwayStatus({
      user: currentUser,
      locationLabel: selectedLocation,
      message: chatMessage,
    });
    setChatMessage('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Левая карточка: ТОП-5 Рейтинг */}
      <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_2px_0_rgb(15_23_42/0.03)] overflow-hidden">
        <div className="px-5 pt-4 border-b border-slate-200/80">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center text-slate-700">
                <Trophy className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  ТОП-5 Рейтинг Этюда
                </h3>
                <p className="text-xs text-slate-500">
                  Лучшие показатели по времени самоподготовки
                </p>
              </div>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Норма: 90 мин
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Категория рейтинга"
            className="sd-tablist -mx-5 px-5 border-b-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={ratingTab === 'students'}
              onClick={() => setRatingTab('students')}
              className="sd-tab"
            >
              Ученики (ТОП-5)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={ratingTab === 'classes'}
              onClick={() => setRatingTab('classes')}
              className="sd-tab"
            >
              Классы (ТОП-5)
            </button>
          </div>
        </div>

        <div className="p-4 divide-y divide-slate-100">
          {ratingTab === 'students' ? (
            top5Students.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-xs">
                Пока нет данных для формирования ТОП-5.
              </div>
            ) : (
              top5Students.map((stu, idx) => {
                const rank = idx + 1;
                return (
                  <div
                    key={stu.id}
                    className="py-3 px-2 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono font-semibold text-xs shrink-0 border ${
                          rank === 1
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {rank}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 flex flex-wrap items-center gap-2">
                          <span className="truncate">{stu.shortName}</span>
                          <span className="px-1.5 py-0.5 rounded-md text-[11px] font-mono bg-slate-100 text-slate-600">
                            {stu.classId}
                          </span>
                          {stu.isSeated && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                              <CheckCircle2
                                className="w-3 h-3"
                                aria-hidden="true"
                              />
                              За партой
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 truncate">
                          {stu.currentLocationStatus || 'Вне парты'}
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div className="text-sm font-semibold text-slate-900 flex items-center justify-end gap-1">
                        <Clock
                          className="w-3.5 h-3.5 text-slate-400"
                          aria-hidden="true"
                        />
                        {formatDuration(stu.liveTotalSeconds)}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {Math.round(stu.liveTotalSeconds / 60)} мин
                      </div>
                    </div>
                  </div>
                );
              })
            )
          ) : (
            top5Classes.map((item, idx) => (
              <div
                key={item.classId}
                className="py-3 px-2 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-semibold border ${
                      idx === 0
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      Класс {item.classId}
                    </div>
                    <div className="text-xs text-slate-500">
                      За партами: {item.seatedNow}/{DESKS_PER_CLASS} • Учеников:{' '}
                      {item.studentsCount}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-sm font-semibold text-slate-900">
                    {Math.round(item.totalSeconds / 60)} мин
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {formatDuration(item.totalSeconds)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Правая карточка: Чат-отметка вне кабинета */}
      <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_2px_0_rgb(15_23_42/0.03)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center text-slate-700">
              <MapPin className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Локации вне кабинета
              </h3>
              <p className="text-xs text-slate-500">
                Отметьтесь здесь, если во время Этюда вы не в классе
              </p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-slate-100 text-slate-600">
            {relevantMessages.length}
          </span>
        </div>

        <form
          onSubmit={handleSendStatus}
          className="p-4 bg-slate-50/60 border-b border-slate-200/80 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-5">
              <label
                htmlFor="away-location-select"
                className="block text-[11px] font-medium text-slate-600 mb-1"
              >
                Где я сейчас
              </label>
              <select
                id="away-location-select"
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-900 focus:outline-none focus:border-slate-900"
              >
                {AWAY_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-7">
              <label
                htmlFor="away-comment-input"
                className="block text-[11px] font-medium text-slate-600 mb-1"
              >
                Пояснение для куратора
              </label>
              <div className="flex gap-2">
                <input
                  id="away-comment-input"
                  type="text"
                  enterKeyHint="send"
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                  placeholder="Кабинет или причина..."
                  className="flex-1 min-w-0 min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                />
                <button
                  type="submit"
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Отметить</span>
                </button>
              </div>
            </div>
          </div>
        </form>

        <div className="p-4 space-y-2.5 max-h-72 overflow-y-auto">
          {relevantMessages.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-xs flex flex-col items-center gap-1.5">
              <MessageSquare
                className="w-5 h-5 text-slate-300"
                aria-hidden="true"
              />
              <span>Отметок вне кабинета пока нет.</span>
            </div>
          ) : (
            relevantMessages.map((msg) => (
              <div
                key={msg.id}
                className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/70 flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {formatStudentShortName(msg.userName)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono bg-white border border-slate-200 text-slate-600">
                      {msg.classId}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200/80">
                      {msg.locationLabel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{msg.message}</p>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                  {msg.createdAt}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
