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

function startOfDayMs(d) {
  const t = new Date(d);
  t.setHours(0, 0, 0, 0);
  return t.getTime();
}

function endOfDayMs(d) {
  const t = new Date(d);
  t.setHours(23, 59, 59, 999);
  return t.getTime();
}

function yyyymmdd(d) {
  const t = new Date(d);
  const y = t.getFullYear();
  const m = String(t.getMonth() + 1).padStart(2, '0');
  const day = String(t.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function monthKey(d) {
  const t = new Date(d);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`;
}

function yearKey(d) {
  const t = new Date(d);
  return String(t.getFullYear());
}

function openModal({ title, bodyHTML, footerHTML = '' }) {
  const existing = document.querySelector('.modal-overlay[data-modal="pengeluaran"]');
  existing?.remove();

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.setAttribute('data-modal', 'pengeluaran');
  overlay.innerHTML = `
    <div class="modal glass" role="dialog" aria-modal="true" aria-label="${ui.escapeHTML(title)}" style="max-width:920px; width: min(920px, calc(100% - 24px));">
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
    bodyHTML: `<div style="color:var(--muted); font-size:13px;">${ui.escapeHTML(message)}</div>`,
    footerHTML: `
      <div style="display:flex; justify-content:flex-end; gap:10px;">
        <button class="btn" type="button" data-modal-close>Cancel</button>
        <button class="btn danger" type="button" id="pengeluaranConfirm">${ui.escapeHTML(actionText)}</button>
      </div>
    `
  });

  document.querySelector('.modal-overlay[data-modal="pengeluaran"] #pengeluaranConfirm')?.addEventListener('click', () => {
    onConfirm();
    document.querySelector('.modal-overlay[data-modal="pengeluaran"]')?.remove();
  });
}

function validatePayload(payload) {
  const errors = [];
  const nama = normalizeSpaces(payload.nama);
  const nominal = toNumber(payload.nominal, NaN);
  const jenis = normalizeSpaces(payload.jenis);
  const tanggalRaw = safeStr(payload.tanggal);
  const catatan = normalizeSpaces(payload.catatan);

  if (!nama || nama.length < 2) errors.push('Nama pengeluaran minimal 2 karakter.');
  if (!Number.isFinite(nominal) || nominal < 0) errors.push('Nominal tidak valid.');

  // tanggal wajib - input type=date gives yyyy-mm-dd
  if (!tanggalRaw) errors.push('Tanggal wajib diisi.');
  const tanggalMs = tanggalRaw ? new Date(tanggalRaw + 'T00:00:00').getTime() : NaN;
  if (!Number.isFinite(tanggalMs)) errors.push('Tanggal tidak valid.');

  return {
    ok: errors.length === 0,
    errors,
    value: {
      nama,
      nominal,
      jenis: jenis || null,
      tanggalMs,
      tanggalISO: tanggalRaw,
      catatan: catatan || null
    }
  };
}

function computePeriodeTotals({ transaksis, pengeluaran, filters }) {
  // filters: { dayKey?, monthKey?, yearKey? }
  const dayKey = filters.dayKey || null;
  const mKey = filters.monthKey || null;
  const yKey = filters.yearKey || null;

  const tIn = transaksis.filter(t => {
    if (!dayKey && !mKey && !yKey) return true;
    const dKey = yyyymmdd(t.createdAt);
    const moKey = t.monthKey || monthKey(t.createdAt);
    const yrKey = yearKey(t.createdAt);
    if (dayKey) return dKey === dayKey;
    if (mKey) return moKey === mKey;
    if (yKey) return yrKey === yKey;
    return true;
  });

  const pIn = pengeluaran.filter(p => {
    if (!dayKey && !mKey && !yKey) return true;
    const dKey = yyyymmdd(p.createdAt);
    const moKey = p.monthKey || monthKey(p.createdAt);
    const yrKey = yearKey(p.createdAt);
    if (dayKey) return dKey === dayKey;
    if (mKey) return moKey === mKey;
    if (yKey) return yrKey === yKey;
    return true;
  });

  const pendapatan = tIn.reduce((acc, x) => acc + toNumber(x.total, 0), 0);
  const pengeluaranNominal = pIn.reduce((acc, x) => acc + toNumber(x.nominal, 0), 0);

  return { pendapatan, pengeluaran: pengeluaranNominal };
}

