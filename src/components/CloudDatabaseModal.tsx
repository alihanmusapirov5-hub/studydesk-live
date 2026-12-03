import React, { useState } from 'react';
import {
  Database,
  Check,
  Copy,
  X,
  Cloud,
  AlertCircle,
  CheckCircle2,
  UploadCloud,
} from 'lucide-react';
import {
  getCloudConfig,
  saveCloudConfig,
  SQL_SCHEMA_SCRIPT,
  pushCloudState,
} from '../services/supabaseClient';
import { storageService } from '../services/storageService';
import { ModalDialog } from './ModalDialog';

interface CloudDatabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CloudDatabaseModal: React.FC<CloudDatabaseModalProps> = ({
  isOpen,
  onClose,
}) => {
  const initialCfg = getCloudConfig();
  const [supabaseUrl, setSupabaseUrl] = useState(initialCfg.supabaseUrl);
  const [supabaseAnonKey, setSupabaseAnonKey] = useState(
    initialCfg.supabaseAnonKey
  );
  const [enabled, setEnabled] = useState(initialCfg.enabled);
  const [copiedSql, setCopiedSql] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const handleCopySql = () => {
    navigator.clipboard.writeText(SQL_SCHEMA_SCRIPT);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const handleSaveAndConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    if (!enabled) {
      saveCloudConfig({ supabaseUrl, supabaseAnonKey, enabled: false });
      setStatusMsg({
        type: 'ok',
        text: 'Переключено в локальный режим (LocalStorage).',
      });
      return;
    }

    if (!supabaseUrl.trim() || !supabaseAnonKey.trim()) {
      setStatusMsg({
        type: 'err',
        text: 'Укажите Project URL и API Key (anon public) из настроек Supabase.',
      });
      return;
    }

    setTesting(true);
    saveCloudConfig({
      supabaseUrl: supabaseUrl.trim(),
      supabaseAnonKey: supabaseAnonKey.trim(),
      enabled: true,
    });

    const syncRes = await storageService.syncFromCloud(true);
    setTesting(false);

    if (!syncRes.ok) {
      setStatusMsg({
        type: 'err',
        text:
          syncRes.error ||
          'Не удалось подключиться к таблице studydesk_prod_state.',
      });
      return;
    }

    setStatusMsg({
      type: 'ok',
      text: '✓ Облачная база данных Supabase успешно подключена!',
    });
  };

  const handleForceUploadLocalToCloud = async () => {
    setTesting(true);
    setStatusMsg(null);
    const res = await pushCloudState(storageService.getState());
    setTesting(false);
    if (res.ok) {
      setStatusMsg({
        type: 'ok',
        text: '✓ Текущая база классов и учеников успешно выгружена в облако Supabase!',
      });
    } else {
      setStatusMsg({
        type: 'err',
        text: res.error || 'Ошибка выгрузки данных в облако',
      });
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      labelledBy="cloud-db-modal-title"
      variant="wide"
    >
      <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300">
            <Database className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h1
              id="cloud-db-modal-title"
              className="text-sm font-bold text-white"
            >
              Облачная база данных PostgreSQL (Supabase)
            </h1>
            <p className="text-xs text-blue-200/80">
              Синхронизация всех классов, парт и аккаунтов между устройствами
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть настройки БД"
          className="p-2 rounded-xl text-blue-200 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
        {statusMsg && (
          <div
            role="alert"
            className={`p-3.5 rounded-xl border text-xs font-medium flex items-start gap-2.5 ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            {statusMsg.type === 'ok' ? (
              <CheckCircle2
                className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="w-4 h-4 text-rose-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              SQL-скрипт таблицы синхронизации
            </span>
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 text-xs font-medium cursor-pointer"
            >
              {copiedSql ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Скопировано</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Копировать SQL</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-3 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] font-mono overflow-x-auto leading-relaxed">
            {SQL_SCHEMA_SCRIPT}
          </pre>
        </div>

        <form onSubmit={handleSaveAndConnect} className="space-y-4">
          <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-900 cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="rounded border-slate-300 text-slate-900"
            />
            <span>Использовать облачную БД Supabase</span>
          </label>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="cloud-supabase-url"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Supabase Project URL
              </label>
              <input
                id="cloud-supabase-url"
                type="url"
                value={supabaseUrl}
                onChange={(e) => setSupabaseUrl(e.target.value)}
                placeholder="https://xxxxxxxxxxxxxxxxxxxx.supabase.co"
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-mono text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="cloud-supabase-key"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Supabase Anon Public Key
              </label>
              <input
                id="cloud-supabase-key"
                type="password"
                value={supabaseAnonKey}
                onChange={(e) => setSupabaseAnonKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-mono text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={testing || !enabled}
              onClick={handleForceUploadLocalToCloud}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-800 border border-slate-200 text-xs font-medium cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" aria-hidden="true" />
              <span>Выгрузить локальные данные в облако</span>
            </button>

            <button
              type="submit"
              disabled={testing}
              className="inline-flex items-center gap-2 min-h-[40px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <Cloud className="w-4 h-4" aria-hidden="true" />
              <span>
                {testing ? 'Проверка связи...' : 'Сохранить настройки'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </ModalDialog>
  );
};
