import React from 'react';
import { LogOut, Clock } from 'lucide-react';
import {
  formatStudentShortName,
  getEtudeWindowInfo,
  UserAccount,
} from '../services/storageService';

interface HeaderProps {
  user: UserAccount;
  etudeActive?: boolean;
  now?: number;
  onLogout: () => void;
  onOpenSecretPanel: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  etudeActive = true,
  now = Date.now(),
  onLogout,
  onOpenSecretPanel,
}) => {
  const etudeInfo = getEtudeWindowInfo(now);

  const roleLabel =
    user.role === 'student'
      ? `Ученик • ${user.classId}`
      : user.role === 'curator'
      ? `Куратор • ${user.classId}`
      : 'Завуч • 7А–11Б';

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
      {/* Скрытая точка в самом верхнем левом углу экрана для открытия Секретной Админ-Панели */}
      <button
        type="button"
        onClick={onOpenSecretPanel}
        aria-label="Системная панель"
        className="fixed top-0 left-0 w-5 h-5 z-50 opacity-0 cursor-default"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-[3.5rem] py-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenSecretPanel}
            aria-label="StudyDesk Live"
            className="focus:outline-none cursor-default shrink-0"
          >
            <img
              src="./favicon.svg"
              alt="StudyDesk Logo"
              width={32}
              height={32}
              className="w-8 h-8 rounded-lg border border-slate-200/80"
            />
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-semibold text-sm sm:text-base tracking-tight text-slate-900 truncate">
              StudyDesk Live
            </span>

            {etudeActive && (
              <span
                className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                  etudeInfo.phase === 'active_etude'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : etudeInfo.phase === 'after_2030'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="font-mono tabular-nums">
                  {etudeInfo.clockText.slice(0, 5)}
                </span>
                <span className="text-slate-300">•</span>
                <span>
                  {etudeInfo.phase === 'active_etude'
                    ? 'Идёт Этюд (до 20:30)'
                    : etudeInfo.phase === 'after_2030'
                    ? 'Доп. время (до 22:00)'
                    : 'Этюд 19:00–20:30'}
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200/80 text-xs font-medium">
              {roleLabel}
            </span>
            <div className="text-right leading-tight">
              <div className="text-xs font-semibold text-slate-900">
                {formatStudentShortName(user.fullName)}
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                @{user.username}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-200/90 text-xs font-medium transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Выйти</span>
          </button>
        </div>
      </div>
    </header>
  );
};