function keuntunganBulanTahunan({ transaksis, pengeluaran, monthKey, yearKey: yKey }) {
  const tMonth = transaksis.filter(t => (t.monthKey || monthKey(t.createdAt)) === monthKey);
  const pMonth = pengeluaran.filter(p => (p.monthKey || monthKey(p.createdAt)) === monthKey);

  const pendapatanBulan = tMonth.reduce((acc, x) => acc + toNumber(x.total, 0), 0);
  const pengeluaranBulan = pMonth.reduce((acc, x) => acc + toNumber(x.nominal, 0), 0);
  const keuntunganBulan = pendapatanBulan - pengeluaranBulan;

  const tYear = transaksis.filter(t => yearKey(t.createdAt) === yKey);
  const pYear = pengeluaran.filter(p => yearKey(p.createdAt) === yKey);

  const pendapatanTahunan = tYear.reduce((acc, x) => acc + toNumber(x.total, 0), 0);
  const pengeluaranTahunan = pYear.reduce((acc, x) => acc + toNumber(x.nominal, 0), 0);
  const keuntunganTahunan = pendapatanTahunan - pengeluaranTahunan;

  return { pendapatanBulan, pengeluaranBulan, keuntunganBulan, pendapatanTahunan, pengeluaranTahunan, keuntunganTahunan };
}

function roleCanManage(role) {
  return String(role || '') === 'ADMIN';
}

