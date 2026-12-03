import {
  CloudUserRow,
  deleteCloudUserById,
  fetchCloudState,
  getCloudConfig,
  pushCloudState,
} from './supabaseClient';

export type UserRole = 'student' | 'curator' | 'host';

export type ClassId =
  | '7A'
  | '7B'
  | '8A'
  | '8B'
  | '9A'
  | '9B'
  | '10A'
  | '10B'
  | '11A'
  | '11B';

export const CLASS_IDS: ClassId[] = [
  '7A',
  '7B',
  '8A',
  '8B',
  '9A',
  '9B',
  '10A',
  '10B',
  '11A',
  '11B',
];

export const DESKS_PER_CLASS = 24; // 3 ряда × 4 двухместные парты = 24 места

export type VerificationStatus = 'pending' | 'verified';

export interface UserAccount {
  id: string;
  username: string;
  password: string;
  fullName: string;
  role: UserRole;
  classId: ClassId;
  totalStudySeconds: number;
  currentLocationStatus?: string;
  lastLocationTime?: string;
}

export interface ClassAccessConfig {
  classId: ClassId;
  studentJoinCode: string;
  curatorJoinCode: string;
  boardQrKey: string;
  qrRevision?: number;
}

export interface AwayCheckinMessage {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  classId: ClassId;
  locationLabel: string;
  message: string;
  createdAt: string;
  timestamp: number;
}

export interface DeskOccupant {
  studentId: string;
  studentUsername: string;
  studentName: string;
  classId: ClassId;
  deskNumber: number;
  subject: string;
  status: VerificationStatus;
  arrivedAt: string;
  arrivedDateKey?: string; // YYYY-MM-DD посадки, чтобы ночные/вчерашние сессии закрывались
  arrivedTimestamp: number;
  accumulatedSeconds: number;
  lastTimerStart: number | null;
  timerRunning: boolean;
  overtimeAfter2030?: boolean; // true, если ученик вручную нажал «Продолжить учёбу» после 20:30
  autoPausedAt2030?: boolean; // true, если в 20:30 таймер автоматически остановился по окончании Этюда
}

export interface Desk {
  deskNumber: number; // 1..24
  row: number; // 1..4 (парта в ряду)
  col: number; // 1..6 (колонка: 1-2 ряд у окна, 3-4 центр, 5-6 у стены)
  occupant: DeskOccupant | null;
}

export interface HomeworkItem {
  id: string;
  classId: ClassId;
  subject: string;
  description: string;
  deadline: string;
  pinned: boolean;
  createdAt: string;
  authorName: string;
}

export interface StudyLogEntry {
  id: string;
  studentId: string;
  studentName: string;
  classId: ClassId;
  deskNumber: number;
  arrivedAt: string;
  subject: string;
  status: VerificationStatus | 'completed' | 'rejected';
  totalSeconds: number;
  active: boolean;
}

export interface ClassroomData {
  classId: ClassId;
  roomName: string;
  curatorName: string;
  qrToken: string;
  desks: Desk[];
  homework: HomeworkItem[];
}

export interface AppState {
  version: number;
  roomMapVersion?: number;
  lastQrDate: string;
  etudeModeActive: boolean;
  users: UserAccount[];
  classAccess: Record<ClassId, ClassAccessConfig>;
  classrooms: Record<ClassId, ClassroomData>;
  awayMessages: AwayCheckinMessage[];
  studyLogs: StudyLogEntry[];
  lastUpdated: number;
}

const STORAGE_KEY = 'studydesk_school_prod_v6';
const SESSION_USER_KEY = 'studydesk_school_session_v6';
const PERSISTENT_USER_KEY = 'studydesk_school_remembered_user_v6';
const URL_SCANNED_TOKEN_KEY = 'studydesk_scanned_qr_token_v6';
const URL_SCANNED_ROOM_KEY = 'studydesk_scanned_qr_room_v6';

// При обновлении ROOM_NUMBERS увеличьте ROOM_MAP_VERSION, чтобы номера кабинетов обновились во всех браузерах и в облаке
export const ROOM_MAP_VERSION = 1;

const LEGACY_DEMO_IDS = new Set(['usr-student-11a', 'usr-curator-11a']);

// Лимит одной непрерывной доп. сессии после 20:30 (60 минут = 3600 сек)
const OVERTIME_MAX_RUN_MS = 60 * 60 * 1000;
// Лимит непрерывной дневной сессии без участия (120 минут)
const DAYTIME_MAX_RUN_MS = 120 * 60 * 1000;

export const AWAY_LOCATIONS = [
  'В библиотеке',
  'У учителя / Консультация',
  'Другой кабинет (укажу ниже)',
  'Медпункт',
  'В общежитии',
  'На олимпиаде / мероприятии',
  'Столовая',
  'Опаздываю на 5–10 мин',
];

