import React, { useState } from 'react';
import {
  Trophy,
  MapPin,
  Send,
  Clock,
  Award,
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
  const [sentNotice, setSentNotice] = useState(false);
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

  const awayStudentsNow = targetStudentsPool.filter((u) => {
    const isSeated = state.classrooms[u.classId]?.desks.some(
      (d) => d.occupant && d.occupant.studentId === u.id
    );
    return (
      !isSeated &&
      Boolean(u.currentLocationStatus) &&
      u.currentLocationStatus !== 'Завершил занятие' &&
      !u.currentLocationStatus?.startsWith('Этюд завершён')
    );
  });

  const relevantMessages = showAllClassesInChat
    ? state.awayMessages
    : state.awayMessages.filter((m) => m.classId === classId);

  const requiresRoomDetail =
    selectedLocation.startsWith('Другой кабинет') ||
    selectedLocation.startsWith('У учителя');

  const handleSendStatus = (e: React.FormEvent) => {
    e.preventDefault();
    storageService.postAwayStatus({
      user: currentUser,
      locationLabel: selectedLocation,
      message: chatMessage,
    });
    setChatMessage('');
    setSentNotice(true);
    window.setTimeout(() => setSentNotice(false), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Левая карточка: ТОП-5 Рейтинг */}
      <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col justify-between">
        <div>
          <div className="px-5 py-4 bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8.5 h-8.5 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300">
                <Trophy className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">
                  ТОП-5 Рейтинг учёбы на Этюде
                </h3>
                <p className="text-[11px] text-blue-200/80">
                  Лидеры по времени самоподготовки (19:00–20:30)
                </p>
              </div>
            </div>

            <div className="flex bg-blue-950/80 border border-blue-800/80 p-1 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => setRatingTab('students')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  ratingTab === 'students'
                    ? 'bg-blue-600 text-white'
                    : 'text-blue-200 hover:text-white'
                }`}
              >
                ТОП-5 Учеников
              </button>
              <button
                type="button"
                onClick={() => setRatingTab('classes')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  ratingTab === 'classes'
                    ? 'bg-blue-600 text-white'
                    : 'text-blue-200 hover:text-white'
                }`}
              >
                ТОП-5 Классов
              </button>
            </div>
          </div>

          <div className="p-4 divide-y divide-slate-100">
            {ratingTab === 'students' ? (
              top5Students.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  Пока нет данных для формирования ТОП-5.
                </div>
              ) : (
                top5Students.map((stu, idx) => {
                  const rank = idx + 1;
                  return (
                    <div
                      key={stu.id}
                      className="py-3 px-2 flex items-center justify-between gap-3 hover:bg-blue-50/30 rounded-xl transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono font-bold text-xs shrink-0 border ${
                            rank === 1
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : rank === 2
                              ? 'bg-blue-50 text-blue-800 border-blue-200'
                              : rank === 3
                              ? 'bg-orange-50 text-orange-800 border-orange-200'
                              : 'bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          #{rank}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 flex flex-wrap items-center gap-2">
                            <span className="truncate">{stu.shortName}</span>
                            <span className="px-1.5 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-blue-50 text-blue-700 border border-blue-100">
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
                        <div className="text-sm font-bold text-blue-700 flex items-center justify-end gap-1">
                          <Clock
                            className="w-3.5 h-3.5 text-blue-500"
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
                  className="py-3 px-2 flex items-center justify-between gap-3 hover:bg-blue-50/30 rounded-xl"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold border ${
                        idx === 0
                          ? 'bg-amber-100 text-amber-800 border-amber-300'
                          : 'bg-blue-50 text-blue-700 border-blue-200'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        Класс {item.classId}
                      </div>
                      <div className="text-xs text-slate-500">
                        За партами: {item.seatedNow}/{DESKS_PER_CLASS} •
                        Учеников: {item.studentsCount}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-sm font-bold text-blue-700">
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
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200/80 flex items-center justify-between text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <Award className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <span>Официальный Этюд: 19:00 – 20:30</span>
          </span>
          <span className="font-mono font-semibold text-blue-800">
            Норма: 90 мин
          </span>
        </div>
      </section>

      {/* Правая карточка: Где я, если не в классе (Отметка вне кабинета) */}
      <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col justify-between">
        <div>
          <div className="px-5 py-4 bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8.5 h-8.5 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
                <MapPin className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">
                  Не в классе на Этюде? Напишите, где вы сейчас
                </h3>
                <p className="text-[11px] text-blue-200/80">
                  Отметка для куратора и завуча (библиотека, консультация, другой кабинет)
                </p>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-blue-500/25 text-blue-200">
              {relevantMessages.length}
            </span>
          </div>

          <form
            onSubmit={handleSendStatus}
            className="p-4 bg-blue-50/35 border-b border-slate-200/80 space-y-3"
          >
            {sentNotice && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>Ваша локация отправлена куратору и завучу!</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-5">
                <label
                  htmlFor="away-location-select"
                  className="block text-[11px] font-semibold text-slate-700 mb-1"
                >
                  Где я сейчас
                </label>
                <select
                  id="away-location-select"
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-600"
                >
                  {AWAY_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      📍 {loc}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-7">
                <label
                  htmlFor="away-comment-input"
                  className="block text-[11px] font-semibold text-slate-700 mb-1"
                >
                  Номер кабинета / у какого учителя
                </label>
                <div className="flex gap-2">
                  <input
                    id="away-comment-input"
                    type="text"
                    required={requiresRoomDetail}
                    enterKeyHint="send"
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    placeholder={
                      requiresRoomDetail
                        ? 'Укажите № кабинета и учителя...'
                        : 'Кабинет или причина (по желанию)...'
                    }
                    className="flex-1 min-w-0 min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                  <button
                    type="submit"
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-sm"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Отметиться</span>
                  </button>
                </div>
              </div>
            </div>

            {awayStudentsNow.length > 0 && (
              <div className="pt-2 border-t border-blue-200/60 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-600">
                  Сейчас вне класса ({awayStudentsNow.length}):
                </span>
                {awayStudentsNow.map((stu) => (
                  <span
                    key={stu.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900"
                  >
                    <strong>{formatStudentShortName(stu.fullName)}</strong>
                    {showAllClassesInChat && (
                      <span className="font-mono text-[10px] text-amber-700">
                        ({stu.classId})
                      </span>
                    )}
                    <span>• {stu.currentLocationStatus}</span>
                  </span>
                ))}
              </div>
            )}
          </form>

          <div className="p-4 space-y-2.5 max-h-64 overflow-y-auto">
            {relevantMessages.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs flex flex-col items-center gap-1.5">
                <MessageSquare
                  className="w-5 h-5 text-slate-300"
                  aria-hidden="true"
                />
                <span>Пока никто не отмечался вне кабинета.</span>
              </div>
            ) : (
              relevantMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        {formatStudentShortName(msg.userName)}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-blue-50 border border-blue-200 text-blue-700">
                        {msg.classId}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200/80">
                        📍 {msg.locationLabel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">{msg.message}</p>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                    {msg.createdAt}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
