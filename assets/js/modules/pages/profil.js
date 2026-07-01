import { renderShell } from './layout.js';
import { storage } from '../../storage.js';
import { ui } from '../../utils.js';
import { auth } from '../auth.js';

function normalizeSpaces(s) {
  return String(s ?? '').replace(/\s+/g, ' ').trim();
}

function toFileB64(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

function openModalStub({ title, message }) {
  const existing = document.querySelector('.modal-overlay[data-modal="profil"]');
  existing?.remove();

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.setAttribute('data-modal', 'profil');
  overlay.innerHTML = `
    <div class="modal glass" role="dialog" aria-modal="true" aria-label="${ui.escapeHTML(title)}" style="max-width:680px; width: min(680px, calc(100% - 24px));">
      <div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; gap:12px;">
        <div>
          <div style="font-weight:900; font-size:16px;">${ui.escapeHTML(title)}</div>
        </div>
        <button class="btn" data-modal-close type="button">✕</button>
      </div>
      <div class="modal-body" style="margin-top:12px; color:var(--muted); font-size:13px;">${ui.escapeHTML(message)}</div>
    </div>
  `;
  document.body.appendChild(overlay);
}

export function renderProfil(container) {
  const user = auth.user();
  const role = user?.role || '-';
  const users = storage.getUsers();
  const currentUser = users.find(u => u.id === user?.id) || user || null;

  renderShell({
    container,
    active: '/profil',
    contentEl: `
      <section class="fade-in">
        <div class="card" style="padding:14px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
            <div>
              <div style="font-weight:900; font-size:18px;">Profil</div>
              <div style="color:var(--muted); font-size:13px; margin-top:6px;">Edit nama + avatar (dummy). Ubah password (dummy) dengan validasi sederhana.</div>
            </div>
            <div style="color:var(--muted); font-size:13px; padding-top:6px;">Role: <b>${ui.escapeHTML(role)}</b></div>
          </div>

          <div style="height:14px"></div>

          <div class="grid-2" style="align-items:start;">
            <div class="card" style="padding:12px; background:rgba(255,255,255,.03);">
              <div style="font-weight:900;">Data Akun</div>
              <div style="height:10px"></div>

              <div style="display:flex; gap:12px; align-items:center;">
                <div style="width:64px; height:64px; border-radius:18px; background:rgba(58,166,255,.18); border:1px solid rgba(58,166,255,.35); display:flex; align-items:center; justify-content:center; overflow:hidden;">
                  <img id="profilAvatar" alt="avatar" style="width:100%; height:100%; object-fit:cover; display:none;" />
                  <div id="profilAvatarFallback" style="font-size:26px;">👤</div>
                </div>
                <div style="flex:1;">
                  <div style="font-weight:900; font-size:16px;">${ui.escapeHTML(currentUser?.namaLengkap || currentUser?.username || '-')}</div>
                  <div style="color:var(--muted); font-size:13px; margin-top:4px;">@${ui.escapeHTML(currentUser?.username || '-')}</div>
                </div>
              </div>

              <div style="height:12px"></div>

              <label class="label">Nama Lengkap</label>
              <input class="input" id="profilNamaLengkap" value="${ui.escapeHTML(currentUser?.namaLengkap || '')}" />

              <div style="height:10px"></div>

              <label class="label">Upload Avatar (dummy)</label>
              <input class="input" type="file" id="profilImg" accept="image/*" />

              <div style="height:10px"></div>

              <button class="btn" type="button" data-ripple id="btnSaveProfil">Simpan Profil</button>
            </div>

            <div class="card" style="padding:12px; background:rgba(255,255,255,.03);">
              <div style="font-weight:900;">Ubah Password</div>
              <div style="color:var(--muted); font-size:12px; margin-top:6px;">Dummy: hash password disimpan di LocalStorage tanpa backend.</div>

              <div style="height:12px"></div>

              <label class="label">Password Baru</label>
              <input class="input" type="password" id="pwNew" placeholder="min 6 karakter" />

              <div style="height:10px"></div>

              <label class="label">Konfirmasi</label>
              <input class="input" type="password" id="pwNew2" placeholder="konfirmasi" />

              <div style="height:14px"></div>

              <button class="btn primary" type="button" data-ripple id="btnChangePw">Ubah Password</button>
            </div>
          </div>

          <div style="height:12px"></div>
          <div style="color:var(--muted); font-size:12px; line-height:1.4;">
            Catatan: Avatar dan profil tersimpan lokal (LocalStorage). Setelah ubah password, lakukan login ulang.
          </div>
        </div>
      </section>
    `
  });

  const root = document.getElementById('app') || container;

  const el = {
    nama: root.querySelector('#profilNamaLengkap'),
    img: root.querySelector('#profilImg'),
    avatar: root.querySelector('#profilAvatar'),
    fallback: root.querySelector('#profilAvatarFallback'),
    btnSave: root.querySelector('#btnSaveProfil'),
    pw1: root.querySelector('#pwNew'),
    pw2: root.querySelector('#pwNew2'),
    btnPw: root.querySelector('#btnChangePw')
  };

  let pendingAvatarB64 = null;
  if (currentUser?.avatarB64 && el.avatar) {
    el.avatar.src = currentUser.avatarB64;
    el.avatar.style.display = 'block';
    if (el.fallback) el.fallback.style.display = 'none';
  }

  el.img?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const maxBytes = 600 * 1024;
    if (f.size > maxBytes) {
      ui.showToast({ type: 'error', title: 'Gambar terlalu besar', desc: 'Maks 600KB untuk demo.' });
      return;
    }
    pendingAvatarB64 = await toFileB64(f);
    if (el.avatar) {
      el.avatar.src = pendingAvatarB64;
      el.avatar.style.display = 'block';
    }
    if (el.fallback) el.fallback.style.display = 'none';
  });

  el.btnSave?.addEventListener('click', () => {
    const namaLengkap = normalizeSpaces(el.nama?.value);
    if (!namaLengkap || namaLengkap.length < 3) {
      ui.showToast({ type: 'error', title: 'Nama tidak valid', desc: 'Minimal 3 karakter.' });
      return;
    }

    const all = storage.getUsers();
    const idx = all.findIndex(u => u.id === user?.id);
    if (idx < 0) {
      ui.showToast({ type: 'error', title: 'Gagal', desc: 'User tidak ditemukan.' });
      return;
    }

    const next = {
      ...all[idx],
      namaLengkap,
      avatarB64: pendingAvatarB64 || all[idx].avatarB64 || null
    };

    storage.upsertUser(next);
    ui.showToast({ type: 'success', title: 'Profil tersimpan', desc: 'Data berhasil diperbarui.' });
  });

  el.btnPw?.addEventListener('click', async () => {
    const pw1 = String(el.pw1?.value || '');
    const pw2 = String(el.pw2?.value || '');

    if (pw1.length < 6) {
      ui.showToast({ type: 'error', title: 'Password baru tidak valid', desc: 'Minimal 6 karakter.' });
      return;
    }
    if (pw1 !== pw2) {
      ui.showToast({ type: 'error', title: 'Konfirmasi gagal', desc: 'Password baru tidak sama.' });
      return;
    }

    const { passwordHash } = await import('../auth.js');
    const all = storage.getUsers();
    const idx = all.findIndex(u => u.id === user?.id);
    if (idx < 0) {
      ui.showToast({ type: 'error', title: 'Gagal', desc: 'User tidak ditemukan.' });
      return;
    }

    all[idx] = { ...all[idx], passwordHash: passwordHash(pw1) };
    storage.upsertUser(all[idx]);

    ui.showToast({ type: 'success', title: 'Password tersimpan', desc: 'Login ulang diperlukan.' });
    openModalStub({ title: 'Sukses', message: 'Password berhasil diubah. Silakan logout lalu login ulang.' });
  });
}

