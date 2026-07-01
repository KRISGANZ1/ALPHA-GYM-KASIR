import { renderShell } from './layout.js';
import { storage } from '../../storage.js';
import { ui } from '../../utils.js';
import { auth } from '../auth.js';

function safeStr(v) {
  return String(v ?? '');
}

function normalizeSpaces(s) {
  return safeStr(s).replace(/\s+/g, ' ').trim();
}

function sortBy(arr, key, dir = 'desc') {
  const m = dir === 'asc' ? 1 : -1;
  return [...arr].sort((a, b) => {
    const av = a?.[key];
    const bv = b?.[key];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * m;
    return String(av).localeCompare(String(bv), 'id') * m;
  });
}

function paginate(arr, page = 1, pageSize = 10) {
  const total = arr.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const p = Math.min(Math.max(1, page), pages);
  const start = (p - 1) * pageSize;
  const items = arr.slice(start, start + pageSize);
  return { items, total, pages, page: p };
}

function roleCanManageProduk(role) {
  return role === 'ADMIN';
}

function openModal({ title, bodyHTML, footerHTML = '' }) {
  const existing = document.querySelector('.modal-overlay[data-modal="produk"]');
  existing?.remove();

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.setAttribute('data-modal', 'produk');
  overlay.innerHTML = `
    <div class="modal glass" role="dialog" aria-modal="true" aria-label="${ui.escapeHTML(title)}" style="max-width:980px; width: min(980px, calc(100% - 24px));">
      <div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; gap:12px;">
        <div>
          <div style="font-weight:900; font-size:16px;">${ui.escapeHTML(title)}</div>
        </div>
        <button class="btn" data-modal-close type="button">✕</button>
      </div>
      <div class="modal-body" style="margin-top:12px;">${bodyHTML}</div>
      ${footerHTML ? `<div class="modal-footer" style="margin-top:14px;">${footerHTML}</div>` : ''}
    </div>
  `;
  document.body.appendChild(overlay);
  return overlay;
}

function openConfirmModal({ title, message, actionText, onConfirm }) {
  openModal({
    title,
    bodyHTML: `
      <div style="color:var(--muted); font-size:13px;">${ui.escapeHTML(message)}</div>
    `,
    footerHTML: `
      <div style="display:flex; justify-content:flex-end; gap:10px;">
        <button class="btn" type="button" data-modal-close>Cancel</button>
        <button class="btn danger" type="button" id="produkConfirm">${ui.escapeHTML(actionText)}</button>
      </div>
    `
  });

  document.querySelector('.modal-overlay[data-modal="produk"] #produkConfirm')?.addEventListener('click', () => {
    onConfirm();
    document.querySelector('.modal-overlay[data-modal="produk"]')?.remove();
  });
}

