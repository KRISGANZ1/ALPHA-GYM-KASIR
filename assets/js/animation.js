export const animations = {
  bindGlobalRipple() {
    document.body.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ripple]');
      if (!btn) return;

      const rect = btn.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const span = document.createElement('span');
      span.className = 'ripple';
      span.style.left = `${x}px`;
      span.style.top = `${y}px`;
      btn.appendChild(span);

      span.addEventListener('animationend', () => span.remove());
    });
  },

  bindKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      // Ctrl+K: fokus search (dummy)
      if (e.ctrlKey && e.key.toLowerCase() === 'k') {
        const el = document.querySelector('[data-global-search]');
        if (el) {
          e.preventDefault();
          el.focus();
        }
      }

      // Esc: close modals
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay').forEach(m => m.remove());
      }
    });
  },

  pageTransition() {
    // quick subtle effect
    const app = document.getElementById('app');
    if (!app) return;
    app.classList.remove('fade-in');
    // trigger reflow
    void app.offsetWidth;
    app.classList.add('fade-in');
  },

  showLoadingScreen(onDone) {
    const exists = document.querySelector('.loading-screen');
    if (exists) {
      onDone?.();
      return;
    }

    const overlay = document.createElement('div');
    overlay.className = 'loading-screen';
    overlay.innerHTML = `
      <div class="brand" style="gap:10px;">
        <div class="logoMark" style="width:40px;height:40px;"></div>
        <div>
          <div class="logoText">ALPHA GYM <small>Kasir POS</small></div>
          <div style="color:var(--muted);font-size:12px;margin-top:4px;">Loading aplikasi...</div>
        </div>
      </div>
      <div class="progress"><span></span></div>
    `;
    document.body.appendChild(overlay);

    setTimeout(() => {
      overlay.remove();
      onDone?.();
    }, 650);
  }
};

