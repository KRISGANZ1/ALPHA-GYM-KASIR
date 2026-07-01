import { ui } from '../../utils.js';
import { storage } from '../../storage.js';
import { passwordHash } from '../auth.js';

export function renderRegister(container) {
  container.innerHTML = `
    <div class="container" style="min-height:100vh; display:flex; align-items:center; justify-content:center;">
      <div class="glass" style="width:min(640px, 100%); padding:18px;">
        <div class="brand" style="margin-bottom:14px;">
          <div class="logoMark"></div>
          <div class="logoText">Registrasi Kasir <small>ALPHA GYM</small></div>
        </div>

        <form id="regForm" class="card" style="padding:16px;">
          <div class="grid-2">
            <div>
              <label class="label">Nama Lengkap</label>
              <input class="input" name="namaLengkap" placeholder="Nama Lengkap" />
            </div>
            <div>
              <label class="label">Username</label>
              <input class="input" name="username" placeholder="Username" />
            </div>
          </div>

          <div style="height:12px"></div>

          <div class="grid-2">
            <div>
              <label class="label">Password</label>
              <input class="input" name="password" type="password" placeholder="Password" id="regPw" />
            </div>
            <div>
              <label class="label">Konfirmasi Password</label>
              <input class="input" name="konfirmasi" type="password" placeholder="Konfirmasi Password" />
            </div>
          </div>

          <div style="height:12px"></div>

          <div class="grid-2">
            <div>
              <label class="label">Nomor HP</label>
              <input class="input" name="noHP" placeholder="08xxxxxxxxxx" />
            </div>
            <div>
              <label class="label">Email</label>
              <input class="input" name="email" type="email" placeholder="email@example.com" />
            </div>
          </div>

          <div style="height:12px"></div>

          <div>
            <label class="label">Role</label>
            <select class="input" name="role">
              <option value="ADMIN">Admin</option>
              <option value="KASIR">Kasir</option>
            </select>
          </div>

          <div style="height:16px"></div>

          <button class="btn primary" data-ripple type="submit" style="width:100%;">Daftar</button>

          <div style="margin-top:14px; text-align:center; color:var(--muted); font-size:12px;">
            Sudah punya akun? <a href="#/login" data-route class="btn" data-ripple style="padding:8px 10px;">Login</a>
          </div>
        </form>
      </div>
    </div>
  `;

  container.querySelector('#regForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const payload = {
      namaLengkap: String(form.get('namaLengkap') || '').trim(),
      username: String(form.get('username') || '').trim(),
      password: String(form.get('password') || ''),
      konfirmasi: String(form.get('konfirmasi') || ''),
      noHP: String(form.get('noHP') || '').trim(),
      email: String(form.get('email') || '').trim(),
      role: String(form.get('role') || 'KASIR')
    };

    if (!payload.namaLengkap || !payload.username || !payload.password || !payload.konfirmasi || !payload.noHP || !payload.email) {
      ui.showToast({ type: 'error', title: 'Input belum lengkap', desc: 'Semua field wajib diisi.' });
      return;
    }
    if (payload.password !== payload.konfirmasi) {
      ui.showToast({ type: 'error', title: 'Password tidak sama', desc: 'Konfirmasi password harus sama.' });
      return;
    }

    const users = storage.getUsers();
    const exists = users.some(u => u.username.toLowerCase() === payload.username.toLowerCase());
    if (exists) {
      ui.showToast({ type: 'error', title: 'Username sudah dipakai', desc: 'Gunakan username lain.' });
      return;
    }

    storage.upsertUser({
      id: crypto.randomUUID(),
      namaLengkap: payload.namaLengkap,
      username: payload.username,
      passwordHash: passwordHash(payload.password),
      noHP: payload.noHP,
      email: payload.email,
      role: payload.role,
      createdAt: Date.now()
    });

    ui.showToast({ type: 'success', title: 'Registrasi berhasil', desc: 'Akun tersimpan (LocalStorage).' });
    ui.navigate('/login');
  });
}

