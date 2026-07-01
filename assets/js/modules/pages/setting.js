import { renderShell } from './layout.js';
import { storage } from '../../storage.js';
import { ui } from '../../utils.js';
import { auth } from '../auth.js';

function toNumber(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function safeStr(v) {
  return String(v ?? '');
}

function normalizeSpaces(s) {
  return safeStr(s).replace(/\s+/g, ' ').trim();
}

function openModal({ title, bodyHTML }) {
  const existing = document.querySelector('.modal-overlay[data-modal="setting"]');
  existing?.remove();

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.setAttribute('data-modal', 'setting');
  overlay.innerHTML = `
    <div class="modal glass" role="dialog" aria-modal="true" aria-label="${ui.escapeHTML(title)}" style="max-width:720px; width: min(720px, calc(100% - 24px));">
      <div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; gap:12px;">
        <div>
          <div style="font-weight:900; font-size:16px;">${ui.escapeHTML(title)}</div>
        </div>
        <button class="btn" data-modal-close type="button">✕</button>
      </div>
      <div class="modal-body" style="margin-top:12px;">${bodyHTML}</div>
    </div>
  `;
  document.body.appendChild(overlay);
  return overlay;
}

export function renderSetting(container) {
  const role = auth.role();
  // setting is protected by route guard in routes/layout.

  const s0 = storage.getSettings();
  const settings = {
    namaGym: s0.namaGym || 'ALPHA GYM',
    alamat: s0.alamat || '',
    noHP: s0.noHP || '',
    instagram: s0.instagram || '',
    facebook: s0.facebook || '',
    whatsapp: s0.whatsapp || '',
    printer: s0.printer || 'default',
    pajakPersen: toNumber(s0.pajakPersen, 0),
    diskonDefault: toNumber(s0.diskonDefault, 0),
    diskonDefaultPersen: toNumber(s0.diskonDefaultPersen, 0),
    serviceChargePersen: toNumber(s0.serviceChargePersen, 0),
    mataUang: s0.mataUang || 'IDR',
    logoText: s0.logoText || s0.namaGym || 'ALPHA GYM',
    logoImage: s0.logoImage || '',
    // membership rules (optional)
    hargaMembership: s0.hargaMembership || {
      // ALPHA MEMBER
      
      ALPHA_1BULAN: 130000,
      ALPHA_3BULAN: 349000,
      ALPHA_6BULAN: 650000,
      ALPHA_12BULAN: 1200000,
      // KHUSUS PELAJAR
      PELAJAR_1BULAN: 90000
    }
  };

  renderShell({
    container,
    active: '/setting',
    contentEl: `
      <section class="fade-in">
        <div class="card" style="padding:14px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
            <div>
              <div style="font-weight:900; font-size:18px;">Setting</div>
              <div style="color:var(--muted); font-size:13px; margin-top:6px;">
                Update pengaturan POS (pajak, diskon default, service charge, mata uang, dan aturan membership).
              </div>
            </div>
            <div style="color:var(--muted); font-size:13px; padding-top:6px;">Role: <b>${ui.escapeHTML(role || '-')}</b></div>
          </div>

          <div style="height:12px"></div>

          <div class="grid-2" style="align-items:start;">
            <div class="card" style="padding:12px; background:rgba(255,255,255,.03);">
              <div style="font-weight:900;">Info Gym</div>
              <div style="height:10px"></div>

              <label class="label">Nama Gym</label>
              <input class="input" id="set_namaGym" value="${ui.escapeHTML(settings.namaGym)}" />

              <div style="height:10px"></div>
              <label class="label">Alamat</label>
              <input class="input" id="set_alamat" value="${ui.escapeHTML(settings.alamat)}" />

              <div style="height:10px"></div>
              <label class="label">No HP</label>
              <input class="input" id="set_noHP" value="${ui.escapeHTML(settings.noHP)}" />

              <div style="height:10px"></div>
              <div class="grid-2">
                <div>
                  <label class="label">Instagram</label>
                  <input class="input" id="set_instagram" value="${ui.escapeHTML(settings.instagram)}" />
                </div>
                <div>
                  <label class="label">Facebook</label>
                  <input class="input" id="set_facebook" value="${ui.escapeHTML(settings.facebook)}" />
                </div>
              </div>

              <div style="height:10px"></div>
              <label class="label">WhatsApp</label>
              <input class="input" id="set_whatsapp" value="${ui.escapeHTML(settings.whatsapp)}" />

              <div style="height:10px"></div>
              <label class="label">Logo Text</label>
              <input class="input" id="set_logoText" value="${ui.escapeHTML(settings.logoText)}" />

              <div style="height:10px"></div>
              <label class="label">Logo (pilih dari galeri/ file) - opsional</label>
              <input class="input" id="set_logoImage" type="file" accept="image/*" />
              <div style="color:var(--muted); font-size:12px; margin-top:6px;">Tip: logo disimpan sebagai DataURL di LocalStorage.</div>
            </div>

            <div class="card" style="padding:12px; background:rgba(255,255,255,.03);">
              <div style="font-weight:900;">Keuangan POS</div>
              <div style="height:10px"></div>

              <div class="grid-2">
                <div>
                  <label class="label">Mata uang</label>
                  <select class="input" id="set_mataUang">
                    <option value="IDR" ${settings.mataUang === 'IDR' ? 'selected' : ''}>IDR</option>
                    <option value="USD" ${settings.mataUang === 'USD' ? 'selected' : ''}>USD</option>
                  </select>
                </div>
                <div>
                  <label class="label">Printer</label>
                  <input class="input" id="set_printer" value="${ui.escapeHTML(settings.printer)}" />
                </div>
              </div>

              <div style="height:10px"></div>

              <div class="grid-2">
                <div>
                  <label class="label">Pajak (%)</label>
                  <input class="input" type="number" min="0" step="0.5" id="set_pajakPersen" value="${ui.escapeHTML(String(settings.pajakPersen))}" />
                </div>
                <div>
                  <label class="label">Service charge (%)</label>
                  <input class="input" type="number" min="0" step="0.5" id="set_serviceChargePersen" value="${ui.escapeHTML(String(settings.serviceChargePersen))}" />
                </div>
              </div>

              <div style="height:10px"></div>

              <div class="grid-2">
                <div>
                  <label class="label">Diskon default (Rp)</label>
                  <input class="input" type="number" min="0" step="100" id="set_diskonDefault" value="${ui.escapeHTML(String(settings.diskonDefault))}" />
                </div>
                <div>
                  <label class="label">Diskon default (%)</label>
                  <input class="input" type="number" min="0" step="0.5" id="set_diskonDefaultPersen" value="${ui.escapeHTML(String(settings.diskonDefaultPersen))}" />
                </div>
              </div>
            </div>
          </div>

          <div style="height:12px"></div>

          <div class="card" style="padding:12px; background:rgba(255,255,255,.03);">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
              <div>
                <div style="font-weight:900;">Harga Membership</div>
                <div style="color:var(--muted); font-size:12px; margin-top:6px;">POS dan CRUD Member akan memakai rules ini.</div>
              </div>
              ${role === 'ADMIN' ? `<button class="btn" type="button" data-ripple id="btnAddJenisMember">+ Tambah Jenis Member</button>` : ''}
            </div>

            <div style="height:10px"></div>

            <div class="grid-2">
              <div>
                <label class="label">ALPHA MEMBER - 1 Bulan</label>
                <input class="input" type="number" min="0" step="100" id="set_m_ALPHA_1BULAN" value="${ui.escapeHTML(String(settings.hargaMembership?.ALPHA_1BULAN ?? 130000))}" />
              </div>
              <div>
                <label class="label">ALPHA MEMBER - 3 Bulan</label>
                <input class="input" type="number" min="0" step="100" id="set_m_ALPHA_3BULAN" value="${ui.escapeHTML(String(settings.hargaMembership?.ALPHA_3BULAN ?? 349000))}" />
              </div>
              <div>
                <label class="label">ALPHA MEMBER - 6 Bulan</label>
                <input class="input" type="number" min="0" step="100" id="set_m_ALPHA_6BULAN" value="${ui.escapeHTML(String(settings.hargaMembership?.ALPHA_6BULAN ?? 650000))}" />
              </div>
              <div>
                <label class="label">ALPHA MEMBER - 12 Bulan</label>
                <input class="input" type="number" min="0" step="100" id="set_m_ALPHA_12BULAN" value="${ui.escapeHTML(String(settings.hargaMembership?.ALPHA_12BULAN ?? 1200000))}" />
              </div>
              <div>
                <label class="label">KHUSUS PELAJAR - 1 Bulan</label>
                <input class="input" type="number" min="0" step="100" id="set_m_PELAJAR_1BULAN" value="${ui.escapeHTML(String(settings.hargaMembership?.PELAJAR_1BULAN ?? 90000))}" />
              </div>
              <div>
                <label class="label">NOTE</label>
                <div style="color:var(--muted); font-size:12px; line-height:1.4; padding-top:8px;">
                  UNTUK PELAJAR / MAHASISWA WAJIB TUNJUKKAN KARTU PELAJAR / KARTU MAHASISWA
                </div>
              </div>
            </div>

            <div id="customMembershipWrapper" style="margin-top:14px; display:${role === 'ADMIN' ? 'block' : 'none'};">
              <div style="color:var(--muted); font-size:12px; margin-bottom:8px;">Custom membership (admin only). Hanya tipenya yang ditambahkan akan tampil di Member.</div>
              <div class="row" style="gap:10px; align-items:center;">
                <div class="col" style="min-width:260px; flex:1;">
                  <label class="label">Daftar custom (dari settings.hargaMembership)</label>
                  <div id="customMembershipList" style="color:var(--muted); font-size:12px; line-height:1.5; padding:10px; border:1px dashed rgba(255,255,255,.15); border-radius:12px; background:rgba(0,0,0,.06);">(tidak ada)</div>
                </div>
              </div>
            </div>
          </div>

          <div style="height:14px"></div>

          <div style="display:flex; justify-content:flex-end; gap:10px;">
            <button class="btn" type="button" data-ripple id="btnReset">Reset</button>
            <button class="btn primary" type="button" data-ripple id="btnSave">Simpan Setting</button>
          </div>

          <div style="height:10px"></div>
          <div style="color:var(--muted); font-size:12px;">Catatan: setting tersimpan di LocalStorage.</div>
        </div>
      </section>
    `
  });

  const root = document.getElementById('app') || container;
  const btnSave = root.querySelector('#btnSave');
  const btnReset = root.querySelector('#btnReset');

  const btn = {
    namaGym: root.querySelector('#set_namaGym'),
    alamat: root.querySelector('#set_alamat'),
    noHP: root.querySelector('#set_noHP'),
    instagram: root.querySelector('#set_instagram'),
    facebook: root.querySelector('#set_facebook'),
    whatsapp: root.querySelector('#set_whatsapp'),
    logoText: root.querySelector('#set_logoText'),
    logoImage: root.querySelector('#set_logoImage'),
    printer: root.querySelector('#set_printer'),
    mataUang: root.querySelector('#set_mataUang'),
    pajakPersen: root.querySelector('#set_pajakPersen'),
    serviceChargePersen: root.querySelector('#set_serviceChargePersen'),
    diskonDefault: root.querySelector('#set_diskonDefault'),
    diskonDefaultPersen: root.querySelector('#set_diskonDefaultPersen'),
    m_ALPHA_1BULAN: root.querySelector('#set_m_ALPHA_1BULAN'),
    m_ALPHA_3BULAN: root.querySelector('#set_m_ALPHA_3BULAN'),
    m_ALPHA_6BULAN: root.querySelector('#set_m_ALPHA_6BULAN'),
    m_ALPHA_12BULAN: root.querySelector('#set_m_ALPHA_12BULAN'),
    m_PELAJAR_1BULAN: root.querySelector('#set_m_PELAJAR_1BULAN'),
    btnAddJenisMember: root.querySelector('#btnAddJenisMember'),
    customMembershipList: root.querySelector('#customMembershipList'),
    customMembershipWrapper: root.querySelector('#customMembershipWrapper')
  };

  function readForm() {
    const current = storage.getSettings();

    // sync logo text + logo image (optional)
    const logoText = normalizeSpaces(btn.logoText?.value) || normalizeSpaces(btn.namaGym?.value) || 'ALPHA GYM';
    const logoImage = normalizeSpaces(btn.logoImage?.value) || '';

    const hargaMembership = {
      ALPHA_1BULAN: Math.max(0, toNumber(btn.m_ALPHA_1BULAN?.value, 0)),
      ALPHA_3BULAN: Math.max(0, toNumber(btn.m_ALPHA_3BULAN?.value, 0)),
      ALPHA_6BULAN: Math.max(0, toNumber(btn.m_ALPHA_6BULAN?.value, 0)),
      ALPHA_12BULAN: Math.max(0, toNumber(btn.m_ALPHA_12BULAN?.value, 0)),
      PELAJAR_1BULAN: Math.max(0, toNumber(btn.m_PELAJAR_1BULAN?.value, 0))
    };

    const next = {
      ...current,
      namaGym: normalizeSpaces(btn.namaGym?.value) || 'ALPHA GYM',
      alamat: normalizeSpaces(btn.alamat?.value),
      noHP: normalizeSpaces(btn.noHP?.value),
      instagram: normalizeSpaces(btn.instagram?.value),
      facebook: normalizeSpaces(btn.facebook?.value),
      whatsapp: normalizeSpaces(btn.whatsapp?.value),
      logoText,
      logoImage,
      printer: normalizeSpaces(btn.printer?.value) || 'default',
      mataUang: normalizeSpaces(btn.mataUang?.value) || 'IDR',
      pajakPersen: Math.max(0, toNumber(btn.pajakPersen?.value, 0)),
      diskonDefault: Math.max(0, toNumber(btn.diskonDefault?.value, 0)),
      diskonDefaultPersen: Math.max(0, toNumber(btn.diskonDefaultPersen?.value, 0)),
      serviceChargePersen: Math.max(0, toNumber(btn.serviceChargePersen?.value, 0)),
      hargaMembership
    };

    // persist
    storage.setSettings(next);
    return next;
  }

  function resetForm() {
    const s = storage.getSettings();
    if (btn.logoImage && btn.logoImage.type === 'file') {
      btn.logoImage.value = '';
    }
    // We reset inputs to current persisted values.
    btn.namaGym.value = s.namaGym || 'ALPHA GYM';
    btn.alamat.value = s.alamat || '';
    btn.noHP.value = s.noHP || '';
    btn.instagram.value = s.instagram || '';
    btn.facebook.value = s.facebook || '';
    btn.whatsapp.value = s.whatsapp || '';
    btn.logoText.value = s.logoText || s.namaGym || 'ALPHA GYM';
    btn.printer.value = s.printer || 'default';
    btn.mataUang.value = s.mataUang || 'IDR';
    btn.pajakPersen.value = String(toNumber(s.pajakPersen, 0));
    btn.serviceChargePersen.value = String(toNumber(s.serviceChargePersen, 0));
    btn.diskonDefault.value = String(toNumber(s.diskonDefault, 0));
    btn.diskonDefaultPersen.value = String(toNumber(s.diskonDefaultPersen, 0));
    btn.m_ALPHA_1BULAN.value = String(toNumber(s.hargaMembership?.ALPHA_1BULAN, 130000));
    btn.m_ALPHA_3BULAN.value = String(toNumber(s.hargaMembership?.ALPHA_3BULAN, 349000));
    btn.m_ALPHA_6BULAN.value = String(toNumber(s.hargaMembership?.ALPHA_6BULAN, 650000));
    btn.m_ALPHA_12BULAN.value = String(toNumber(s.hargaMembership?.ALPHA_12BULAN, 1200000));
    btn.m_PELAJAR_1BULAN.value = String(toNumber(s.hargaMembership?.PELAJAR_1BULAN, 90000));
  }

  function getCustomMembershipTypesFromSettings() {
    const s = storage.getSettings();
    const rule = s?.hargaMembership;
    if (!rule || typeof rule !== 'object') return [];
    const builtIn = new Set(['ALPHA_1BULAN', 'ALPHA_3BULAN', 'ALPHA_6BULAN', 'ALPHA_12BULAN', 'PELAJAR_1BULAN']);
    return Object.keys(rule).filter(k => !builtIn.has(k));
  }

  function renderCustomMembershipList() {
    if (!btn.customMembershipList) return;
    const types = getCustomMembershipTypesFromSettings();
    if (!types.length) {
      btn.customMembershipList.textContent = '(tidak ada)';
      return;
    }
    // show as list "TYPE - price"
    const rule = storage.getSettings()?.hargaMembership || {};
    btn.customMembershipList.innerHTML = types
      .map(t => {
        const p = rule?.[t];
        const price = typeof p === 'number' ? p : Number(p);
        const safePrice = Number.isFinite(price) ? price : 0;
        return `<div>• <b>${ui.escapeHTML(t)}</b> : ${ui.formatMoney(safePrice, storage.getSettings().mataUang)}</div>`;
      })
      .join('');
  }

  function normalizeMembershipTypeInput(type) {
    // Expected by member page is already uppercase with underscore.
    // We'll sanitize spaces/dashes and force underscore.
    const raw = normalizeSpaces(type);
    if (!raw) return '';
    return raw
      .toUpperCase()
      .replace(/\s+/g, '_')
      .replace(/-+/g, '_')
      .replace(/[^A-Z0-9_]/g, '');
  }

  function openAddJenisMemberModal() {
    const overlay = openModal({
      title: 'Tambah Jenis Member (Admin)',
      bodyHTML: `
        <div class="card" style="padding:14px; background:rgba(255,255,255,.02);">
          <div style="color:var(--muted); font-size:12px; margin-bottom:10px; line-height:1.4;">
            Tipe membership harus cocok dengan yang akan dipakai saat input Member.
            Contoh: <b>ALPHA_2BULAN</b> atau <b>VIP_1BULAN</b>.
          </div>

          <div class="grid-2">
            <div>
              <label class="label">Jenis (TYPE)</label>
              <input class="input" id="addMemType" placeholder="MIS: VIP_1BULAN" />
            </div>
            <div>
              <label class="label">Harga (angka)</label>
              <input class="input" type="number" min="0" step="100" id="addMemPrice" placeholder="contoh: 150000" />
            </div>
          </div>

          <div style="height:12px"></div>

          <div style="display:flex; justify-content:flex-end; gap:10px;">
            <button class="btn" type="button" data-modal-close>Cancel</button>
            <button class="btn primary" type="button" id="addMemSubmit">Simpan</button>
          </div>
        </div>
      `
    });

    const typeEl = overlay.querySelector('#addMemType');
    const priceEl = overlay.querySelector('#addMemPrice');
    const submitEl = overlay.querySelector('#addMemSubmit');

    overlay.querySelector('[data-modal-close]')?.addEventListener('click', () => {
      // modal remove handled by global? fallback not needed.
    });

    submitEl?.addEventListener('click', () => {
      const type = normalizeMembershipTypeInput(typeEl?.value || '');
      const priceRaw = priceEl?.value;
      const price = Math.max(0, toNumber(priceRaw, NaN));

      if (!type || type.length < 3) {
        ui.showToast({ type: 'error', title: 'Jenis tidak valid', desc: 'Minimal 3 karakter. Gunakan A-Z/0-9/_ (nanti dibersihkan otomatis).' });
        return;
      }
      if (!Number.isFinite(priceRaw) && !Number.isFinite(price)) {
        ui.showToast({ type: 'error', title: 'Harga tidak valid', desc: 'Masukkan angka harga.' });
        return;
      }

      const current = storage.getSettings();
      const hargaMembership = current.hargaMembership && typeof current.hargaMembership === 'object' ? current.hargaMembership : {};

      // built-in override allowed, but we'll prevent duplicates silently.
      hargaMembership[type] = price;

      storage.setSettings({ ...current, hargaMembership });

      // update list immediately + also update the inline fields if user added built-in ones.
      renderCustomMembershipList();

      // if type is one of built-ins, user should still press Save Setting to persist other settings,
      // but we already persisted hargaMembership immediately.
      ui.showToast({ type: 'success', title: 'Jenis member ditambahkan', desc: `Tipe: ${type}` });

      overlay.remove();

      // optionally update default form values for built-ins.
      resetForm();
    });
  }

  btnReset?.addEventListener('click', () => {
    resetForm();
    ui.showToast({ type: 'info', title: 'Form di-reset', desc: 'Menggunakan nilai yang tersimpan.' });
  });

  btnSave?.addEventListener('click', () => {
    try {
      btnSave.disabled = true;
      btnSave.textContent = 'Menyimpan...';
      setTimeout(() => {
        readForm();
        ui.showToast({ type: 'success', title: 'Setting tersimpan', desc: 'POS akan memakai setting terbaru.' });
        btnSave.disabled = false;
        btnSave.textContent = 'Simpan Setting';
      }, 120);
    } catch (e) {
      btnSave.disabled = false;
      btnSave.textContent = 'Simpan Setting';
      ui.showToast({ type: 'error', title: 'Gagal simpan', desc: String(e?.message || e) });
    }
  });

  btn.btnAddJenisMember?.addEventListener('click', () => {
    if (role !== 'ADMIN') {
      ui.showToast({ type: 'error', title: 'Akses ditolak', desc: 'Hanya admin yang dapat menambah jenis member.' });
      return;
    }
    openAddJenisMemberModal();
  });

  renderCustomMembershipList();

  openModal;
}

