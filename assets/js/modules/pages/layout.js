import { ui } from '../../utils.js';
import { auth } from '../auth.js';
import { storage } from '../../storage.js';
import { can, PERMISSIONS } from '../permissions.js';

function roleLabel(role) {
  return role === 'ADMIN' ? 'Admin' : 'Kasir';
}

function sidebarLink({ href, label, icon, active, show = true }) {
  if (!show) return '';
  return `
    <a href="${href}" data-route data-active="${active}">
      <span>${label}</span><span style="color:var(--muted);">${icon}</span>
    </a>
  `;
}

export function renderShell({ container, active, contentEl }) {
  const settings = storage.getSettings();
  const user = auth.user();
  const role = user?.role;

  const sidebar = `
    <aside class="sidebar glass">
      <div class="brand">
        <div class="logoMark" aria-hidden="true"></div>
        <div class="logoText">
          ALPHA GYM
          <small>Kasir Premium</small>
        </div>
      </div>

      <nav class="nav" aria-label="sidebar">
        ${sidebarLink({ href: '#/dashboard', label: 'Dashboard', icon: '↗', active: active === '/dashboard', show: can(role, PERMISSIONS.DASHBOARD_VIEW) })}
        ${sidebarLink({ href: '#/kasir', label: 'Kasir', icon: '▣', active: active === '/kasir', show: can(role, PERMISSIONS.POS_VIEW) })}
        ${sidebarLink({ href: '#/member', label: 'Member', icon: '✦', active: active === '/member', show: can(role, PERMISSIONS.MEMBER_VIEW) })}
        ${sidebarLink({ href: '#/produk', label: 'Produk', icon: '◈', active: active === '/produk', show: can(role, PERMISSIONS.DASHBOARD_VIEW) })}
        ${sidebarLink({ href: '#/pengeluaran', label: 'Pengeluaran', icon: '−', active: active === '/pengeluaran', show: can(role, PERMISSIONS.LAPORAN_VIEW) })}
        ${sidebarLink({ href: '#/laporan', label: 'Laporan', icon: '≋', active: active === '/laporan', show: can(role, PERMISSIONS.LAPORAN_VIEW) })}
        ${sidebarLink({ href: '#/profil', label: 'Profil', icon: '☺', active: active === '/profil', show: true })}
        ${sidebarLink({ href: '#/admin/users', label: 'Akun Kasir', icon: '⌂', active: active === '/admin/users', show: can(role, PERMISSIONS.ADMIN_USERS_VIEW) })}
        ${sidebarLink({ href: '#/setting', label: 'Setting', icon: '⚙', active: active === '/setting', show: can(role, PERMISSIONS.SETTING_VIEW) })}


        <button class="btn" style="margin-top:auto; text-align:left;" data-ripple data-logout>
          Logout
        </button>
      </nav>

      <div style="margin-top:14px; padding:12px; border-top:1px solid rgba(255,255,255,.08);">
        <div style="display:flex; gap:10px; align-items:center;">
          <div style="width:38px;height:38px;border-radius:14px; background: rgba(58,166,255,.18); border:1px solid rgba(58,166,255,.35); display:flex;align-items:center;justify-content:center;">👤</div>
          <div>
            <div style="font-weight:700; font-size:13px;">${ui.escapeHTML(user?.username || '-')}</div>
            <div style="color:var(--muted); font-size:12px;">${roleLabel(user?.role)}</div>
          </div>
        </div>
      </div>
    </aside>
  `;


  const theme = storage.getTheme?.() || { mode: 'dark' };
  const sidebarCollapsed = (function(){
    try{ return JSON.parse(localStorage.getItem('alpha_pos_sidebar_v1') || 'false') === true; }catch{ return false; }
  })();

  container.innerHTML = `
    <div class="shell" data-sidebar="${sidebarCollapsed ? 'collapsed' : 'expanded'}">
      ${sidebar}
      <div>
        <header class="topbar">
          <div>
            <div style="font-weight:800;font-size:22px; letter-spacing:.2px;">${ui.escapeHTML(settings.namaGym || 'ALPHA GYM')}</div>
            <div style="color:var(--muted); font-size:13px; margin-top:4px;">
              <span data-realtime="greeting">Selamat</span> • <span data-realtime="clock"></span> • <span data-realtime="date"></span>
            </div>
          </div>
          <div class="search">
            <button class="btn" data-ripple id="btn-sidebar-toggle">Sidebar</button>
            <button class="btn" data-ripple id="btn-theme">Dark/Light</button>
            <button class="btn gold" data-ripple id="btn-fullscreen">Fullscreen</button>
          </div>
        </header>

        <main class="container fade-in">
          ${contentEl}
        </main>
      </div>
    </div>
  `;

  const logoutBtn = container.querySelector('[data-logout]');
  logoutBtn?.addEventListener('click', () => {
    auth.logout();
    ui.navigate('/login');
  });

  const themeBtn = container.querySelector('#btn-theme');
  themeBtn?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', current);
    storage.setTheme({ mode: current });
    ui.showToast({ type: 'success', title: 'Theme diperbarui', desc: current });
  });

  const fsBtn = container.querySelector('#btn-fullscreen');
  fsBtn?.addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {}
  });

  // Sidebar collapse
  const shellEl = container.querySelector('.shell');
  const sidebarToggle = container.querySelector('#btn-sidebar-toggle');
  sidebarToggle?.addEventListener('click', () => {
    const current = shellEl?.getAttribute('data-sidebar') === 'collapsed';
    const next = !current;
    shellEl?.setAttribute('data-sidebar', next ? 'collapsed' : 'expanded');
    try{ localStorage.setItem('alpha_pos_sidebar_v1', JSON.stringify(next)); }catch{}
  });
}