function toNumber(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function validateProdukPayload(payload) {
  const errors = [];
  const nama = normalizeSpaces(payload.nama);
  const kategori = normalizeSpaces(payload.kategori);
  const sku = normalizeSpaces(payload.sku);
  const barcode = normalizeSpaces(payload.barcode);

  const hargaBeli = toNumber(payload.hargaBeli, NaN);
  const hargaJual = toNumber(payload.hargaJual, NaN);
  const stok = toNumber(payload.stok, NaN);
  const stokMin = toNumber(payload.stokMin, NaN);

  if (!nama || nama.length < 2) errors.push('Nama produk minimal 2 karakter.');
  if (!kategori) errors.push('Kategori wajib diisi.');
  if (!sku) errors.push('SKU wajib diisi.');

  if (!Number.isFinite(hargaBeli) || hargaBeli < 0) errors.push('Harga beli tidak valid.');
  if (!Number.isFinite(hargaJual) || hargaJual < 0) errors.push('Harga jual tidak valid.');
  if (!Number.isFinite(stok) || stok < 0) errors.push('Stok tidak valid.');
  if (!Number.isFinite(stokMin) || stokMin < 0) errors.push('Minimum stok tidak valid.');

  if (barcode && !/^[0-9A-Za-z\-]+$/.test(barcode)) errors.push('Barcode hanya boleh huruf/angka (dan -).');

  return { ok: errors.length === 0, errors, value: { nama, kategori, sku, barcode: barcode || null, hargaBeli, hargaJual, stok, stokMin } };
}

function formatStokWarn(stok, stokMin) {
  const s = toNumber(stok, 0);
  const m = toNumber(stokMin, 0);
  if (m > 0 && s <= m) {
    return `<span style="color:rgba(255,77,109,.95); font-weight:900;">${ui.escapeHTML(String(s))} (LOW)</span>`;
  }
  return `<span style="font-weight:900;">${ui.escapeHTML(String(s))}</span>`;
}

export function renderProduk(container) {
  const role = auth.role();
  const canManage = roleCanManageProduk(role);

  const allProdukRaw = storage.getProduks();
  const kategoriList = Array.from(new Set(allProdukRaw.map(p => (p.kategori ?? '').toString()).filter(Boolean)));

  const contentEl = `
    <section class="fade-in">
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
          <div>
            <div style="font-weight:900; font-size:18px;">Produk</div>
            <div style="color:var(--muted); font-size:13px; margin-top:6px;">CRUD produk + stok minimum & warning.</div>
          </div>
          <div>
            ${canManage ? `<button class="btn primary" data-ripple id="btnAddProduk">Tambah Produk</button>` : ''}
          </div>
        </div>

        <div style="height:14px"></div>

        <div class="grid-4">
          <div>
            <label class="label">Search</label>
            <input class="input" id="prodSearch" placeholder="nama / SKU / barcode" />
          </div>
          <div>
            <label class="label">Kategori</label>
            <select class="input" id="prodFilterKategori">
              <option value="ALL">Semua</option>
              ${kategoriList.map(k => `<option value="${ui.escapeHTML(k)}">${ui.escapeHTML(k)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="label">Sort</label>
            <select class="input" id="prodSortKey">
              <option value="updatedAt">Terbaru</option>
              <option value="nama">Nama</option>
              <option value="hargaJual">Harga Jual</option>
              <option value="stok">Stok</option>
            </select>
          </div>
          <div>
            <label class="label">Tampilkan</label>
            <select class="input" id="prodFilterStok">
              <option value="ALL">Semua</option>
              <option value="LOW">Habis/Low stok</option>
            </select>
          </div>
        </div>

        <div style="height:12px"></div>

        <div class="row" style="align-items:center; justify-content:space-between;">
          <div class="col" style="color:var(--muted); font-size:13px;">Total: <span id="prodTotal">0</span></div>
          <div class="col" style="display:flex; gap:10px; align-items:center; justify-content:flex-end;">
            <div style="display:flex; gap:8px; align-items:center;">
              <label class="label" style="margin:0;">Per halaman</label>
              <select class="input" id="prodPageSize" style="width:110px;">
                <option value="10">10</option>
                <option value="20">20</option>
                <option value="50">50</option>
              </select>
            </div>
            <div style="display:flex; gap:8px; align-items:center;">
              <button class="btn" data-ripple type="button" id="prodPrev">‹</button>
              <div style="min-width:52px; text-align:center; color:var(--muted); font-size:13px;" id="prodPageInfo">1/1</div>
              <button class="btn" data-ripple type="button" id="prodNext">›</button>
            </div>
          </div>
        </div>

        <div style="height:12px"></div>

        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Produk</th>
                <th>Kategori</th>
                <th>SKU</th>
                <th>Harga Jual</th>
                <th>Stok</th>
                <th style="min-width:180px;">Aksi</th>
              </tr>
            </thead>
            <tbody id="prodTbody"></tbody>
          </table>
        </div>

        <div id="prodEmpty" style="display:none; margin-top:12px; color:var(--muted); font-size:13px;">Tidak ada produk sesuai filter.</div>
      </div>
    </section>
  `;

  renderShell({ container, active: '/produk', contentEl });

  const root = document.getElementById('app') || container;
  const el = {
    search: root.querySelector('#prodSearch'),
    filterKategori: root.querySelector('#prodFilterKategori'),
    sortKey: root.querySelector('#prodSortKey'),
    filterStok: root.querySelector('#prodFilterStok'),
    pageSize: root.querySelector('#prodPageSize'),
    prev: root.querySelector('#prodPrev'),
    next: root.querySelector('#prodNext'),
    total: root.querySelector('#prodTotal'),
    pageInfo: root.querySelector('#prodPageInfo'),
    tbody: root.querySelector('#prodTbody'),
    empty: root.querySelector('#prodEmpty'),
    btnAdd: root.querySelector('#btnAddProduk')
  };

  let state = { page: 1, loading: false };

  function getAllProdukNormalized() {
    return storage.getProduks().map(p => {
      const kategori = p.kategori ?? '—';
      const stok = typeof p.stok === 'number' ? p.stok : toNumber(p.stok, 0);
      const stokMin = typeof p.stokMin === 'number' ? p.stokMin : toNumber(p.stokMin, 0);
      return {
        ...p,
        kategori,
        stok,
        stokMin,
        updatedAt: p.updatedAt ?? p.createdAt ?? 0
      };
    });
  }

  function setLoading(on) {
    state.loading = on;
    if (el.prev) el.prev.disabled = on;
    if (el.next) el.next.disabled = on;
    if (el.btnAdd) el.btnAdd.disabled = on;
    if (el.tbody) el.tbody.style.opacity = on ? '0.6' : '1';
  }

  function renderTable() {
    const query = normalizeSpaces(el.search?.value);
    const kategori = el.filterKategori?.value || 'ALL';
    const sortKey = el.sortKey?.value || 'updatedAt';
    const stokFilter = el.filterStok?.value || 'ALL';

    let data = getAllProdukNormalized();

    if (query) {
      data = data.filter(p => {
        const hay = [p.nama, p.sku, p.barcode].map(safeStr).join(' ').toLowerCase();
        return hay.includes(query.toLowerCase());
      });
    }

    if (kategori !== 'ALL') data = data.filter(p => (p.kategori || '') === kategori);

    if (stokFilter === 'LOW') {
      data = data.filter(p => {
        const s = toNumber(p.stok, 0);
        const m = toNumber(p.stokMin, 0);
        return m > 0 && s <= m;
      });
    }

    data = sortBy(data, sortKey, 'desc');

    const pageSize = Number(el.pageSize?.value || 10);
    const { items, total, pages, page } = paginate(data, state.page, pageSize);
    state.page = page;

    if (el.total) el.total.textContent = String(total);
    if (el.pageInfo) el.pageInfo.textContent = `${page}/${pages}`;

    el.tbody.innerHTML = '';

    if (!items.length) {
      el.empty.style.display = 'block';
      return;
    }
    el.empty.style.display = 'none';

    el.tbody.innerHTML = items.map(p => {
      const imageHTML = p.gambarB64
        ? `<img src="${p.gambarB64}" alt="${ui.escapeHTML(p.nama)}" style="width:34px; height:34px; object-fit:cover; border-radius:10px; border:1px solid rgba(255,255,255,.12);">`
        : '';

      const label = `${ui.escapeHTML(p.nama)}${p.sku ? `<div style="color:var(--muted); font-size:12px; margin-top:2px;">${ui.escapeHTML(p.sku)}</div>` : ''}`;

      const aksi = [];
      aksi.push(`<button class="btn" data-ripple type="button" data-action="detail" data-id="${p.id}">Detail</button>`);

      if (canManage) {
        aksi.push(`<button class="btn" data-ripple type="button" data-action="edit" data-id="${p.id}">Edit</button>`);
        aksi.push(`<button class="btn danger" data-ripple type="button" data-action="delete" data-id="${p.id}">Delete</button>`);
      }

      return `
        <tr>
          <td style="font-weight:800;">${imageHTML}<span style="margin-left:${imageHTML ? '10' : '0'}px;">${label}</span></td>
          <td>${ui.escapeHTML(p.kategori || '-')}</td>
          <td>${ui.escapeHTML(p.sku || '-')}</td>
          <td>${ui.formatMoney(p.hargaJual || 0, storage.getSettings().mataUang)}</td>
          <td>${formatStokWarn(p.stok, p.stokMin)}</td>
          <td><div style="display:flex; gap:8px; flex-wrap:wrap;">${aksi.join('')}</div></td>
        </tr>
      `;
    }).join('');
  }

  function openDetailModal({ produk }) {
    const p = produk;
    const hargaBeli = p.hargaBeli || 0;
    const hargaJual = p.hargaJual || 0;
    const gain = hargaJual - hargaBeli;

    openModal({
      title: 'Detail Produk',
      bodyHTML: `
        <div style="display:flex; gap:14px; align-items:flex-start;">
          <div>
            ${p.gambarB64
              ? `<img src="${p.gambarB64}" alt="produk" style="width:140px; height:140px; object-fit:cover; border-radius:18px; border:1px solid rgba(255,255,255,.12);">`
              : `<div style="width:140px; height:140px; border-radius:18px; border:1px dashed rgba(255,255,255,.18); display:flex; align-items:center; justify-content:center; color:var(--muted);">No Image</div>`}
          </div>
          <div style="flex:1;">
            <div style="font-weight:900; font-size:18px;">${ui.escapeHTML(p.nama)}</div>
            <div style="color:var(--muted); font-size:13px; margin-top:4px;">Kategori: ${ui.escapeHTML(p.kategori || '-')}&nbsp;•&nbsp;SKU: ${ui.escapeHTML(p.sku || '-')}${p.barcode ? `&nbsp;•&nbsp;Barcode: ${ui.escapeHTML(p.barcode)}` : ''}</div>
            <div style="height:12px"></div>
            <div class="grid-2">
              <div>
                <div style="color:var(--muted); font-size:12px; font-weight:700;">Harga Beli</div>
                <div style="font-weight:900; font-size:16px; margin-top:4px; color:var(--gold);">${ui.formatMoney(hargaBeli, storage.getSettings().mataUang)}</div>
              </div>
              <div>
                <div style="color:var(--muted); font-size:12px; font-weight:700;">Harga Jual</div>
                <div style="font-weight:900; font-size:16px; margin-top:4px; color:var(--gold);">${ui.formatMoney(hargaJual, storage.getSettings().mataUang)}</div>
              </div>
            </div>
            <div style="height:12px"></div>
            <div class="grid-2">
              <div>
                <div style="color:var(--muted); font-size:12px; font-weight:700;">Stok</div>
                <div style="font-weight:900; font-size:16px; margin-top:4px;">${formatStokWarn(p.stok, p.stokMin)}</div>
              </div>
              <div>
                <div style="color:var(--muted); font-size:12px; font-weight:700;">Profit (perkiraan)</div>
                <div style="font-weight:900; font-size:16px; margin-top:4px; color:${gain >= 0 ? 'var(--gold)' : 'rgba(255,77,109,.95)'};">${ui.formatMoney(gain, storage.getSettings().mataUang)}</div>
              </div>
            </div>
            <div style="height:12px"></div>
            <div style="color:var(--muted); font-size:12px;">Updated: ${new Date(p.updatedAt || p.createdAt || Date.now()).toLocaleString('id-ID')}</div>
          </div>
        </div>
      `
    });
  }

  function openAddEditModal({ mode, produk }) {
    const initial = {
      nama: produk?.nama ?? '',
      kategori: produk?.kategori ?? 'Umum',
      sku: produk?.sku ?? '',
      barcode: produk?.barcode ?? '',
      hargaBeli: produk?.hargaBeli ?? 0,
      hargaJual: produk?.hargaJual ?? 0,
      stok: produk?.stok ?? 0,
      stokMin: produk?.stokMin ?? 0,
      gambarB64: produk?.gambarB64 ?? ''
    };

    const previewHTML = initial.gambarB64
      ? `<img src="${initial.gambarB64}" alt="preview" style="width:120px; height:120px; object-fit:cover; border-radius:16px; border:1px solid rgba(255,255,255,.12);">`
      : `<div style="width:120px; height:120px; border-radius:16px; border:1px dashed rgba(255,255,255,.18); display:flex; align-items:center; justify-content:center; color:var(--muted);">No Image</div>`;

    const overlay = openModal({
      title: mode === 'add' ? 'Tambah Produk' : 'Edit Produk',
      bodyHTML: `
        <form id="produkForm" class="card" style="padding:14px;">
          <div class="grid-2">
            <div>
              <label class="label">Nama Produk</label>
              <input class="input" name="nama" value="${ui.escapeHTML(initial.nama)}" placeholder="Nama Produk" />
            </div>
            <div>
              <label class="label">Kategori</label>
              <input class="input" name="kategori" value="${ui.escapeHTML(initial.kategori)}" placeholder="Kategori" />
            </div>
          </div>
          <div style="height:12px"></div>
          <div class="grid-2">
            <div>
              <label class="label">SKU</label>
              <input class="input" name="sku" value="${ui.escapeHTML(initial.sku)}" placeholder="SKU" />
            </div>
            <div>
              <label class="label">Barcode (optional)</label>
              <input class="input" name="barcode" value="${ui.escapeHTML(initial.barcode || '')}" placeholder="Barcode" />
            </div>
          </div>
          <div style="height:12px"></div>
          <div class="grid-2">
            <div>
              <label class="label">Harga Beli</label>
              <input class="input" name="hargaBeli" type="number" min="0" step="1" value="${ui.escapeHTML(String(initial.hargaBeli))}" />
            </div>
            <div>
              <label class="label">Harga Jual</label>
              <input class="input" name="hargaJual" type="number" min="0" step="1" value="${ui.escapeHTML(String(initial.hargaJual))}" />
            </div>
          </div>
          <div style="height:12px"></div>
          <div class="grid-2">
            <div>
              <label class="label">Stok</label>
              <input class="input" name="stok" type="number" min="0" step="1" value="${ui.escapeHTML(String(initial.stok))}" />
            </div>
            <div>
              <label class="label">Minimum Stok</label>
              <input class="input" name="stokMin" type="number" min="0" step="1" value="${ui.escapeHTML(String(initial.stokMin))}" />
            </div>
          </div>
          <div style="height:14px"></div>
          <div style="display:flex; gap:14px; align-items:flex-start;">
            <div>
              <div class="label" style="margin-bottom:6px;">Upload Gambar (dummy/base64)</div>
              <input class="input" type="file" id="produkImgInput" accept="image/*" />
              <div style="height:10px"></div>
              <button class="btn" data-ripple type="button" id="btnUseDummyImg">Use Dummy Image</button>
            </div>
            <div>
              ${previewHTML}
              <input type="hidden" name="gambarB64" value="${ui.escapeHTML(initial.gambarB64)}" id="produkGambarB64" />
            </div>
          </div>
          <div style="height:14px"></div>
          <div style="display:flex; justify-content:flex-end; gap:10px;">
            <button class="btn" type="button" data-modal-close>Cancel</button>
            <button class="btn primary" type="button" id="produkSubmit">Simpan</button>
          </div>
        </form>
      `
    });

    const form = overlay.querySelector('#produkForm');
    const imgInput = overlay.querySelector('#produkImgInput');
    const dummyBtn = overlay.querySelector('#btnUseDummyImg');
    const gambarB64El = overlay.querySelector('#produkGambarB64');

    dummyBtn?.addEventListener('click', () => {
      const dummy = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X7l0AAAAASUVORK5CYII=';
      gambarB64El.value = dummy;
      const img = overlay.querySelector('img[alt="preview"]');
      if (img) img.src = dummy;
    });

    imgInput?.addEventListener('change', async (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      const maxBytes = 600 * 1024;
      if (file.size > maxBytes) {
        ui.showToast({ type: 'error', title: 'Gambar terlalu besar', desc: 'Maks 600KB untuk demo.' });
        return;
      }
      const b64 = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      gambarB64El.value = b64;
      const img = overlay.querySelector('img[alt="preview"]');
      if (img) img.src = b64;
    });

    overlay.querySelector('#produkSubmit')?.addEventListener('click', () => {
      if (!canManage) {
        ui.showToast({ type: 'error', title: 'Akses ditolak', desc: 'Role Anda tidak dapat mengelola produk.' });
        return;
      }

      const payload = {
        nama: form.querySelector('[name="nama"]').value,
        kategori: form.querySelector('[name="kategori"]').value,
        sku: form.querySelector('[name="sku"]').value,
        barcode: form.querySelector('[name="barcode"]').value,
        hargaBeli: form.querySelector('[name="hargaBeli"]').value,
        hargaJual: form.querySelector('[name="hargaJual"]').value,
        stok: form.querySelector('[name="stok"]').value,
        stokMin: form.querySelector('[name="stokMin"]').value,
        gambarB64: form.querySelector('[name="gambarB64"]').value
      };

      const v = validateProdukPayload(payload);
      if (!v.ok) {
        ui.showToast({ type: 'error', title: 'Validasi gagal', desc: v.errors[0] });
        return;
      }

      const nowAt = Date.now();
      const base = {
        id: mode === 'add' ? crypto.randomUUID() : produk.id,
        nama: v.value.nama,
        kategori: v.value.kategori,
        sku: v.value.sku,
        barcode: v.value.barcode,
        hargaBeli: v.value.hargaBeli,
        hargaJual: v.value.hargaJual,
        stok: v.value.stok,
        stokMin: v.value.stokMin,
        gambarB64: payload.gambarB64 || null,
        updatedAt: nowAt,
        createdAt: mode === 'add' ? nowAt : undefined
      };

      setLoading(true);
      setTimeout(() => {
        if (mode === 'add') storage.addProduk(base);
        else storage.updateProduk(produk.id, base);

        setLoading(false);
        document.querySelector('.modal-overlay[data-modal="produk"]')?.remove();
        ui.showToast({ type: 'success', title: mode === 'add' ? 'Produk ditambahkan' : 'Produk diperbarui' });
        renderProduk(container);
      }, 120);
    });
  }

  el.search?.addEventListener('input', () => {
    state.page = 1;
    renderTable();
  });
  el.filterKategori?.addEventListener('change', () => {
    state.page = 1;
    renderTable();
  });
  el.sortKey?.addEventListener('change', () => {
    renderTable();
  });
  el.filterStok?.addEventListener('change', () => {
    state.page = 1;
    renderTable();
  });
  el.pageSize?.addEventListener('change', () => {
    state.page = 1;
    renderTable();
  });
  el.prev?.addEventListener('click', () => {
    state.page = Math.max(1, state.page - 1);
    renderTable();
  });
  el.next?.addEventListener('click', () => {
    state.page = state.page + 1;
    renderTable();
  });

  el.btnAdd?.addEventListener('click', () => {
    openAddEditModal({ mode: 'add', produk: null });
  });

  el.tbody?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;

    const action = btn.getAttribute('data-action');
    const id = btn.getAttribute('data-id');

    const produk = storage.getProduks().find(p => p.id === id);
    if (!produk) return;

    if (action === 'detail') return openDetailModal({ produk });
    if (action === 'edit') {
      if (!canManage) return ui.showToast({ type: 'error', title: 'Akses ditolak' });
      return openAddEditModal({ mode: 'edit', produk });
    }
    if (action === 'delete') {
      if (!canManage) return ui.showToast({ type: 'error', title: 'Akses ditolak' });
      openConfirmModal({
        title: 'Delete Produk',
        message: 'Produk akan dihapus permanen (hard delete).',
        actionText: 'Delete',
        onConfirm: () => {
          setLoading(true);
          setTimeout(() => {
            storage.deleteProduk(id);
            setLoading(false);
            ui.showToast({ type: 'success', title: 'Produk dihapus' });
            renderProduk(container);
          }, 120);
        }
      });
    }
  });

  renderTable();
}


