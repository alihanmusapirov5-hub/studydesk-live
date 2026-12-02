import React, { useState } from 'react';
import { Pin, Plus, Trash2, X, BookOpen, Calendar } from 'lucide-react';
import {
  ClassId,
  HomeworkItem,
  storageService,
} from '../services/storageService';

interface HomeworkBoardProps {
  classId: ClassId;
  homework: HomeworkItem[];
  canAlwaysEdit: boolean;
  allowLeaderToggle?: boolean;
  authorName: string;
}

export const HomeworkBoard: React.FC<HomeworkBoardProps> = ({
  classId,
  homework,
  canAlwaysEdit,
  allowLeaderToggle = false,
  authorName,
}) => {
  const [isLeaderMode, setIsLeaderMode] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState('Сегодня, 20:30');
  const [pinned, setPinned] = useState(true);

  const canEdit = canAlwaysEdit || isLeaderMode;

  const sortedHomework = [...homework].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return 0;
  });

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) return;
    storageService.addHomework({
      classId,
      subject,
      description,
      deadline,
      pinned,
      authorName,
    });
    setSubject('');
    setDescription('');
    setShowAddForm(false);
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_2px_0_rgb(15_23_42/0.03)] overflow-hidden">
      {/* Светлая академическая шапка доски */}
      <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center text-slate-700 shrink-0">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Задания на Этюд • Класс {classId}
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-mono">
                {homework.length}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              План обязательной вечерней самоподготовки (19:00–20:30)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {allowLeaderToggle && !canAlwaysEdit && (
            <button
              type="button"
              onClick={() => {
                setIsLeaderMode(!isLeaderMode);
                if (isLeaderMode) setShowAddForm(false);
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                isLeaderMode
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              Режим старосты: {isLeaderMode ? 'ВКЛ' : 'ВЫКЛ'}
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors cursor-pointer"
            >
              {showAddForm ? (
                <>
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Закрыть</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Новое задание</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Форма добавления */}
      {canEdit && showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="p-5 bg-slate-50/70 border-b border-slate-200/80 space-y-3.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor={`hw-subject-${classId}`}
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Предмет
              </label>
              <input
                id={`hw-subject-${classId}`}
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Например: Алгебра, Физика, IELTS"
                className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor={`hw-deadline-${classId}`}
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Срок выполнения
              </label>
              <input
                id={`hw-deadline-${classId}`}
                type="text"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                placeholder="Сегодня, 20:30"
                className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor={`hw-desc-${classId}`}
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Описание задания
            </label>
            <textarea
              id={`hw-desc-${classId}`}
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Укажите параграф, номера упражнений или тему..."
              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <span>Закрепить наверху доски</span>
            </label>

            <button
              type="submit"
              className="min-h-[36px] px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors cursor-pointer"
            >
              Опубликовать
            </button>
          </div>
        </form>
      )}

      {/* Список заданий */}
      <div className="divide-y divide-slate-100">
        {sortedHomework.length === 0 ? (
          <div className="py-10 px-4 text-center text-slate-400 text-xs">
            Заданий на Этюд для класса {classId} пока нет.
          </div>
        ) : (
          sortedHomework.map((item) => (
            <div
              key={item.id}
              className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                item.pinned ? 'bg-slate-50/60' : 'bg-white'
              }`}
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {item.pinned && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-medium">
                      <Pin className="w-2.5 h-2.5" aria-hidden="true" />
                      Закреплено
                    </span>
                  )}
                  <span className="text-xs font-semibold text-slate-900">
                    {item.subject}
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <Calendar className="w-3 h-3" aria-hidden="true" />
                    До: {item.deadline}
                  </span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {item.description}
                </p>
              </div>

              {canEdit && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      storageService.togglePinHomework(classId, item.id)
                    }
                    aria-label={
                      item.pinned ? 'Открепить задание' : 'Закрепить задание'
                    }
                    className={`p-2 rounded-xl border text-xs transition-colors cursor-pointer ${
                      item.pinned
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      storageService.deleteHomework(classId, item.id)
                    }
                    aria-label="Удалить задание"
                    className="p-2 rounded-xl bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
};
