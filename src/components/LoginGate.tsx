import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, ArrowRight } from 'lucide-react';
import { storageService, UserAccount } from '../services/storageService';

interface LoginGateProps {
  onAuthenticated: (user: UserAccount) => void;
  onOpenSecretPanel: () => void;
}

export const LoginGate: React.FC<LoginGateProps> = ({
  onAuthenticated,
  onOpenSecretPanel,
}) => {
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');

  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const [accessCode, setAccessCode] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastInitial, setLastInitial] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get('classCode') || params.get('token');
    if (codeParam) {
      setAccessCode(codeParam);
    }
  }, []);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const res = storageService.login(loginUsername, loginPassword);
    if (res.error || !res.user) {
      setErrorMsg(res.error || 'Ошибка входа');
      return;
    }
    onAuthenticated(res.user);
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const res = storageService.registerWithClassCode({
      username: regUsername,
      accessCode,
      firstName,
      lastInitial,
      password: regPassword,
    });
    if (res.error || !res.user) {
      setErrorMsg(res.error || 'Ошибка создания аккаунта');
      return;
    }
    onAuthenticated(res.user);
  };

  return (
    <div className="min-h-dvh w-full bg-[#F4F7FB] text-slate-900 flex flex-col items-center justify-center p-4 relative">
      {/* Скрытая точка в самом верхнем левом углу для открытия Секретной Панели */}
      <button
        type="button"
        onClick={onOpenSecretPanel}
        aria-label="Системная панель"
        className="fixed top-0 left-0 w-7 h-7 z-40 opacity-0 cursor-default"
      />

      <div className="w-full max-w-[26.5rem]">
        {/* Карточка с контрастной тёмно-синей шапкой и белоснежным телом */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xl shadow-blue-950/5 overflow-hidden">
          <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onOpenSecretPanel}
                aria-label="StudyDesk Live"
                className="focus:outline-none cursor-default rounded-xl shrink-0"
              >
                <img
                  src="./favicon.svg"
                  alt="Логотип StudyDesk Live"
                  width={42}
                  height={42}
                  className="w-10 h-10 rounded-xl border border-blue-400/30 shadow-sm"
                />
              </button>
              <div>
                <h1 className="text-base font-bold tracking-tight text-white">
                  StudyDesk <span className="text-blue-400">Live</span>
                </h1>
                <p className="text-[11px] text-blue-200/80">
                  Школьный контроль и Этюд (19:00–20:30)
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-mono">
              7А–11Б
            </span>
          </div>

          {/* Вкладки Вход / Регистрация */}
          <div
            role="tablist"
            aria-label="Способ авторизации"
            className="sd-tablist px-6 pt-1.5 bg-slate-50/60"
          >
            <button
              type="button"
              role="tab"
              id="auth-tab-login"
              aria-selected={activeTab === 'login'}
              onClick={() => {
                setActiveTab('login');
                setErrorMsg(null);
              }}
              className="sd-tab flex-1 text-center"
            >
              Вход
            </button>
            <button
              type="button"
              role="tab"
              id="auth-tab-register"
              aria-selected={activeTab === 'register'}
              onClick={() => {
                setActiveTab('register');
                setErrorMsg(null);
              }}
              className="sd-tab flex-1 text-center"
            >
              Регистрация
            </button>
          </div>

          <div className="p-6 sm:p-7">
            {errorMsg && (
              <div
                role="alert"
                className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
              >
                {errorMsg}
              </div>
            )}

            {activeTab === 'login' ? (
              <form
                onSubmit={handleLoginSubmit}
                aria-labelledby="auth-tab-login"
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Логин
                  </label>
                  <input
                    id="login-username"
                    name="username"
                    type="text"
                    required
                    autoComplete="username"
                    spellCheck={false}
                    autoCapitalize="none"
                    autoCorrect="off"
                    enterKeyHint="next"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="Ваш логин"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-50/70 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Пароль
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      name="password"
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      enterKeyHint="done"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Ваш пароль"
                      className="w-full min-h-[42px] pl-3.5 pr-10 py-2 rounded-xl bg-slate-50/70 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((v) => !v)}
                      aria-label={
                        showLoginPassword ? 'Скрыть пароль' : 'Показать пароль'
                      }
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-blue-600 rounded-lg cursor-pointer"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm shadow-blue-600/20 flex items-center justify-center gap-2 transition-colors cursor-pointer mt-2"
                >
                  <span>Войти в систему</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleRegisterSubmit}
                aria-labelledby="auth-tab-register"
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="reg-class-code"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Код класса
                  </label>
                  <input
                    id="reg-class-code"
                    name="classCode"
                    type="text"
                    required
                    spellCheck={false}
                    autoCapitalize="characters"
                    autoCorrect="off"
                    enterKeyHint="next"
                    value={accessCode}
                    onChange={(e) => setAccessCode(e.target.value)}
                    placeholder="Код вашего класса (7А–11Б)"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-blue-50/50 border border-blue-200 text-sm font-mono font-semibold uppercase text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition"
                  />
                </div>

                <div className="grid grid-cols-12 gap-3">
                  <div className="col-span-8">
                    <label
                      htmlFor="reg-first-name"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Имя
                    </label>
                    <input
                      id="reg-first-name"
                      name="given-name"
                      type="text"
                      required
                      autoComplete="given-name"
                      enterKeyHint="next"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Имя"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-50/70 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition"
                    />
                  </div>

                  <div className="col-span-4">
                    <label
                      htmlFor="reg-last-initial"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Фамилия (1 б.)
                    </label>
                    <input
                      id="reg-last-initial"
                      name="family-initial"
                      type="text"
                      required
                      maxLength={1}
                      enterKeyHint="next"
                      value={lastInitial}
                      onChange={(e) =>
                        setLastInitial(e.target.value.toUpperCase())
                      }
                      placeholder="А"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-slate-50/70 border border-slate-200 text-sm text-center font-semibold uppercase text-slate-900 placeholder:font-normal placeholder:text-slate-300 focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-username"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Логин
                  </label>
                  <input
                    id="reg-username"
                    name="username"
                    type="text"
                    required
                    autoComplete="username"
                    spellCheck={false}
                    autoCapitalize="none"
                    autoCorrect="off"
                    enterKeyHint="next"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    placeholder="Придумайте логин"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-50/70 border border-slate-200 text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Пароль
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      name="new-password"
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      enterKeyHint="done"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Придумайте пароль"
                      className="w-full min-h-[42px] pl-3.5 pr-10 py-2 rounded-xl bg-slate-50/70 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((v) => !v)}
                      aria-label={
                        showRegPassword ? 'Скрыть пароль' : 'Показать пароль'
                      }
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-blue-600 rounded-lg cursor-pointer"
                    >
                      {showRegPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm shadow-blue-600/20 flex items-center justify-center gap-2 transition-colors cursor-pointer mt-2"
                >
                  <span>Создать аккаунт</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
