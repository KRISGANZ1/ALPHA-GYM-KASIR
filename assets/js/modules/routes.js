import { ui } from '../utils.js';
import { auth } from './auth.js';
import { can, routePermission } from './permissions.js';

import { renderLogin } from './pages/login.js';
import { renderRegister } from './pages/register.js';
import { renderDashboard } from './pages/dashboard.js';
import { renderKasirPOS } from './pages/kasir.js';
import { renderMember } from './pages/member.js';
import { renderProduk } from './pages/produk.js';
import { renderPengeluaran } from './pages/pengeluaran.js';
import { renderLaporan } from './pages/laporan.js';
import { renderProfil } from './pages/profil.js';
import { renderSetting } from './pages/setting.js';
import { renderAdminUsers } from './pages/admin_users.js';

const map = {
  '/login': { fn: renderLogin, guard: false },
  '/register': { fn: renderRegister, guard: false },
  '/dashboard': { fn: renderDashboard, guard: true },
  '/kasir': { fn: renderKasirPOS, guard: true },
  '/member': { fn: renderMember, guard: true },
  '/produk': { fn: renderProduk, guard: true },
  '/pengeluaran': { fn: renderPengeluaran, guard: true },
  '/laporan': { fn: renderLaporan, guard: true },
  '/profil': { fn: renderProfil, guard: true },
  '/setting': { fn: renderSetting, guard: true },
  '/admin/users': { fn: renderAdminUsers, guard: true }
};


function normalize(path) {
  if (!path) return '/login';
  return path.startsWith('/') ? path : `/${path}`;
}

function guardAccess(path) {
  // 1) auto logout if session expired
  auth.autoLogoutIfExpired();

  // 2) if not authed, try remember-me auto-login
  if (!auth.isAuthed()) {
    auth.tryAutoLoginFromRememberMe();
  }

  const user = auth.user();
  if (!user) return { ok: false, redirect: '/login' };

  const permission = routePermission(path);
  if (!permission) {
    // fallback: authenticated-only
    return { ok: true };
  }

  const okRole = can(user.role, permission);
  if (!okRole) {
    return { ok: false, redirect: '/dashboard', message: 'Akses ditolak. Role Anda tidak memiliki izin.' };
  }

  return { ok: true };
}

export const routes = {
  render(pathRaw) {
    const path = normalize(pathRaw);
    const container = document.getElementById('app');
    if (!container) return;

    // refresh session if near expiry
    auth.maybeRefreshSession();

    const record = map[path] || map['/login'];

    if (record.guard) {
      const res = guardAccess(path);
      if (!res.ok) {
        if (res.message) ui.showToast({ type: 'error', title: 'Akses ditolak', desc: res.message });
        ui.navigate(res.redirect || '/login');
        return;
      }
    }

    container.innerHTML = '';
    record.fn(container);
  }
};