export function getDateKeyFromEpoch(ms = Date.now()): string {
  const d = new Date(ms);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayDateKey(): string {
  return getDateKeyFromEpoch(Date.now());
}

/**
 * Возвращает timestamp (мс) для заданного часа и минуты того же календарного дня, что и refMs.
 */
export function getDayBoundaryMs(
  refMs: number,
  hours: number,
  minutes: number
): number {
  const d = new Date(refMs);
  d.setHours(hours, minutes, 0, 0);
  return d.getTime();
}

/**
 * Вычисляет верхнюю допустимую границу тикающего таймера (в мс):
 * - Если сессия запущена ДО 20:30 — таймер не может идти дальше 20:30 без ручного нажатия «Продолжить учёбу».
 * - Если сессия продолжена ПОСЛЕ 20:30 (и до 22:00) — таймер ограничен 22:00 или +60 мин (что наступит раньше).
 * - Если сессия запущена для проверки после 22:00 — не более +45 мин и до конца суток 23:59.
 */
export function getRunHardStopMs(startMs: number): {
  cutoffMs: number;
  kind: 'etude_2030' | 'final_2200_or_idle';
} {
  const boundary2030 = getDayBoundaryMs(startMs, 20, 30);
  const boundary2200 = getDayBoundaryMs(startMs, 22, 0);
  const endOfDay = getDayBoundaryMs(startMs, 23, 59);

  if (startMs < boundary2030) {
    return {
      cutoffMs: Math.min(boundary2030, startMs + DAYTIME_MAX_RUN_MS),
      kind: 'etude_2030',
    };
  }
  if (startMs < boundary2200) {
    return {
      cutoffMs: Math.min(boundary2200, startMs + OVERTIME_MAX_RUN_MS),
      kind: 'final_2200_or_idle',
    };
  }
  return {
    cutoffMs: Math.min(endOfDay, startMs + 45 * 60 * 1000),
    kind: 'final_2200_or_idle',
  };
}

export function computeDailyQrToken(
  classId: ClassId,
  dateKey = getTodayDateKey(),
  revision = 0
): string {
  const seedStr = `STUDYDESK-${classId}-${dateKey}-REV-${revision}`;
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const fourDigits = 1000 + (Math.abs(hash) % 9000);
  return `KEY-${classId}-${fourDigits}`;
}

/**
 * Строгая проверка считанного QR-кода или введённого с доски ежедневного ключа.
 * Отклоняет произвольные строки, устаревшие коды и QR-коды чужих классов!
 */
export function validateBoardQrPayload(
  rawInput: string,
  expectedClassId: ClassId,
  expectedQrToken: string
): { valid: boolean; normalizedToken?: string; error?: string } {
  const trimmed = (rawInput || '').trim();
  const targetToken = expectedQrToken.trim().toUpperCase();
  const targetClass = expectedClassId.toUpperCase();

  if (!trimmed) {
    return {
      valid: false,
      error:
        'Наведите камеру на сегодняшний QR-код доски куратора или введите полный ключ с доски.',
    };
  }

  // 1. Если считан URL с доски куратора (?classCode=...&room=...&token=...)
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.includes('token=') ||
    trimmed.includes('room=')
  ) {
    try {
      const urlObj = trimmed.startsWith('http')
        ? new URL(trimmed)
        : new URL(
            trimmed.startsWith('?') ? trimmed : `?${trimmed}`,
            'https://studydesk.local/'
          );
      const roomParam = urlObj.searchParams.get('room')?.trim().toUpperCase();
      const tokenParam = urlObj.searchParams.get('token')?.trim().toUpperCase();

      if (roomParam && roomParam !== targetClass) {
        return {
          valid: false,
          error: `Этот QR-код принадлежит классу ${roomParam}, а ваш класс — ${targetClass}. Отсканируйте QR-код на доске своего кабинета!`,
        };
      }

      if (!tokenParam) {
        return {
          valid: false,
          error:
            'Этот QR-код не является кодом посадки StudyDesk. Наведите камеру на QR-код доски куратора.',
        };
      }

      if (tokenParam !== targetToken) {
        return {
          valid: false,
          error:
            'Устаревший или недействительный QR-код! На доске куратора сегодня действует новый ключ.',
        };
      }

      return { valid: true, normalizedToken: targetToken };
    } catch {
      return {
        valid: false,
        error:
          'Посторонний QR-код. Отсканируйте QR-код с экрана доски вашего куратора.',
      };
    }
  }

  // 2. Если введён или считан текстовый ключ формата KEY-11B-XXXX
  const cleanKey = trimmed.toUpperCase();
  if (cleanKey.startsWith('KEY-')) {
    const parts = cleanKey.split('-');
    if (parts.length >= 3 && parts[1] !== targetClass) {
      return {
        valid: false,
        error: `Этот ключ относится к классу ${parts[1]}, а ваш класс — ${targetClass}.`,
      };
    }
  }

  if (cleanKey !== targetToken) {
    return {
      valid: false,
      error: `Неверный ключ! Наведите камеру на реальный QR-код доски в классе ${targetClass} или введите точный сегодняшний ключ формата KEY-${targetClass}-XXXX с доски.`,
    };
  }

  return { valid: true, normalizedToken: targetToken };
}

export function formatStudentShortName(
  firstNameInput: string,
  lastInitialInput?: string
): string {
  const cleanFirst = firstNameInput.trim();
  if (!cleanFirst) return 'Ученик';
  if (cleanFirst.toLowerCase() === 'не назначен') return 'Не назначен';

  if (lastInitialInput && lastInitialInput.trim()) {
    const initial = lastInitialInput.trim().charAt(0).toUpperCase();
    const firstWord = cleanFirst.split(/\s+/)[0];
    const capFirst = firstWord.charAt(0).toUpperCase() + firstWord.slice(1);
    return `${capFirst} ${initial}.`;
  }

  const parts = cleanFirst.split(/\s+/).filter(Boolean);
  const firstWord = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
  if (parts.length >= 2) {
    const secondInitial = parts[1].replace(/\./g, '').charAt(0).toUpperCase();
    if (secondInitial) {
      return `${firstWord} ${secondInitial}.`;
    }
  }
  return firstWord;
}

function createEmptyDesks(count = DESKS_PER_CLASS): Desk[] {
  const desks: Desk[] = [];
  for (let i = 0; i < count; i++) {
    desks.push({
      deskNumber: i + 1,
      row: Math.floor(i / 6) + 1,
      col: (i % 6) + 1,
      occupant: null,
    });
  }
  return desks;
}

export const ROOM_NUMBERS: Record<ClassId, string> = {
  '7A': 'Кабинет 101',
  '7B': 'Кабинет 102',
  '8A': 'Кабинет 201',
  '8B': 'Кабинет 202',
  '9A': 'Кабинет 205',
  '9B': 'Кабинет 206',
  '10A': 'Кабинет 301',
  '10B': 'Кабинет 302',
  '11A': 'Кабинет 304',
  '11B': 'Кабинет 305',
};

export const DEFAULT_STUDENT_CLASS_CODES: Record<ClassId, string> = {
  '7A': '7A-1001',
  '7B': '7B-1011',
  '8A': '8A-1021',
  '8B': '8B-1031',
  '9A': '9A-1041',
  '9B': '9B-1051',
  '10A': '10A-1061',
  '10B': '10B-1071',
  '11A': '11A-1081',
  '11B': '11B-1091',
};

export const DEFAULT_CURATOR_CLASS_CODES: Record<ClassId, string> = {
  '7A': '7A-9001',
  '7B': '7B-9011',
  '8A': '8A-9021',
  '8B': '8B-9031',
  '9A': '9A-9041',
  '9B': '9B-9051',
  '10A': '10A-9061',
  '10B': '10B-9071',
  '11A': '11A-9081',
  '11B': '11B-9091',
};

