import { storage } from '../storage.js';

const SESSION_KEY = 'alpha_pos_session';
const REMEMBER_KEY = 'alpha_pos_remember_token';
const LOGIN_LOCK_KEY = 'alpha_pos_login_lock_v1';

const SESSION_TTL_MS = 1000 * 60 * 30; // 30 minutes
const SESSION_REFRESH_WINDOW_MS = 1000 * 60 * 10; // refresh when remaining < 10 minutes
const REMEMBER_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

function safeParse(json) {
  try {
    if (!json) return null;
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function now() {
  return Date.now();
}

function randomToken(len = 32) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

function validateUsername(username) {
  const u = String(username || '').trim();
  // basic production-safe constraints for username in this frontend-only app
  if (!u) return { ok: false, reason: 'Username wajib diisi.' };
  if (u.length < 3) return { ok: false, reason: 'Username minimal 3 karakter.' };
  if (u.length > 30) return { ok: false, reason: 'Username maksimal 30 karakter.' };
  if (!/^[a-zA-Z0-9_.-]+$/.test(u)) return { ok: false, reason: 'Username hanya boleh huruf/angka (._-).' };
  return { ok: true, value: u };
}

function validatePassword(password) {
  const p = String(password || '');
  if (!p) return { ok: false, reason: 'Password wajib diisi.' };
  if (p.length < 6) return { ok: false, reason: 'Password minimal 6 karakter.' };
  if (p.length > 72) return { ok: false, reason: 'Password terlalu panjang.' };
  return { ok: true, value: p };
}

function getLock() {
  return safeParse(localStorage.getItem(LOGIN_LOCK_KEY)) || { count: 0, lockedUntil: 0, lastFailAt: 0 };
}

function setLock(v) {
  localStorage.setItem(LOGIN_LOCK_KEY, JSON.stringify(v));
}

function isLocked() {
  const lock = getLock();
  return lock.lockedUntil > now();
}

function lockRemainingMs() {
  const lock = getLock();
  return Math.max(0, lock.lockedUntil - now());
}

function registerFail() {
  const lock = getLock();
  const t = now();
  // simple window: reset count if idle > 10 mins
  if (!lock.lastFailAt || t - lock.lastFailAt > 1000 * 60 * 10) {
    lock.count = 0;
  }
  lock.count += 1;
  lock.lastFailAt = t;
  if (lock.count >= 5) {
    lock.lockedUntil = t + 1000 * 30; // 30 seconds lock
  }
  setLock(lock);
}

function clearFail() {
  const lock = getLock();
  lock.count = 0;
  lock.lockedUntil = 0;
  lock.lastFailAt = 0;
  setLock(lock);
}

function createSession({ username, role }) {
  const issuedAt = now();
  const expiresAt = issuedAt + SESSION_TTL_MS;
  const sessionToken = randomToken(20);
  return {
    username,
    role,
    sessionToken,
    issuedAt,
    lastRefreshAt: issuedAt,
    expiresAt
  };
}

function createRemember({ username, role }) {
  const createdAt = now();
  const expiresAt = createdAt + REMEMBER_TTL_MS;
  return {
    rememberToken: randomToken(24),
    username,
    role,
    createdAt,
    expiresAt
  };
}

export const auth = {
  user() {
    const s = safeParse(localStorage.getItem(SESSION_KEY));
    if (!s) return null;
    // backwards compatibility: old session had {at}
    if (!s.expiresAt) {
      return s;
    }
    if (s.expiresAt <= now()) return null;
    return s;
  },

  isAuthed() {
    const u = auth.user();
    return !!u;
  },

  autoLogoutIfExpired() {
    const raw = safeParse(localStorage.getItem(SESSION_KEY));
    if (!raw) return false;
    if (!raw.expiresAt) {
      // old format: keep for now
      return false;
    }
    if (raw.expiresAt <= now()) {
      localStorage.removeItem(SESSION_KEY);
      return true;
    }
    return false;
  },

  tryAutoLoginFromRememberMe() {
    // if session already valid, no-op
    if (auth.isAuthed()) return true;

    const rem = safeParse(localStorage.getItem(REMEMBER_KEY));
    if (!rem || !rem.expiresAt) return false;
    if (rem.expiresAt <= now()) {
      localStorage.removeItem(REMEMBER_KEY);
      return false;
    }

    // Validate user existence (prevents stale remember for deleted users)
    const user = storage.getUsers().find(u => u.username.toLowerCase() === String(rem.username || '').toLowerCase());
    if (!user) {
      localStorage.removeItem(REMEMBER_KEY);
      return false;
    }

    localStorage.setItem(SESSION_KEY, JSON.stringify(createSession({ username: user.username, role: user.role })));
    return true;
  },

  maybeRefreshSession() {
    const u = auth.user();
    if (!u) return false;
    if (!u.expiresAt || !u.lastRefreshAt) return false;

    const remaining = u.expiresAt - now();
    if (remaining > SESSION_REFRESH_WINDOW_MS) return false;

    const refreshed = {
      ...u,
      lastRefreshAt: now(),
      expiresAt: now() + SESSION_TTL_MS
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(refreshed));
    return true;
  },

  login({ username, password, remember = false }) {
    if (isLocked()) {
      const ms = lockRemainingMs();
      return { ok: false, error: `Login terkunci. Coba lagi dalam ${Math.ceil(ms / 1000)} detik.` };
    }

    const vU = validateUsername(username);
    if (!vU.ok) return { ok: false, error: vU.reason };

    const vP = validatePassword(password);
    if (!vP.ok) return { ok: false, error: vP.reason };

    const user = findUserByUsername(vU.value);
    // do not leak whether user exists; same message
    if (!user || !verifyPassword(vP.value, user.passwordHash)) {
      registerFail();
      const lock = getLock();
      const locked = lock.lockedUntil > now();
      return {
        ok: false,
        error: locked ? `Login terkunci sementara. Coba lagi nanti.` : 'Username atau password salah.'
      };
    }

    clearFail();

    localStorage.setItem(SESSION_KEY, JSON.stringify(createSession({ username: user.username, role: user.role })));
    if (remember) {
      localStorage.setItem(REMEMBER_KEY, JSON.stringify(createRemember({ username: user.username, role: user.role })));
    } else {
      localStorage.removeItem(REMEMBER_KEY);
    }

    return { ok: true };
  },

  logout() {
    localStorage.removeItem(SESSION_KEY);
  	// keep remember token? requirement: auto logout if token expired; manual logout should clear session only,
    // but to be safer from shared devices, clear remember too.
    localStorage.removeItem(REMEMBER_KEY);
  },

  username() {
    return auth.user()?.username || null;
  },

  role() {
    return auth.user()?.role || null;
  }
};

// helper for storage seeding
export function passwordHash(pw) {
  // Simple hash placeholder (siap diganti backend)
  return btoa(unescape(encodeURIComponent(pw))).split('').reverse().join('');
}

export function verifyPassword(inputPw, storedPwHash) {
  return passwordHash(inputPw) === storedPwHash;
}

export function findUserByUsername(username) {
  const users = storage.getUsers();
  return users.find(u => u.username.toLowerCase() === String(username || '').toLowerCase()) || null;
}


