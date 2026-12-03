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

  const roleBadge = () => {
    if (user.role === 'student') {
      return (
        <span className="px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30 text-xs font-semibold">
          Ученик • {user.classId}
        </span>
      );
    }
    if (user.role === 'curator') {
      return (
        <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 text-xs font-semibold">
          Куратор • {user.classId}
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30 text-xs font-semibold">
        Завуч • 7А–11Б
      </span>
    );
  };

  return (
    <header className="sticky top-0 z-30 bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white border-b border-blue-900/60 shadow-md">
      {/* Скрытая точка в самом верхнем левом углу экрана для открытия Секретной Админ-Панели */}
      <button
        type="button"
        onClick={onOpenSecretPanel}
        aria-label="Системная панель"
        className="fixed top-0 left-0 w-5 h-5 z-50 opacity-0 cursor-default"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-[3.75rem] py-2 flex items-center justify-between gap-3">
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
              width={34}
              height={34}
              className="w-8.5 h-8.5 rounded-xl border border-blue-400/30 shadow-sm"
            />
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-bold text-sm sm:text-base tracking-tight text-white truncate">
              StudyDesk <span className="text-blue-400">Live</span>
            </span>

            {etudeActive && (
              <span
                className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                  etudeInfo.phase === 'active_etude'
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                    : etudeInfo.phase === 'after_2030'
                    ? 'bg-amber-500/20 text-amber-200 border-amber-400/30'
                    : 'bg-blue-500/20 text-blue-200 border-blue-400/30'
                }`}
              >
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="font-mono tabular-nums">
                  {etudeInfo.clockText.slice(0, 5)}
                </span>
                <span className="opacity-50">•</span>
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
            {roleBadge()}
            <div className="text-right leading-tight">
              <div className="text-xs font-semibold text-white">
                {formatStudentShortName(user.fullName)}
              </div>
              <div className="text-[11px] text-blue-300/80 font-mono">
                @{user.username}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-blue-50 text-slate-900 text-xs font-semibold transition-colors cursor-pointer shadow-sm"
          >
            <LogOut className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
            <span>Выйти</span>
          </button>
        </div>
      </div>
    </header>
  );
};