function getInitialState(): AppState {
  const todayKey = getTodayDateKey();

  const users: UserAccount[] = [
    {
      id: 'usr-host',
      username: 'zavuch',
      password: 'admin',
      fullName: 'Завуч Ш.',
      role: 'host',
      classId: '11A',
      totalStudySeconds: 0,
    },
  ];

  const classAccess = {} as Record<ClassId, ClassAccessConfig>;
  const classrooms = {} as Record<ClassId, ClassroomData>;

  CLASS_IDS.forEach((cid) => {
    const dailyToken = computeDailyQrToken(cid, todayKey, 0);
    classAccess[cid] = {
      classId: cid,
      studentJoinCode: DEFAULT_STUDENT_CLASS_CODES[cid],
      curatorJoinCode: DEFAULT_CURATOR_CLASS_CODES[cid],
      boardQrKey: dailyToken,
      qrRevision: 0,
    };

    classrooms[cid] = {
      classId: cid,
      roomName: ROOM_NUMBERS[cid],
      curatorName: 'Не назначен',
      qrToken: dailyToken,
      desks: createEmptyDesks(DESKS_PER_CLASS),
      homework: [],
    };
  });

  return {
    version: 6,
    roomMapVersion: ROOM_MAP_VERSION,
    lastQrDate: todayKey,
    etudeModeActive: true,
    users,
    classAccess,
    classrooms,
    awayMessages: [],
    studyLogs: [],
    lastUpdated: 0,
  };
}

/**
 * Математически защищённый расчёт секунд: никогда не считает время сверх 20:30 без ручного продолжения
 * и никогда не считает сверх 22:00 / 60 минут овертайма!
 */
export function getLiveElapsedSeconds(
  occupant: DeskOccupant,
  now = Date.now()
): number {
  if (!occupant.timerRunning || !occupant.lastTimerStart) {
    return occupant.accumulatedSeconds;
  }
  const { cutoffMs } = getRunHardStopMs(occupant.lastTimerStart);
  const effectiveNow = Math.min(now, cutoffMs);
  const delta = Math.max(
    0,
    Math.floor((effectiveNow - occupant.lastTimerStart) / 1000)
  );
  return occupant.accumulatedSeconds + delta;
}

export function getStudentTotalStudySeconds(
  user: UserAccount,
  state: AppState,
  now = Date.now()
): number {
  let activeSecs = 0;
  CLASS_IDS.forEach((cid) => {
    state.classrooms[cid].desks.forEach((d) => {
      if (d.occupant && d.occupant.studentId === user.id) {
        activeSecs += getLiveElapsedSeconds(d.occupant, now);
      }
    });
  });
  return (user.totalStudySeconds || 0) + activeSecs;
}

export function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

/**
 * Информация о текущем окне Этюда (19:00 – 20:30) для живых часов на доске и в шапке.
 */
export function getEtudeWindowInfo(now = Date.now()): {
  phase: 'before_etude' | 'active_etude' | 'after_2030' | 'closed_night';
  remainingTo2030Sec: number;
  progressPercent: number;
  clockText: string;
} {
  const start1900 = getDayBoundaryMs(now, 19, 0);
  const end2030 = getDayBoundaryMs(now, 20, 30);
  const end2200 = getDayBoundaryMs(now, 22, 0);
  const clockText = new Date(now).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  if (now < start1900) {
    return {
      phase: 'before_etude',
      remainingTo2030Sec: Math.max(0, Math.floor((end2030 - now) / 1000)),
      progressPercent: 0,
      clockText,
    };
  }
  if (now < end2030) {
    const total = end2030 - start1900; // 90 min
    const passed = now - start1900;
    return {
      phase: 'active_etude',
      remainingTo2030Sec: Math.max(0, Math.floor((end2030 - now) / 1000)),
      progressPercent: Math.min(100, Math.max(0, Math.round((passed / total) * 100))),
      clockText,
    };
  }
  if (now < end2200) {
    return {
      phase: 'after_2030',
      remainingTo2030Sec: 0,
      progressPercent: 100,
      clockText,
    };
  }
  return {
    phase: 'closed_night',
    remainingTo2030Sec: 0,
    progressPercent: 100,
    clockText,
  };
}

/**
 * Экспорт отчёта по Этюду в CSV (UTF-8 с BOM, открывается напрямую в Microsoft Excel с русскими и казахскими буквами).
 */
