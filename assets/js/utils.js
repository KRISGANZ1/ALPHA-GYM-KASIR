export const ui = {
  confirm({ title, desc = '', confirmText = 'Ya', cancelText = 'Batal' } = {}) {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      overlay.innerHTML = `
        <div class="modal glass" role="dialog" aria-modal="true" aria-label="${this.escapeHTML(title)}">
          <div class="modal-header">
            <div>
              <div style="font-weight:900; font-size:16px;">${this.escapeHTML(title)}</div>
              ${desc ? `<div style="color:var(--muted); font-size:13px; margin-top:6px;">${this.escapeHTML(desc)}</div>` : ''}
            </div>
            <button class="btn" data-modal-close type="button">✕</button>
          </div>
          <div class="modal-body"></div>
          <div class="modal-footer">
            <button class="btn" type="button" data-confirm-cancel>${this.escapeHTML(cancelText)}</button>
            <button class="btn primary" type="button" data-confirm-ok>${this.escapeHTML(confirmText)}</button>
          </div>
        </div>
      `;

      const ok = overlay.querySelector('[data-confirm-ok]');
      const cancel = overlay.querySelector('[data-confirm-cancel]');
      const cleanup = (v) => {
        resolve(v);
        overlay.remove();
      };

      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) cleanup(false);
      });
      ok?.addEventListener('click', () => cleanup(true));
      cancel?.addEventListener('click', () => cleanup(false));
      document.body.appendChild(overlay);
    });
  },
  getRoute() {
    const hash = location.hash || '#/login';
    const path = hash.replace('#', '') || '/login';
    return { path };
  },
  navigate(path) {
    const p = path.startsWith('/') ? path : `/${path}`;
    // SPA hash router
    if (location.hash !== `#${p}`) {
      history.pushState({}, '', `#${p}`);
    }
    // Trigger render
    window.dispatchEvent(new Event('popstate'));
  },

  formatMoney(amount, currency = 'IDR') {
    try {
      return new Intl.NumberFormat('id-ID', { style: 'currency', currency }).format(amount);
    } catch {
      return `Rp ${Number(amount || 0).toLocaleString('id-ID')}`;
    }
  },

  escapeHTML(str) {
    return String(str ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '<')
      .replaceAll('>', '>')
      .replaceAll('"', '"')
      .replaceAll("'", '&#039;');
  },

  showToast({ title, desc = '', type = 'info' }) {
    const wrap = document.getElementById('toast-wrap') || this._ensureToastWrap();

    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `
      <div class="ticon">${type === 'success' ? '✓' : type === 'error' ? '!' : 'i'}</div>
      <div class="ttxt">
        <div class="ttitle">${this.escapeHTML(title)}</div>
        ${desc ? `<div class="tdesc">${this.escapeHTML(desc)}</div>` : ''}
      </div>
      <button class="tclose" aria-label="close">✕</button>
    `;

    el.querySelector('.tclose').addEventListener('click', () => el.remove());
    wrap.appendChild(el);

    setTimeout(() => {
      if (el.isConnected) el.remove();
    }, 3200);
  },

  _ensureToastWrap() {
    const wrap = document.createElement('div');
    wrap.id = 'toast-wrap';
    wrap.className = 'toast-wrap';
    document.body.appendChild(wrap);
    return wrap;
  },

  applyThemeFromStorage() {
    let mode = 'dark';
    try {
      const raw = localStorage.getItem('alpha_pos_theme_v1');
      if (raw) mode = JSON.parse(raw)?.mode || 'dark';
    } catch {}
    document.documentElement.setAttribute('data-theme', mode);
  },

  bindNavLinks() {
    document.body.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-route]');
      if (!a) return;
      e.preventDefault();
      const to = a.getAttribute('href') || a.dataset.route;
      if (to) this.navigate(to.replace(/^#/, ''));
    });

    // hash fallback for first load
    if (!location.hash) {
      location.hash = '#/login';
    }
  },

  updateRealtimeClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');

    const date = now.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const time = `${hh}:${mm}:${ss}`;

    const clockEl = document.querySelector('[data-realtime="clock"]');
    const dateEl = document.querySelector('[data-realtime="date"]');
    if (clockEl) clockEl.textContent = time;
    if (dateEl) dateEl.textContent = date;

    const greet = this.getGreeting(now.getHours());
    const greetEl = document.querySelector('[data-realtime="greeting"]');
    if (greetEl) greetEl.textContent = greet;
  },

  getGreeting(hour) {
    if (hour >= 5 && hour < 12) return 'Selamat Pagi';
    if (hour >= 12 && hour < 15) return 'Selamat Siang';
    if (hour >= 15 && hour < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  },

  bindGlobalModals() {
    document.body.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-modal-close]');
      if (btn) {
        const overlay = btn.closest('.modal-overlay');
        if (overlay) overlay.remove();
      }
    });
  }
};

