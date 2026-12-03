import React, { useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  RefreshCw,
  Lock,
  Database,
  RotateCcw,
  KeyRound,
} from 'lucide-react';
import {
  AppState,
  ClassId,
  CLASS_IDS,
  formatStudentShortName,
  getTodayDateKey,
  storageService,
  UserRole,
} from '../services/storageService';
import { CloudDatabaseModal } from './CloudDatabaseModal';
import { ModalDialog } from './ModalDialog';

interface SecretOwnerPanelProps {
  isOpen: boolean;
  state: AppState;
  onClose: () => void;
  onResetAll: () => void;
}

const SECRET_UNLOCK_KEY = 'studydesk_owner_unlocked_v1';

export const SecretOwnerPanel: React.FC<SecretOwnerPanelProps> = ({
  isOpen,
  state,
  onClose,
  onResetAll,
}) => {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SECRET_UNLOCK_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);

  const [newClassId, setNewClassId] = useState<ClassId>('7A');
  const [newRole, setNewRole] = useState<UserRole>('student');
  const [newFirstName, setNewFirstName] = useState('');
  const [newLastInitial, setNewLastInitial] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [adminMsg, setAdminMsg] = useState<string | null>(null);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = pinInput.trim().toLowerCase();
    if (
      clean === 'admin' ||
      clean === '0000' ||
      clean === '1234' ||
      clean === '7777' ||
      clean === 'zavuch'
    ) {
      sessionStorage.setItem(SECRET_UNLOCK_KEY, 'true');
      setUnlocked(true);
      setPinError(false);
    } else {
      setPinError(true);
    }
  };

  const handleAdminCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    setAdminMsg(null);
    const res = storageService.adminCreateUser({
      firstName: newFirstName,
      lastInitial: newLastInitial || 'А',
      username: newUsername,
      password: newPassword,
      role: newRole,
      classId: newClassId,
    });
    if (res.error) {
      setAdminMsg(`Ошибка: ${res.error}`);
      return;
    }
    setAdminMsg(`✓ Аккаунт (@${newUsername}) добавлен в класс ${newClassId}!`);
    setNewFirstName('');
    setNewLastInitial('');
    setNewUsername('');
    setNewPassword('');
  };

  return (
    <>
      <ModalDialog
        isOpen={isOpen}
        onClose={onClose}
        labelledBy="secret-owner-title"
        variant={unlocked ? 'wide' : 'default'}
      >
        {!unlocked ? (
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700">
                  <Lock className="w-4 h-4" aria-hidden="true" />
                </div>
                <h1
                  id="secret-owner-title"
                  className="text-sm font-bold text-slate-900"
                >
                  Панель администратора
                </h1>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть окно"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handlePinSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="secret-master-pin"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Мастер-код доступа
                </label>
                <input
                  id="secret-master-pin"
                  type="password"
                  autoFocus
                  required
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Введите мастер-код"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 font-mono focus:outline-none focus:border-blue-600"
                />
                {pinError && (
                  <span className="text-xs text-rose-600 mt-1 block">
                    Неверный мастер-код
                  </span>
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                Разблокировать
              </button>
            </form>
          </div>
        ) : (
          <div className="flex flex-col max-h-[88vh]">
            <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300">
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h1
                    id="secret-owner-title"
                    className="text-sm sm:text-base font-bold text-white"
                  >
                    Управление доступами, кабинетами и кодами классов
                  </h1>
                  <p className="text-xs text-blue-200/80">
                    Ежедневная дата QR-ключей: {getTodayDateKey()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCloudModalOpen(true)}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/20 cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Supabase БД</span>
                </button>

                <button
                  type="button"
                  onClick={onResetAll}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-semibold border border-rose-400/30 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Сброс БД</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Закрыть панель администратора"
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  <span>Закрыть</span>
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto">
              {adminMsg && (
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-950 text-xs font-medium">
                  {adminMsg}
                </div>
              )}

              <form
                onSubmit={handleAdminCreateUser}
                className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5 items-end"
              >
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Класс
                  </label>
                  <select
                    value={newClassId}
                    onChange={(e) => setNewClassId(e.target.value as ClassId)}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-900"
                  >
                    {CLASS_IDS.map((cid) => (
                      <option key={cid} value={cid}>
                        Класс {cid}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Роль
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-900"
                  >
                    <option value="student">Ученик</option>
                    <option value="curator">Куратор</option>
                    <option value="host">Завуч</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Имя
                  </label>
                  <input
                    type="text"
                    required
                    value={newFirstName}
                    onChange={(e) => setNewFirstName(e.target.value)}
                    placeholder="Имя"
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Фамилия (1 б.)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={1}
                    value={newLastInitial}
                    onChange={(e) =>
                      setNewLastInitial(e.target.value.toUpperCase())
                    }
                    placeholder="А"
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-center font-semibold uppercase text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Логин
                  </label>
                  <input
                    type="text"
                    required
                    spellCheck={false}
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Логин"
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-mono text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Пароль
                  </label>
                  <input
                    type="text"
                    required
                    spellCheck={false}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Пароль"
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-mono text-slate-900"
                  />
                </div>

                <button
                  type="submit"
                  className="min-h-[38px] py-1.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Создать</span>
                </button>
              </form>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Таблица 1: Кабинеты, коды классов и QR */}
                <div className="lg:col-span-7 space-y-2">
                  <div
                    id="class-codes-caption"
                    className="text-xs font-bold text-slate-700"
                  >
                    Классы (7А–11Б), номера кабинетов, коды и QR-ключи
                  </div>
                  <div
                    tabIndex={0}
                    role="region"
                    aria-labelledby="class-codes-caption"
                    className="sd-table-region border border-slate-200/90 rounded-2xl bg-white"
                  >
                    <table className="text-left text-xs w-full">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-medium text-slate-500">
                        <tr>
                          <th className="py-2.5 px-3">Класс</th>
                          <th className="py-2.5 px-3">Кабинет</th>
                          <th className="py-2.5 px-3">Код Уч.</th>
                          <th className="py-2.5 px-3">Код Кур.</th>
                          <th className="py-2.5 px-3">QR сегодня</th>
                          <th className="py-2.5 px-3 text-right">Чел.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {CLASS_IDS.map((cid) => {
                          const cfg = state.classAccess[cid];
                          const room = state.classrooms[cid];
                          const stuCount = state.users.filter(
                            (u) => u.role === 'student' && u.classId === cid
                          ).length;
                          return (
                            <tr key={cid} className="hover:bg-slate-50/70">
                              <th
                                scope="row"
                                className="py-2 px-3 font-bold text-slate-900 bg-white"
                              >
                                {cid}
                              </th>
                              <td className="py-2 px-3">
                                <input
                                  type="text"
                                  defaultValue={room.roomName}
                                  aria-label={`Кабинет класса ${cid}`}
                                  onBlur={(e) =>
                                    storageService.adminUpdateRoomName(
                                      cid,
                                      e.target.value
                                    )
                                  }
                                  className="w-28 min-h-[30px] px-2 py-1 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-blue-600"
                                />
                              </td>
                              <td className="py-2 px-3 font-mono font-semibold text-blue-700">
                                {cfg.studentJoinCode}
                              </td>
                              <td className="py-2 px-3 font-mono text-slate-600">
                                {cfg.curatorJoinCode}
                              </td>
                              <td className="py-2 px-3 font-mono text-slate-800">
                                <div className="flex items-center gap-1.5">
                                  <span>{room.qrToken}</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      storageService.regenerateRoomQR(cid)
                                    }
                                    aria-label={`Сменить QR для ${cid}`}
                                    className="p-1 text-slate-400 hover:text-blue-600 cursor-pointer"
                                  >
                                    <RefreshCw
                                      className="w-3 h-3"
                                      aria-hidden="true"
                                    />
                                  </button>
                                </div>
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                                {stuCount}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Таблица 2: Логины и пароли */}
                <div className="lg:col-span-5 space-y-2">
                  <div
                    id="users-credentials-caption"
                    className="text-xs font-bold text-slate-700"
                  >
                    Все логины и пароли в базе ({state.users.length})
                  </div>
                  <div
                    tabIndex={0}
                    role="region"
                    aria-labelledby="users-credentials-caption"
                    className="sd-table-region border border-slate-200/90 rounded-2xl bg-white max-h-96"
                  >
                    <table className="text-left text-xs w-full">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-medium text-slate-500">
                        <tr>
                          <th className="py-2.5 px-3">Имя Ф.</th>
                          <th className="py-2.5 px-3">Роль</th>
                          <th className="py-2.5 px-3">Логин</th>
                          <th className="py-2.5 px-3">Пароль</th>
                          <th className="py-2.5 px-3 text-right"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {state.users.map((u) => (
                          <tr key={u.id} className="hover:bg-slate-50/70">
                            <th
                              scope="row"
                              className="py-2.5 px-3 font-semibold text-slate-900 bg-white"
                            >
                              {formatStudentShortName(u.fullName)}
                            </th>
                            <td className="py-2.5 px-3 text-slate-600">
                              {u.role === 'host'
                                ? 'Завуч'
                                : `${u.classId} • ${
                                    u.role === 'curator' ? 'Куратор' : 'Ученик'
                                  }`}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-medium text-slate-900">
                              {u.username}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-600">
                              {u.password}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  storageService.adminDeleteUser(u.id)
                                }
                                aria-label={`Удалить аккаунт ${u.username}`}
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </ModalDialog>

      <CloudDatabaseModal
        isOpen={cloudModalOpen}
        onClose={() => setCloudModalOpen(false)}
      />
    </>
  );
};
