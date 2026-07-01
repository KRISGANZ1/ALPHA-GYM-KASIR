import { ui } from '../../utils.js';
import { auth, findUserByUsername, verifyPassword } from '../auth.js';

export function renderLogin(container) {
  container.innerHTML = `
    <div class="container" style="min-height:100vh; display:flex; align-items:center; justify-content:center;">
      <div class="glass" style="width:min(520px, 100%); padding:18px;">
        <div class="brand" style="margin-bottom:14px;">
          <div class="logoMark"></div>
          <div class="logoText">ALPHA GYM <small>Kasir POS</small></div>
        </div>

        <div style="margin-bottom:12px; color:var(--muted); font-size:13px;">Silakan login untuk melanjutkan.</div>

        <form id="loginForm" class="card" style="padding:16px;">
          <label class="label">Username</label>
          <input class="input" name="username" autocomplete="username" placeholder="username" />

          <div style="height:12px"></div>

          <label class="label">Password</label>
          <div style="position:relative;">
            <input class="input" name="password" type="password" autocomplete="current-password" placeholder="password" id="pwInput" />
            <button type="button" class="btn" data-ripple style="position:absolute; right:0; top:50%; transform:translateY(-50%); padding:8px 10px; border-radius:12px;" id="btnShowPw">Show</button>
          </div>

          <div style="height:14px"></div>

          <div style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
            <label style="display:flex; align-items:center; gap:10px; color:var(--muted); font-size:13px;">
              <input type="checkbox" name="remember" /> Remember Me
            </label>
            <a href="#" class="btn" style="padding:8px 10px;" data-ripple id="btnForgot">Forgot Password</a>
          </div>

          <div style="height:16px"></div>

          <button class="btn primary" data-ripple type="submit" style="width:100%;" id="btnLogin">Login</button>

          <div style="margin-top:14px; text-align:center; color:var(--muted); font-size:12px;">
            Belum punya akun? <a href="#/register" data-route class="btn" data-ripple style="padding:8px 10px;">Register Kasir</a>
          </div>
        </form>
      </div>
    </div>
  `;

  const pwInput = container.querySelector('#pwInput');
  container.querySelector('#btnShowPw')?.addEventListener('click', () => {
    const isPwd = pwInput.type === 'password';
    pwInput.type = isPwd ? 'text' : 'password';
  });

  container.querySelector('#btnForgot')?.addEventListener('click', (e) => {
    e.preventDefault();
    ui.showToast({ type: 'info', title: 'Forgot Password', desc: 'Dummy action.' });
  });

  const btnLogin = container.querySelector('#btnLogin');

  // Backward compat: legacy username prefill (no auto-login)
  const legacy = localStorage.getItem('alpha_pos_remember');
  if (legacy) {
    try {
      const r = JSON.parse(legacy);
      if (r?.username) {
        container.querySelector('input[name="username"]').value = r.username;
      }
    } catch {}
  }

  container.querySelector('#loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const username = String(form.get('username') || '').trim();
    const password = String(form.get('password') || '');
    const remember = !!form.get('remember');

    if (btnLogin) {
      btnLogin.disabled = true;
      btnLogin.textContent = 'Login...';
    }

    const res = auth.login({ username, password, remember });
    if (!res.ok) {
      ui.showToast({ type: 'error', title: 'Login gagal', desc: res.error || 'Username atau password salah.' });
      if (btnLogin) {
        btnLogin.disabled = false;
        btnLogin.textContent = 'Login';
      }
      return;
    }

    ui.showToast({ type: 'success', title: 'Login berhasil', desc: `Role: ${auth.role()}` });
    ui.navigate('/dashboard');
  });
}