export function renderPengeluaran(container) {
  const role = auth.role();
  const canManage = roleCanManage(role);

  const settings = storage.getSettings();
  const currency = settings.mataUang || 'IDR';

  const allTransaksis = storage.getTransaksis();
  const allPengeluaran = storage.getPengeluaran();

  renderShell({
    container,
    active: '/pengeluaran',
    contentEl: `
      <section class="fade-in">
        <div class="card" style="padding:14px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
            <div>
              <div style="font-weight:900; font-size:18px;">Pengeluaran</div>
              <div style="color:var(--muted); font-size:13px; margin-top:6px;">CRUD pengeluaran + ringkasan pemasukan/pengeluaran per hari/bulan/tahun. Keuntungan dihitung khusus per bulan & tahunan.</div>
            </div>
            <div>
              ${canManage ? `<button class="btn primary" data-ripple type="button" id="btnTambahPengeluaran">Tambah Pengeluaran</button>` : `<div style="color:var(--muted); font-size:13px; padding-top:10px;">Hanya Admin yang bisa mengelola data.</div>`}
            </div>
          </div>

          <div style="height:12px"></div>

          <div class="grid-3" style="grid-template-columns: 1fr 1fr 1fr;">
            <div>
              <label class="label">Filter Hari</label>
              <input class="input" type="date" id="filterHari" />
            </div>
            <div>
              <label class="label">Filter Bulan</label>
              <input class="input" type="month" id="filterBulan" />
            </div>
            <div>
              <label class="label">Filter Tahun</label>
              <select class="input" id="filterTahun"></select>
            </div>
          </div>

          <div style="height:14px"></div>

          <div class="row" style="gap:14px;">
            <div class="col">
              <div class="card" style="padding:12px;">
                <div style="font-weight:900;">Ringkasan (Hari)</div>
                <div style="color:var(--muted); font-size:12px; margin-top:4px;">Pemasukan & pengeluaran pada tanggal terpilih</div>
                <div style="height:10px"></div>
                <div style="display:flex; justify-content:space-between; gap:10px;">
                  <div style="color:var(--muted); font-size:13px;">Pemasukan</div>
                  <div style="font-weight:900; color:var(--gold);" id="hariPemasukan">${ui.formatMoney(0, currency)}</div>
                </div>
                <div style="display:flex; justify-content:space-between; gap:10px; margin-top:8px;">
                  <div style="color:var(--muted); font-size:13px;">Pengeluaran</div>
                  <div style="font-weight:900; color:var(--gold);" id="hariPengeluaran">${ui.formatMoney(0, currency)}</div>
                </div>
              </div>
            </div>

            <div class="col">
              <div class="card" style="padding:12px;">
                <div style="font-weight:900;">Ringkasan (Bulan)</div>
                <div style="color:var(--muted); font-size:12px; margin-top:4px;">Keuntungan hanya dihitung per bulan</div>
                <div style="height:10px"></div>
                <div style="display:flex; justify-content:space-between; gap:10px;">
                  <div style="color:var(--muted); font-size:13px;">Pemasukan</div>
                  <div style="font-weight:900; color:var(--gold);" id="bulanPemasukan">${ui.formatMoney(0, currency)}</div>
                </div>
                <div style="display:flex; justify-content:space-between; gap:10px; margin-top:8px;">
                  <div style="color:var(--muted); font-size:13px;">Pengeluaran</div>
                  <div style="font-weight:900; color:var(--gold);" id="bulanPengeluaran">${ui.formatMoney(0, currency)}</div>
                </div>
                <div style="display:flex; justify-content:space-between; gap:10px; margin-top:8px;">
                  <div style="color:var(--muted); font-size:13px;">Keuntungan</div>
                  <div style="font-weight:1000; color:var(--gold);" id="bulanKeuntungan">${ui.formatMoney(0, currency)}</div>
                </div>
              </div>
            </div>

            <div class="col">
              <div class="card" style="padding:12px;">
                <div style="font-weight:900;">Ringkasan (Tahun)</div>
                <div style="color:var(--muted); font-size:12px; margin-top:4px;">Keuntungan dihitung per tahun</div>
                <div style="height:10px"></div>
                <div style="display:flex; justify-content:space-between; gap:10px;">
                  <div style="color:var(--muted); font-size:13px;">Pemasukan</div>
                  <div style="font-weight:900; color:var(--gold);" id="tahunPemasukan">${ui.formatMoney(0, currency)}</div>
                </div>
                <div style="display:flex; justify-content:space-between; gap:10px; margin-top:8px;">
                  <div style="color:var(--muted); font-size:13px;">Pengeluaran</div>
                  <div style="font-weight:900; color:var(--gold);" id="tahunPengeluaran">${ui.formatMoney(0, currency)}</div>
                </div>
                <div style="display:flex; justify-content:space-between; gap:10px; margin-top:8px;">
                  <div style="color:var(--muted); font-size:13px;">Keuntungan</div>
                  <div style="font-weight:1000; color:var(--gold);" id="tahunKeuntungan">${ui.formatMoney(0, currency)}</div>
                </div>
              </div>
            </div>
          </div>

          <div style="height:16px"></div>

          <div style="display:flex; justify-content:space-between; gap:12px; align-items:flex-end;">
            <div class="grid-4" style="flex:1;">
              <div>
                <label class="label">Search</label>
                <input class="input" id="searchPengeluaran" placeholder="nama / jenis / catatan" />
              </div>
              <div>
                <label class="label">Sort</label>
                <select class="input" id="sortPengeluaran">
                  <option value="createdAt_desc">Terbaru</option>
                  <option value="createdAt_asc">Terlama</option>
                  <option value="nominal_desc">Nominal terbesar</option>
                  <option value="nominal_asc">Nominal terkecil</option>
                  <option value="nama_asc">Nama A-Z</option>
                </select>
              </div>
              <div>
                <label class="label">Per halaman</label>
                <select class="input" id="pageSizePengeluaran">
                  <option value="10">10</option>
                  <option value="20">20</option>
                  <option value="50">50</option>
                </select>
              </div>
              <div>
                <label class="label">Page</label>
                <div style="display:flex; gap:8px; align-items:center;">
                  <button class="btn" data-ripple type="button" id="btnPrevPengeluaran">‹</button>
                  <div style="min-width:52px; text-align:center; color:var(--muted); font-size:13px;" id="pageInfoPengeluaran">1/1</div>
                  <button class="btn" data-ripple type="button" id="btnNextPengeluaran">›</button>
                </div>
              </div>
            </div>
          </div>

          <div style="height:12px"></div>

          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Nama</th>
                  <th>Jenis</th>
                  <th>Nominal</th>
                  <th>Catatan</th>
                  <th>Ditambahkan</th>
                  <th style="min-width:220px;">Aksi</th>
                </tr>
              </thead>
              <tbody id="tbodyPengeluaran"></tbody>
            </table>
          </div>

          <div id="emptyPengeluaran" style="display:none; margin-top:12px; color:var(--muted); font-size:13px;">Belum ada pengeluaran.</div>
        </div>
      </section>
    `
  });

  const root = document.getElementById('app') || container;

  const el = {
    filterHari: root.querySelector('#filterHari'),
    filterBulan: root.querySelector('#filterBulan'),
    filterTahun: root.querySelector('#filterTahun'),

    hariPemasukan: root.querySelector('#hariPemasukan'),
    hariPengeluaran: root.querySelector('#hariPengeluaran'),

    bulanPemasukan: root.querySelector('#bulanPemasukan'),
    bulanPengeluaran: root.querySelector('#bulanPengeluaran'),
    bulanKeuntungan: root.querySelector('#bulanKeuntungan'),

    tahunPemasukan: root.querySelector('#tahunPemasukan'),
    tahunPengeluaran: root.querySelector('#tahunPengeluaran'),
    tahunKeuntungan: root.querySelector('#tahunKeuntungan'),

    search: root.querySelector('#searchPengeluaran'),
    sort: root.querySelector('#sortPengeluaran'),
    pageSize: root.querySelector('#pageSizePengeluaran'),
    prev: root.querySelector('#btnPrevPengeluaran'),
    next: root.querySelector('#btnNextPengeluaran'),
    pageInfo: root.querySelector('#pageInfoPengeluaran'),

    tbody: root.querySelector('#tbodyPengeluaran'),
    empty: root.querySelector('#emptyPengeluaran'),

    btnTambah: root.querySelector('#btnTambahPengeluaran')
  };

  let state = { page: 1 };

  // init filters
  const now = new Date();
  const todayISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  el.filterHari.value = todayISO;

  const mISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  el.filterBulan.value = mISO;

  const years = new Set();
  [...allPengeluaran, ...allTransaksis].forEach(x => {
    const d = new Date(x.createdAt);
    years.add(String(d.getFullYear()));
  });
  years.add(String(now.getFullYear()));
  const yearsList = [...years].sort((a, b) => Number(b) - Number(a));
  el.filterTahun.innerHTML = yearsList.map(y => `<option value="${ui.escapeHTML(y)}">${ui.escapeHTML(y)}</option>`).join('');
  el.filterTahun.value = String(now.getFullYear());

  function refreshRingkasan() {
    const dayKey = el.filterHari.value ? String(el.filterHari.value) : null;
    const mKey = el.filterBulan.value ? String(el.filterBulan.value) : null; // yyyy-mm
    const yKey = el.filterTahun.value ? String(el.filterTahun.value) : null;

    const { pendapatan, pengeluaran } = computePeriodeTotals({
      transaksis: storage.getTransaksis(),
      pengeluaran: storage.getPengeluaran(),
      filters: { dayKey }
    });

    el.hariPemasukan.textContent = ui.formatMoney(pendapatan, currency);
    el.hariPengeluaran.textContent = ui.formatMoney(pengeluaran, currency);

    const { pendapatanBulan, pengeluaranBulan, keuntunganBulan, pendapatanTahunan, pengeluaranTahunan, keuntunganTahunan } = keuntunganBulanTahunan({
      transaksis: storage.getTransaksis(),
      pengeluaran: storage.getPengeluaran(),
      monthKey: mKey,
      yearKey: yKey
    });

    el.bulanPemasukan.textContent = ui.formatMoney(pendapatanBulan, currency);
    el.bulanPengeluaran.textContent = ui.formatMoney(pengeluaranBulan, currency);
    el.bulanKeuntungan.textContent = ui.formatMoney(keuntunganBulan, currency);

    el.tahunPemasukan.textContent = ui.formatMoney(pendapatanTahunan, currency);
    el.tahunPengeluaran.textContent = ui.formatMoney(pengeluaranTahunan, currency);
    el.tahunKeuntungan.textContent = ui.formatMoney(keuntunganTahunan, currency);
  }

  el.filterHari?.addEventListener('change', refreshRingkasan);
  el.filterBulan?.addEventListener('change', refreshRingkasan);
  el.filterTahun?.addEventListener('change', refreshRingkasan);

  refreshRingkasan();

  function getAllPengeluaranNormalized() {
    const arr = storage.getPengeluaran();
    return arr.map(p => {
      const createdAt = p.createdAt ?? Date.now();
      return {
        ...p,
        nominal: toNumber(p.nominal, 0),
        jenis: p.jenis ?? null,
        catatan: p.catatan ?? null,
        createdAt,
        monthKey: p.monthKey || monthKey(createdAt),
        tanggalISO: p.tanggalISO || (p.tanggal ? String(p.tanggal) : yyyymmdd(createdAt))
      };
    });
  }

  function sortList(arr, sortKey) {
    const data = [...arr];
    if (sortKey === 'createdAt_desc') data.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    else if (sortKey === 'createdAt_asc') data.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    else if (sortKey === 'nominal_desc') data.sort((a, b) => toNumber(b.nominal, 0) - toNumber(a.nominal, 0));
    else if (sortKey === 'nominal_asc') data.sort((a, b) => toNumber(a.nominal, 0) - toNumber(b.nominal, 0));
    else if (sortKey === 'nama_asc') data.sort((a, b) => String(a.nama || '').localeCompare(String(b.nama || ''), 'id'));
    return data;
  }

  function paginate(arr, page, pageSize) {
    const total = arr.length;
    const pages = Math.max(1, Math.ceil(total / pageSize));
    const p = Math.min(Math.max(1, page), pages);
    const start = (p - 1) * pageSize;
    return { items: arr.slice(start, start + pageSize), total, pages, page: p };
  }

  function renderTable() {
    const q = normalizeSpaces(el.search?.value);
    const sortKey = el.sort?.value || 'createdAt_desc';
    const pageSize = Number(el.pageSize?.value || 10);

    let data = getAllPengeluaranNormalized();

    if (q) {
      data = data.filter(p => {
        const hay = [p.nama, p.jenis, p.catatan].map(safeStr).join(' ').toLowerCase();
        return hay.includes(q.toLowerCase());
      });
    }

    data = sortList(data, sortKey);

    const { items, total, pages, page } = paginate(data, state.page, pageSize);
    state.page = page;

    el.pageInfo.textContent = `${page}/${pages}`;

    el.tbody.innerHTML = '';

    if (!items.length) {
      el.empty.style.display = 'block';
      return;
    }

    el.empty.style.display = 'none';

    el.tbody.innerHTML = items.map(p => {
      const createdBy = p.createdByUsername || '-';
      const aksi = [];

      aksi.push(`<button class="btn" data-ripple type="button" data-action="detail" data-id="${p.id}">Detail</button>`);

      if (canManage) {
        aksi.push(`<button class="btn" data-ripple type="button" data-action="edit" data-id="${p.id}">Edit</button>`);
        aksi.push(`<button class="btn danger" data-ripple type="button" data-action="delete" data-id="${p.id}">Delete</button>`);
      }

      return `
        <tr>
          <td>${ui.escapeHTML(p.tanggalISO || yyyymmdd(p.createdAt))}</td>
          <td style="font-weight:800;">${ui.escapeHTML(p.nama || '-')}</td>
          <td>${ui.escapeHTML(p.jenis || '-')}</td>
          <td style="font-weight:900; color:var(--gold);">${ui.formatMoney(p.nominal || 0, currency)}</td>
          <td>${ui.escapeHTML(p.catatan || '-')}</td>
          <td>${ui.escapeHTML(createdBy)}</td>
          <td><div style="display:flex; gap:8px; flex-wrap:wrap;">${aksi.join('')}</div></td>
        </tr>
      `;
    }).join('');
  }

  el.search?.addEventListener('input', () => { state.page = 1; renderTable(); });
  el.sort?.addEventListener('change', () => { state.page = 1; renderTable(); });
  el.pageSize?.addEventListener('change', () => { state.page = 1; renderTable(); });
  el.prev?.addEventListener('click', () => { state.page = Math.max(1, state.page - 1); renderTable(); });
  el.next?.addEventListener('click', () => { state.page = state.page + 1; renderTable(); });

  function submitPengeluaran({ mode, pengeluaranId }) {
    const overlay = document.querySelector('.modal-overlay[data-modal="pengeluaran"]');
    const form = overlay?.querySelector('#pengeluaranForm');
    if (!form) return;

    const payload = {
      nama: form.querySelector('[name="nama"]').value,
      nominal: form.querySelector('[name="nominal"]').value,
      jenis: form.querySelector('[name="jenis"]').value,
      tanggal: form.querySelector('[name="tanggal"]').value,
      catatan: form.querySelector('[name="catatan"]').value
    };

    const v = validatePayload(payload);
    if (!v.ok) {
      ui.showToast({ type: 'error', title: 'Validasi gagal', desc: v.errors[0] });
      return;
    }

    if (!canManage) {
      ui.showToast({ type: 'error', title: 'Akses ditolak', desc: 'Admin hanya.' });
      return;
    }

    const now = Date.now();
    const user = auth.user();

    const base = {
      id: mode === 'add' ? crypto.randomUUID() : pengeluaranId,
      nama: v.value.nama,
      nominal: v.value.nominal,
      jenis: v.value.jenis,
      tanggalISO: v.value.tanggalISO,
      createdAt: v.value.tanggalMs, // pakai tanggal transaksi (lebih akurat untuk laporan)
      catatan: v.value.catatan,
      createdByKasirId: user?.id || null,
      createdByUsername: user?.username || null,
      monthKey: monthKey(v.value.tanggalMs),
      yearKey: yearKey(v.value.tanggalMs),
      updatedAt: now,
      createdAtISO: v.value.tanggalISO
    };

    // fix createdAt: storage expects createdAt field; we used tanggalMs.
    // Ensure it's numeric.
    base.createdAt = Number(v.value.tanggalMs);

    if (mode === 'add') storage.addPengeluaran(base);
    else storage.updatePengeluaran(pengeluaranId, base);

    overlay?.remove();
    ui.showToast({ type: 'success', title: mode === 'add' ? 'Pengeluaran ditambahkan' : 'Pengeluaran diperbarui' });

    renderTable();
    refreshRingkasan();
  }

  function openAddEditModal({ mode, pengeluaran }) {
    const initial = {
      nama: pengeluaran?.nama || '',
      nominal: pengeluaran?.nominal != null ? String(pengeluaran.nominal) : '0',
      jenis: pengeluaran?.jenis || '',
      tanggalISO: pengeluaran?.tanggalISO || (pengeluaran?.createdAt ? yyyymmdd(pengeluaran.createdAt) : yyyymmdd(Date.now())),
      catatan: pengeluaran?.catatan || ''
    };

    openModal({
      title: mode === 'add' ? 'Tambah Pengeluaran' : 'Edit Pengeluaran',
      bodyHTML: `
        <form id="pengeluaranForm" class="card" style="padding:14px;">
          <div class="grid-2">
            <div>
              <label class="label">Nama</label>
              <input class="input" name="nama" value="${ui.escapeHTML(initial.nama)}" placeholder="mis: Listrik, Sewa, Bahan" />
            </div>
            <div>
              <label class="label">Nominal</label>
              <input class="input" type="number" min="0" step="100" name="nominal" value="${ui.escapeHTML(initial.nominal)}" />
            </div>
          </div>

          <div style="height:12px"></div>

          <div class="grid-2">
            <div>
              <label class="label">Jenis (optional)</label>
              <input class="input" name="jenis" value="${ui.escapeHTML(initial.jenis)}" placeholder="mis: Operasional" />
            </div>
            <div>
              <label class="label">Tanggal</label>
              <input class="input" type="date" name="tanggal" value="${ui.escapeHTML(initial.tanggalISO)}" />
            </div>
          </div>

          <div style="height:12px"></div>

          <div>
            <label class="label">Catatan (optional)</label>
            <textarea class="input" name="catatan" rows="3" placeholder="catatan..." style="resize:none;">${ui.escapeHTML(initial.catatan)}</textarea>
          </div>

          <div style="height:14px"></div>

          <div style="display:flex; justify-content:flex-end; gap:10px;">
            <button class="btn" type="button" data-modal-close>Cancel</button>
            <button class="btn primary" type="button" id="pengeluaranSubmit">Simpan</button>
          </div>
        </form>
      `
    });

    document.querySelector('.modal-overlay[data-modal="pengeluaran"] #pengeluaranSubmit')?.addEventListener('click', () => {
      submitPengeluaran({ mode, pengeluaranId: pengeluaran?.id });
    });
  }

  function openDetailModal({ pengeluaran }) {
    const p = pengeluaran;
    openModal({
      title: 'Detail Pengeluaran',
      bodyHTML: `
        <div class="grid-2">
          <div>
            <div style="color:var(--muted); font-size:12px; font-weight:700;">Nama</div>
            <div style="font-weight:900; font-size:16px; margin-top:4px;">${ui.escapeHTML(p.nama || '-')}</div>
          </div>
          <div>
            <div style="color:var(--muted); font-size:12px; font-weight:700;">Nominal</div>
            <div style="font-weight:1000; font-size:16px; margin-top:4px; color:var(--gold);">${ui.formatMoney(toNumber(p.nominal, 0), currency)}</div>
          </div>
        </div>

        <div style="height:12px"></div>

        <div class="grid-2">
          <div>
            <div style="color:var(--muted); font-size:12px; font-weight:700;">Jenis</div>
            <div style="font-weight:900; font-size:14px; margin-top:4px;">${ui.escapeHTML(p.jenis || '-') }</div>
          </div>
          <div>
            <div style="color:var(--muted); font-size:12px; font-weight:700;">Tanggal</div>
            <div style="font-weight:900; font-size:14px; margin-top:4px;">${ui.escapeHTML(p.tanggalISO || (p.createdAt ? yyyymmdd(p.createdAt) : '-'))}</div>
          </div>
        </div>

        <div style="height:12px"></div>

        <div class="card" style="padding:12px; background:rgba(255,255,255,.03);">
          <div style="color:var(--muted); font-size:12px; font-weight:700;">Catatan</div>
          <div style="font-weight:800; font-size:13px; margin-top:6px;">${ui.escapeHTML(p.catatan || '-')}</div>
        </div>

        <div style="height:12px"></div>

        <div style="color:var(--muted); font-size:12px;">
          Ditambahkan oleh: <b>${ui.escapeHTML(p.createdByUsername || '-')}</b>
          <br/>
          CreatedAt: ${p.createdAt ? new Date(p.createdAt).toLocaleString('id-ID') : '-'}
        </div>
      `
    });
  }

  function deletePengeluaran(id) {
    openConfirmModal({
      title: 'Delete Pengeluaran',
      message: 'Pengeluaran akan dihapus permanen. Laporan & keuntungan akan ikut berubah.',
      actionText: 'Delete',
      onConfirm: () => {
        storage.deletePengeluaran(id);
        ui.showToast({ type: 'success', title: 'Pengeluaran dihapus' });
        renderTable();
        refreshRingkasan();
      }
    });
  }

  el.btnTambah?.addEventListener('click', () => {
    openAddEditModal({ mode: 'add', pengeluaran: null });
  });

  el.tbody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;

    const action = btn.getAttribute('data-action');
    const id = btn.getAttribute('data-id');
    const list = getAllPengeluaranNormalized();
    const p = list.find(x => x.id === id);
    if (!p) return;

    if (action === 'detail') return openDetailModal({ pengeluaran: p });
    if (action === 'edit') return openAddEditModal({ mode: 'edit', pengeluaran: p });
    if (action === 'delete') return deletePengeluaran(id);
  });

  renderTable();
}