export function downloadEtudeReportCSV(
  state: AppState,
  targetClassId?: ClassId,
  now = Date.now()
): void {
  const dateKey = getTodayDateKey();
  const classesToExport = targetClassId ? [targetClassId] : CLASS_IDS;

  const headers = [
    'Дата',
    'Класс',
    'Кабинет',
    'Ученик',
    'Присутствие в классе',
    'Парта / Место',
    'Время входа',
    'Статус куратора',
    'Предмет / Задание',
    'Минут за текущую сессию',
    'Всего минут в рейтинге',
    'Локация / Отметка',
  ];

  const rows: string[][] = [headers];

  classesToExport.forEach((cid) => {
    const room = state.classrooms[cid];
    const classStudents = state.users
      .filter((u) => u.role === 'student' && u.classId === cid)
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru'));

    if (classStudents.length === 0) {
      // Если в классе пока никто не зарегистрирован, проверяем занятые парты
      room.desks.forEach((d) => {
        if (d.occupant) {
          const secs = getLiveElapsedSeconds(d.occupant, now);
          rows.push([
            dateKey,
            cid,
            room.roomName,
            formatStudentShortName(d.occupant.studentName),
            'За партой',
            `Место №${d.deskNumber}`,
            d.occupant.arrivedAt,
            d.occupant.status === 'verified' ? 'Подтверждён' : 'Ожидает',
            d.occupant.subject,
            String(Math.round(secs / 60)),
            String(Math.round(secs / 60)),
            `В классе ${cid}`,
          ]);
        }
      });
      return;
    }

    classStudents.forEach((stu) => {
      const seatedDesk = room.desks.find(
        (d) => d.occupant && d.occupant.studentId === stu.id
      );
      const occ = seatedDesk?.occupant || null;
      const sessionSecs = occ ? getLiveElapsedSeconds(occ, now) : 0;
      const totalSecs = getStudentTotalStudySeconds(stu, state, now);

      rows.push([
        dateKey,
        cid,
        room.roomName,
        formatStudentShortName(stu.fullName),
        occ
          ? 'В кабинете'
          : stu.currentLocationStatus
          ? 'Отметился вне класса'
          : 'Не явился',
        occ ? `Место №${occ.deskNumber}` : '—',
        occ ? occ.arrivedAt : stu.lastLocationTime || '—',
        occ
          ? occ.status === 'verified'
            ? 'Подтверждён'
            : 'Ожидает проверки'
          : '—',
        occ ? occ.subject : '—',
        String(Math.round(sessionSecs / 60)),
        String(Math.round(totalSecs / 60)),
        stu.currentLocationStatus || (occ ? `Класс ${cid}` : 'Нет отметки'),
      ]);
    });
  });

  const escapeCell = (val: string) => {
    const clean = String(val ?? '').replace(/"/g, '""');
    return `"${clean}"`;
  };

  const csvBody = rows.map((r) => r.map(escapeCell).join(';')).join('\r\n');
  const blob = new Blob(['\uFEFF' + csvBody], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = targetClassId
    ? `Etude_Report_${targetClassId}_${dateKey}.csv`
    : `Etude_School_Report_All_${dateKey}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

class StorageService {
  private listeners: Set<(state: AppState) => void> = new Set();
  private cloudSyncStatus: 'local' | 'connected' | 'error' = 'local';
  private lastCloudError: string | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlToken = params.get('token');
      const urlRoom = params.get('room');
      if (urlToken) {
        sessionStorage.setItem(
          URL_SCANNED_TOKEN_KEY,
          urlToken.trim().toUpperCase()
        );
        if (urlRoom) {
          sessionStorage.setItem(
            URL_SCANNED_ROOM_KEY,
            urlRoom.trim().toUpperCase()
          );
        }
      }

      window.addEventListener('storage', (event: StorageEvent) => {
        if (event.key === STORAGE_KEY && event.newValue) {
          try {
            const parsed = JSON.parse(event.newValue) as AppState;
            this.notifyListeners(parsed);
          } catch (err) {
            console.error('Storage sync error:', err);
          }
        }
      });

      this.syncFromCloud();
      setInterval(() => {
        this.enforceEtudeTimeCutoffs();
        this.syncFromCloud();
      }, 2500);
    }
  }

  /**
   * Автоматический контроль границ Этюда:
   * 1) В 20:30 останавливает таймер у всех, кто сидел с Этюда, и ставит флаг autoPausedAt2030 = true (чтобы продолжить, ученик должен сам нажать «Продолжить учёбу»).
   * 2) В 22:00 (или через 60 мин бездействия после продолжения, или при наступлении нового дня) окончательно закрывает сессию и освобождает парту, чтобы таймер никогда не шёл всю ночь.
   */
  public enforceEtudeTimeCutoffs(now = Date.now()): void {
    const state = this.getState();
    const todayKey = getDateKeyFromEpoch(now);
    let mutated = false;

    CLASS_IDS.forEach((cid) => {
      state.classrooms[cid].desks.forEach((desk) => {
        const occ = desk.occupant;
        if (!occ) return;

        const occDateKey =
          occ.arrivedDateKey || getDateKeyFromEpoch(occ.arrivedTimestamp || now);

        // Если осталась незакрытая парта со вчерашнего дня — закрываем и освобождаем
        if (occDateKey !== todayKey) {
          const finalSecs = getLiveElapsedSeconds(occ, now);
          const usr = state.users.find((u) => u.id === occ.studentId);
          if (usr) {
            usr.totalStudySeconds = (usr.totalStudySeconds || 0) + finalSecs;
            usr.currentLocationStatus = 'Завершил занятие';
          }
          const log = state.studyLogs.find(
            (l) => l.studentId === occ.studentId && l.active
          );
          if (log) {
            log.totalSeconds = finalSecs;
            log.active = false;
            log.status = 'completed';
          }
          desk.occupant = null;
          mutated = true;
          return;
        }

        const today2200 = getDayBoundaryMs(now, 22, 0);

        // Если человек сидел на авто-паузе с 20:30 и наступило 22:00 — освобождаем парту окончательно
        if (!occ.timerRunning && occ.autoPausedAt2030 && now >= today2200) {
          const usr = state.users.find((u) => u.id === occ.studentId);
          if (usr) {
            usr.totalStudySeconds =
              (usr.totalStudySeconds || 0) + occ.accumulatedSeconds;
            usr.currentLocationStatus = 'Этюд завершён (22:00)';
          }
          const log = state.studyLogs.find(
            (l) => l.studentId === occ.studentId && l.active
          );
          if (log) {
            log.totalSeconds = occ.accumulatedSeconds;
            log.active = false;
            log.status = 'completed';
          }
          desk.occupant = null;
          mutated = true;
          return;
        }

        if (occ.timerRunning && occ.lastTimerStart) {
          const { cutoffMs, kind } = getRunHardStopMs(occ.lastTimerStart);
          if (now >= cutoffMs) {
            const cappedSecs = getLiveElapsedSeconds(occ, cutoffMs);

            if (kind === 'etude_2030' && now < today2200) {
              // Официальное завершение Этюда в 20:30: ставим на стоп, ждём ручного решения ученика
              occ.accumulatedSeconds = cappedSecs;
              occ.lastTimerStart = null;
              occ.timerRunning = false;
              occ.autoPausedAt2030 = true;
              const log = state.studyLogs.find(
                (l) => l.studentId === occ.studentId && l.active
              );
              if (log) {
                log.totalSeconds = cappedSecs;
              }
              mutated = true;
            } else {
              // Достигнут 22:00 или 60 мин доп. времени — окончательное закрытие сессии
              const usr = state.users.find((u) => u.id === occ.studentId);
              if (usr) {
                usr.totalStudySeconds =
                  (usr.totalStudySeconds || 0) + cappedSecs;
                usr.currentLocationStatus = 'Завершил занятие';
              }
              const log = state.studyLogs.find(
                (l) => l.studentId === occ.studentId && l.active
              );
              if (log) {
                log.totalSeconds = cappedSecs;
                log.active = false;
                log.status = 'completed';
              }
              desk.occupant = null;
              mutated = true;
            }
          }
        }
      });
    });

    if (mutated) {
      this.saveState(state, true);
    }
  }

  /**
   * Ручное продолжение учёбы после 20:30 без повторного сканирования QR-кода (работает до 22:00 / макс 60 мин).
   */
  public continueAfter2030(studentId: string): void {
    const state = this.getState();
    const now = Date.now();
    CLASS_IDS.forEach((cid) => {
      state.classrooms[cid].desks.forEach((d) => {
        if (d.occupant && d.occupant.studentId === studentId) {
          if (d.occupant.timerRunning) {
            d.occupant.accumulatedSeconds = getLiveElapsedSeconds(
              d.occupant,
              now
            );
          }
          d.occupant.lastTimerStart = now;
          d.occupant.timerRunning = true;
          d.occupant.autoPausedAt2030 = false;
          d.occupant.overtimeAfter2030 = true;
        }
      });
    });
    this.saveState(state);
  }

  public getScannedTokenFromUrl(
    expectedClassId?: ClassId,
    expectedQrToken?: string
  ): string | null {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const fromUrlToken = params.get('token');
    const fromUrlRoom = params.get('room');

    if (fromUrlToken) {
      sessionStorage.setItem(
        URL_SCANNED_TOKEN_KEY,
        fromUrlToken.trim().toUpperCase()
      );
      if (fromUrlRoom) {
        sessionStorage.setItem(
          URL_SCANNED_ROOM_KEY,
          fromUrlRoom.trim().toUpperCase()
        );
      }
    }

    const storedToken = sessionStorage.getItem(URL_SCANNED_TOKEN_KEY);
    const storedRoom = sessionStorage.getItem(URL_SCANNED_ROOM_KEY);

    if (!storedToken) return null;

    if (expectedClassId && storedRoom && storedRoom !== expectedClassId) {
      return null;
    }

    if (expectedClassId && expectedQrToken) {
      const check = validateBoardQrPayload(
        storedToken,
        expectedClassId,
        expectedQrToken
      );
      if (!check.valid) {
        return null;
      }
      return check.normalizedToken || null;
    }

    return storedToken;
  }

  public getCloudStatus(): {
    status: 'local' | 'connected' | 'error';
    error: string | null;
  } {
    const cfg = getCloudConfig();
    if (!cfg.enabled) {
      return { status: 'local', error: null };
    }
    return { status: this.cloudSyncStatus, error: this.lastCloudError };
  }

  private mergeUsersIntoState(
    state: AppState,
    cloudUsers: CloudUserRow[] = []
  ): AppState {
    const byUsername = new Map<string, UserAccount>();

    state.users.forEach((u) => {
      if (!LEGACY_DEMO_IDS.has(u.id)) {
        byUsername.set(u.username.toLowerCase(), {
          ...u,
          fullName: formatStudentShortName(u.fullName),
        });
      }
    });

    cloudUsers.forEach((row) => {
      if (LEGACY_DEMO_IDS.has(row.id)) return;
      const key = row.username.toLowerCase();
      const existing = byUsername.get(key);
      const validClass = (
        CLASS_IDS.includes(row.class_id as ClassId) ? row.class_id : '11A'
      ) as ClassId;

      if (!existing) {
        byUsername.set(key, {
          id: row.id,
          username: row.username,
          password: row.password,
          fullName: formatStudentShortName(row.full_name),
          role: row.role,
          classId: validClass,
          totalStudySeconds: row.total_study_seconds || 0,
          currentLocationStatus: row.current_location_status || undefined,
          lastLocationTime: row.last_location_time || undefined,
        });
      } else {
        existing.totalStudySeconds = Math.max(
          existing.totalStudySeconds || 0,
          row.total_study_seconds || 0
        );
      }
    });

    if (!byUsername.has('zavuch')) {
      byUsername.set('zavuch', {
        id: 'usr-host',
        username: 'zavuch',
        password: 'admin',
        fullName: 'Завуч Ш.',
        role: 'host',
        classId: '11A',
        totalStudySeconds: 0,
      });
    }

    state.users = Array.from(byUsername.values());

    state.users.forEach((u) => {
      if (u.role === 'curator' && state.classrooms[u.classId]) {
        state.classrooms[u.classId].curatorName = formatStudentShortName(
          u.fullName
        );
      }
    });

    return state;
  }

  private normalizeAndRotateDailyQR(state: AppState): AppState {
    const todayKey = getTodayDateKey();
    const dateChanged = state.lastQrDate !== todayKey;

    if (dateChanged) {
      state.lastQrDate = todayKey;
    }

    if (!state.classAccess) {
      state.classAccess = getInitialState().classAccess;
    }

    const shouldSyncRoomMap = (state.roomMapVersion || 0) < ROOM_MAP_VERSION;
    if (shouldSyncRoomMap) {
      state.roomMapVersion = ROOM_MAP_VERSION;
    }

    CLASS_IDS.forEach((cid) => {
      const room = state.classrooms[cid];
      const access = state.classAccess[cid];
      if (room && access) {
        if (shouldSyncRoomMap || !room.roomName) {
          room.roomName = ROOM_NUMBERS[cid];
        }
        if (dateChanged || !room.qrToken) {
          const rev = dateChanged ? 0 : access.qrRevision || 0;
          access.qrRevision = rev;
          const newDailyToken = computeDailyQrToken(cid, todayKey, rev);
          room.qrToken = newDailyToken;
          access.boardQrKey = newDailyToken;
        }
        if (room.desks.length < DESKS_PER_CLASS) {
          for (let i = room.desks.length; i < DESKS_PER_CLASS; i++) {
            room.desks.push({
              deskNumber: i + 1,
              row: Math.floor(i / 6) + 1,
              col: (i % 6) + 1,
              occupant: null,
            });
          }
        }
        room.desks.forEach((d, idx) => {
          d.row = Math.floor(idx / 6) + 1;
          d.col = (idx % 6) + 1;
        });
      }
    });

    return state;
  }

  public async syncFromCloud(forcePush = false): Promise<{
    ok: boolean;
    error?: string;
  }> {
    const cfg = getCloudConfig();
    if (!cfg.enabled || !cfg.supabaseUrl || !cfg.supabaseAnonKey) {
      this.cloudSyncStatus = 'local';
      this.lastCloudError = null;
      return { ok: false, error: 'Облачная БД отключена' };
    }

    const res = await fetchCloudState<AppState>();
    if (res.error) {
      this.cloudSyncStatus = 'error';
      this.lastCloudError = res.error;
      this.notifyListeners(this.getState());
      return { ok: false, error: res.error };
    }

    this.cloudSyncStatus = 'connected';
    this.lastCloudError = null;

    const local = this.getState();
    const cloudUsers = res.users || [];

    if (!res.data) {
      const mergedInitial = this.normalizeAndRotateDailyQR(
        this.mergeUsersIntoState(local, cloudUsers)
      );
      mergedInitial.lastUpdated = Date.now();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(mergedInitial));
      await pushCloudState(mergedInitial);
      this.notifyListeners(mergedInitial);
      return { ok: true };
    }

    const remoteBase = this.normalizeAndRotateDailyQR(
      this.mergeUsersIntoState(res.data, cloudUsers)
    );

    local.users.forEach((lu) => {
      if (
        !LEGACY_DEMO_IDS.has(lu.id) &&
        !remoteBase.users.some(
          (ru) => ru.username.toLowerCase() === lu.username.toLowerCase()
        )
      ) {
        remoteBase.users.push(lu);
      }
    });

    if (
      forcePush ||
      !local.lastUpdated ||
      (remoteBase.lastUpdated || 0) >= local.lastUpdated ||
      remoteBase.users.length > local.users.length
    ) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(remoteBase));
      this.notifyListeners(remoteBase);
    }

    return { ok: true };
  }

  public getState(): AppState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const initial = getInitialState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
        return initial;
      }
      const parsed = JSON.parse(raw) as AppState;
      if (!parsed.classrooms || !parsed.classrooms['11A']) {
        const initial = getInitialState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
        return initial;
      }
      return this.normalizeAndRotateDailyQR(
        this.mergeUsersIntoState(parsed, [])
      );
    } catch {
      return getInitialState();
    }
  }

  public saveState(state: AppState, notify = true): void {
    state.lastUpdated = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (notify) {
      this.notifyListeners(state);
    }

    const cfg = getCloudConfig();
    if (cfg.enabled && cfg.supabaseUrl && cfg.supabaseAnonKey) {
      pushCloudState(state).then((res) => {
        if (res.ok) {
          this.cloudSyncStatus = 'connected';
          this.lastCloudError = null;
        } else {
          this.cloudSyncStatus = 'error';
          this.lastCloudError = res.error || null;
        }
      });
    }
  }

  public subscribe(listener: (state: AppState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(state: AppState): void {
    this.listeners.forEach((fn) => fn(state));
  }

  public resetToInitialState(): AppState {
    const fresh = getInitialState();
    this.saveState(fresh, true);
    return fresh;
  }

  public getCurrentUser(): UserAccount | null {
    try {
      const raw =
        sessionStorage.getItem(SESSION_USER_KEY) ||
        localStorage.getItem(PERSISTENT_USER_KEY);
      if (!raw) return null;
      const savedUser = JSON.parse(raw) as UserAccount;
      const state = this.getState();
      return (
        state.users.find(
          (u) => u.username.toLowerCase() === savedUser.username.toLowerCase()
        ) || savedUser
      );
    } catch {
      return null;
    }
  }

  private rememberLoggedInUser(user: UserAccount): void {
    const serialized = JSON.stringify(user);
    sessionStorage.setItem(SESSION_USER_KEY, serialized);
    localStorage.setItem(PERSISTENT_USER_KEY, serialized);
  }

  public login(
    username: string,
    password: string
  ): { user?: UserAccount; error?: string } {
    const state = this.getState();
    const cleanUser = username.trim().toLowerCase();
    const matched = state.users.find(
      (u) => u.username.toLowerCase() === cleanUser && u.password === password
    );
    if (!matched) {
      return { error: 'Неверный логин или пароль.' };
    }
    this.rememberLoggedInUser(matched);
    return { user: matched };
  }

  public registerWithClassCode(params: {
    username: string;
    accessCode: string;
    firstName: string;
    lastInitial: string;
    password: string;
  }): { user?: UserAccount; error?: string } {
    const state = this.getState();
    const cleanUsername = params.username.trim().toLowerCase();
    const cleanCode = params.accessCode.trim().toUpperCase();

    if (
      !cleanUsername ||
      !cleanCode ||
      !params.firstName.trim() ||
      !params.lastInitial.trim() ||
      !params.password
    ) {
      return { error: 'Пожалуйста, заполните все поля.' };
    }

    if (state.users.some((u) => u.username.toLowerCase() === cleanUsername)) {
      return {
        error: `Логин "${cleanUsername}" уже занят. Выберите другой логин.`,
      };
    }

    let matchedClass: ClassId | null = null;
    let matchedRole: 'student' | 'curator' = 'student';

    for (const cid of CLASS_IDS) {
      const cfg = state.classAccess[cid];
      const roomQr = state.classrooms[cid].qrToken.toUpperCase();
      if (
        cfg.studentJoinCode.toUpperCase() === cleanCode ||
        roomQr === cleanCode
      ) {
        matchedClass = cid;
        matchedRole = 'student';
        break;
      }
      if (cfg.curatorJoinCode.toUpperCase() === cleanCode) {
        matchedClass = cid;
        matchedRole = 'curator';
        break;
      }
    }

    if (!matchedClass) {
      return {
        error:
          'Код класса не найден. Уточните код у вашего куратора или завуча.',
      };
    }

    if (matchedRole === 'curator') {
      const existingCurator = state.users.find(
        (u) => u.role === 'curator' && u.classId === matchedClass
      );
      if (existingCurator) {
        return {
          error: `У класса ${matchedClass} уже зарегистрирован куратор (${existingCurator.fullName}).`,
        };
      }
    }

    const formattedName = formatStudentShortName(
      params.firstName,
      params.lastInitial
    );

    const newUser: UserAccount = {
      id: `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      username: cleanUsername,
      password: params.password,
      fullName: formattedName,
      role: matchedRole,
      classId: matchedClass,
      totalStudySeconds: 0,
    };

    if (matchedRole === 'curator') {
      state.classrooms[matchedClass].curatorName = newUser.fullName;
    }

    state.users.push(newUser);
    this.saveState(state);
    this.rememberLoggedInUser(newUser);
    return { user: newUser };
  }

  public adminCreateUser(params: {
    firstName: string;
    lastInitial: string;
    username: string;
    password: string;
    role: UserRole;
    classId: ClassId;
  }): { error?: string } {
    const state = this.getState();
    const cleanUsername = params.username.trim().toLowerCase();
    if (!cleanUsername || !params.password.trim() || !params.firstName.trim()) {
      return { error: 'Заполните Имя, логин и пароль.' };
    }
    if (state.users.some((u) => u.username.toLowerCase() === cleanUsername)) {
      return { error: 'Пользователь с таким логином уже существует.' };
    }

    const formattedName = formatStudentShortName(
      params.firstName,
      params.lastInitial
    );

    const newUser: UserAccount = {
      id: `usr-${Date.now()}`,
      username: cleanUsername,
      password: params.password.trim(),
      fullName: formattedName,
      role: params.role,
      classId: params.classId,
      totalStudySeconds: 0,
    };

    if (params.role === 'curator') {
      state.classrooms[params.classId].curatorName = newUser.fullName;
    }

    state.users.push(newUser);
    this.saveState(state);
    return {};
  }

  public adminDeleteUser(userId: string): void {
    const state = this.getState();
    state.users = state.users.filter((u) => u.id !== userId);
    CLASS_IDS.forEach((cid) => {
      state.classrooms[cid].desks.forEach((d) => {
        if (d.occupant && d.occupant.studentId === userId) {
          d.occupant = null;
        }
      });
    });
    deleteCloudUserById(userId);
    this.saveState(state);
  }

  public toggleEtudeMode(): void {
    const state = this.getState();
    state.etudeModeActive = !state.etudeModeActive;
    this.saveState(state);
  }

  public regenerateRoomQR(classId: ClassId): void {
    const state = this.getState();
    const room = state.classrooms[classId];
    const access = state.classAccess[classId];
    if (!room || !access) return;
    const nextRev = (access.qrRevision || 0) + 1;
    access.qrRevision = nextRev;
    const newKey = computeDailyQrToken(classId, getTodayDateKey(), nextRev);
    room.qrToken = newKey;
    access.boardQrKey = newKey;
    this.saveState(state);
  }

  public adminUpdateRoomName(classId: ClassId, roomName: string): void {
    const state = this.getState();
    const room = state.classrooms[classId];
    if (!room) return;
    const clean = roomName.trim();
    if (!clean) return;
    room.roomName = clean;
    this.saveState(state);
  }

  public logout(): void {
    sessionStorage.removeItem(SESSION_USER_KEY);
    localStorage.removeItem(PERSISTENT_USER_KEY);
  }

  public postAwayStatus(params: {
    user: UserAccount;
    locationLabel: string;
    message: string;
  }): void {
    const state = this.getState();
    const now = Date.now();
    const timeStr = new Date(now).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    const cleanComment = params.message.trim();
    const effectiveStatus = cleanComment
      ? params.locationLabel.startsWith('Другой кабинет')
        ? `Каб.: ${cleanComment}`
        : `${params.locationLabel} (${cleanComment})`
      : params.locationLabel;

    const targetUser = state.users.find((u) => u.id === params.user.id);
    if (targetUser) {
      targetUser.currentLocationStatus = effectiveStatus;
      targetUser.lastLocationTime = timeStr;
    }

    state.awayMessages.unshift({
      id: `msg-${now}`,
      userId: params.user.id,
      userName: formatStudentShortName(params.user.fullName),
      userRole: params.user.role,
      classId: params.user.classId,
      locationLabel: params.locationLabel,
      message: cleanComment || `Отметился: ${params.locationLabel}`,
      createdAt: timeStr,
      timestamp: now,
    });

    this.saveState(state);
  }

  public occupyDeskAfterQR(params: {
    user: UserAccount;
    classId: ClassId;
    deskNumber: number;
    subject: string;
    scannedToken: string;
  }): { error?: string } {
    const state = this.getState();
    const room = state.classrooms[params.classId];
    if (!room) return { error: 'Кабинет не найден.' };

    const validation = validateBoardQrPayload(
      params.scannedToken,
      params.classId,
      room.qrToken
    );

    if (!validation.valid || !validation.normalizedToken) {
      return {
        error:
          validation.error ||
          'Неверный QR-код! Наведите камеру на сегодняшний QR-код доски куратора.',
      };
    }

    sessionStorage.setItem(URL_SCANNED_TOKEN_KEY, validation.normalizedToken);
    sessionStorage.setItem(URL_SCANNED_ROOM_KEY, params.classId);

    CLASS_IDS.forEach((cid) => {
      state.classrooms[cid].desks.forEach((d) => {
        if (d.occupant && d.occupant.studentId === params.user.id) {
          const elapsed = getLiveElapsedSeconds(d.occupant, Date.now());
          const u = state.users.find((usr) => usr.id === params.user.id);
          if (u) {
            u.totalStudySeconds = (u.totalStudySeconds || 0) + elapsed;
          }
          d.occupant = null;
        }
      });
    });

    const targetDesk = room.desks.find(
      (d) => d.deskNumber === params.deskNumber
    );
    if (!targetDesk) return { error: 'Парта не найдена.' };
    if (targetDesk.occupant) {
      return {
        error: `Место №${params.deskNumber} уже занято (${targetDesk.occupant.studentName}).`,
      };
    }

    const now = Date.now();
    const timeStr = new Date(now).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const boundary2030 = getDayBoundaryMs(now, 20, 30);

    const cleanSubject = params.subject.trim() || 'Самоподготовка (Этюд)';
    const shortName = formatStudentShortName(params.user.fullName);

    const occupant: DeskOccupant = {
      studentId: params.user.id,
      studentUsername: params.user.username,
      studentName: shortName,
      classId: params.classId,
      deskNumber: params.deskNumber,
      subject: cleanSubject,
      status: 'pending',
      arrivedAt: timeStr,
      arrivedDateKey: getDateKeyFromEpoch(now),
      arrivedTimestamp: now,
      accumulatedSeconds: 0,
      lastTimerStart: now,
      timerRunning: true,
      overtimeAfter2030: now >= boundary2030,
      autoPausedAt2030: false,
    };

    targetDesk.occupant = occupant;

    const usr = state.users.find((u) => u.id === params.user.id);
    if (usr) {
      usr.currentLocationStatus = `В классе ${params.classId} (Место №${params.deskNumber})`;
      usr.lastLocationTime = timeStr;
    }

    const existingLogIdx = state.studyLogs.findIndex(
      (l) => l.studentId === params.user.id && l.active
    );
    const newLog: StudyLogEntry = {
      id: `log-${params.user.id}-${now}`,
      studentId: params.user.id,
      studentName: shortName,
      classId: params.classId,
      deskNumber: params.deskNumber,
      arrivedAt: timeStr,
      subject: cleanSubject,
      status: 'pending',
      totalSeconds: 0,
      active: true,
    };
    if (existingLogIdx >= 0) {
      state.studyLogs[existingLogIdx] = newLog;
    } else {
      state.studyLogs.unshift(newLog);
    }

    this.saveState(state);
    return {};
  }

  public toggleStudentTimer(studentId: string): void {
    const state = this.getState();
    const now = Date.now();
    CLASS_IDS.forEach((cid) => {
      state.classrooms[cid].desks.forEach((d) => {
        if (d.occupant && d.occupant.studentId === studentId) {
          if (d.occupant.timerRunning) {
            d.occupant.accumulatedSeconds = getLiveElapsedSeconds(
              d.occupant,
              now
            );
            d.occupant.lastTimerStart = null;
            d.occupant.timerRunning = false;
          } else {
            d.occupant.lastTimerStart = now;
            d.occupant.timerRunning = true;
            d.occupant.autoPausedAt2030 = false;
            if (now >= getDayBoundaryMs(now, 20, 30)) {
              d.occupant.overtimeAfter2030 = true;
            }
          }
          const log = state.studyLogs.find(
            (l) => l.studentId === studentId && l.active
          );
          if (log) {
            log.totalSeconds = d.occupant.accumulatedSeconds;
          }
        }
      });
    });
    this.saveState(state);
  }

  public changeStudentSubject(studentId: string, newSubject: string): void {
    const state = this.getState();
    const clean = newSubject.trim() || 'Самоподготовка';
    CLASS_IDS.forEach((cid) => {
      state.classrooms[cid].desks.forEach((d) => {
        if (d.occupant && d.occupant.studentId === studentId) {
          d.occupant.subject = clean;
          const log = state.studyLogs.find(
            (l) => l.studentId === studentId && l.active
          );
          if (log) {
            log.subject = clean;
          }
        }
      });
    });
    this.saveState(state);
  }

  public leaveDesk(studentId: string): void {
    const state = this.getState();
    const now = Date.now();
    CLASS_IDS.forEach((cid) => {
      state.classrooms[cid].desks.forEach((d) => {
        if (d.occupant && d.occupant.studentId === studentId) {
          const finalSecs = getLiveElapsedSeconds(d.occupant, now);
          const usr = state.users.find((u) => u.id === studentId);
          if (usr) {
            usr.totalStudySeconds = (usr.totalStudySeconds || 0) + finalSecs;
            usr.currentLocationStatus = 'Завершил занятие';
          }
          const log = state.studyLogs.find(
            (l) => l.studentId === studentId && l.active
          );
          if (log) {
            log.totalSeconds = finalSecs;
            log.active = false;
            log.status = 'completed';
          }
          d.occupant = null;
        }
      });
    });
    this.saveState(state);
  }

  public confirmStudentPresence(classId: ClassId, deskNumber: number): void {
    const state = this.getState();
    const desk = state.classrooms[classId]?.desks.find(
      (d) => d.deskNumber === deskNumber
    );
    if (desk && desk.occupant) {
      desk.occupant.status = 'verified';
      const log = state.studyLogs.find(
        (l) => l.studentId === desk.occupant!.studentId && l.active
      );
      if (log) {
        log.status = 'verified';
      }
      this.saveState(state);
    }
  }

  public confirmAllInClass(classId: ClassId): void {
    const state = this.getState();
    const room = state.classrooms[classId];
    if (!room) return;
    room.desks.forEach((desk) => {
      if (desk.occupant && desk.occupant.status === 'pending') {
        desk.occupant.status = 'verified';
        const log = state.studyLogs.find(
          (l) => l.studentId === desk.occupant!.studentId && l.active
        );
        if (log) {
          log.status = 'verified';
        }
      }
    });
    this.saveState(state);
  }

  public rejectStudentPresence(classId: ClassId, deskNumber: number): void {
    const state = this.getState();
    const desk = state.classrooms[classId]?.desks.find(
      (d) => d.deskNumber === deskNumber
    );
    if (desk && desk.occupant) {
      const studentId = desk.occupant.studentId;
      const finalSecs = getLiveElapsedSeconds(desk.occupant, Date.now());
      const log = state.studyLogs.find(
        (l) => l.studentId === studentId && l.active
      );
      if (log) {
        log.totalSeconds = finalSecs;
        log.active = false;
        log.status = 'rejected';
      }
      desk.occupant = null;
      this.saveState(state);
    }
  }

  public addHomework(params: {
    classId: ClassId;
    subject: string;
    description: string;
    deadline: string;
    pinned?: boolean;
    authorName: string;
  }): void {
    const state = this.getState();
    const room = state.classrooms[params.classId];
    if (!room) return;
    const nowStr = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    room.homework.unshift({
      id: `hw-${Date.now()}`,
      classId: params.classId,
      subject: params.subject.trim() || 'Этюд / Домашнее задание',
      description: params.description.trim(),
      deadline: params.deadline.trim() || 'Сегодня, 20:30',
      pinned: Boolean(params.pinned),
      createdAt: nowStr,
      authorName: formatStudentShortName(params.authorName),
    });
    this.saveState(state);
  }

  public togglePinHomework(classId: ClassId, homeworkId: string): void {
    const state = this.getState();
    const room = state.classrooms[classId];
    if (!room) return;
    const item = room.homework.find((h) => h.id === homeworkId);
    if (item) {
      item.pinned = !item.pinned;
      this.saveState(state);
    }
  }

  public deleteHomework(classId: ClassId, homeworkId: string): void {
    const state = this.getState();
    const room = state.classrooms[classId];
    if (!room) return;
    room.homework = room.homework.filter((h) => h.id !== homeworkId);
    this.saveState(state);
  }
}

export const storageService = new StorageService();
