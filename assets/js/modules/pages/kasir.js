import { renderShell } from './layout.js';
import { storage } from '../../storage.js';
import { ui } from '../../utils.js';
import { auth } from '../auth.js';

function safeStr(v) {
  return String(v ?? '');
}


function toNumber(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeSpaces(s) {
  return safeStr(s).replace(/\s+/g, ' ').trim();
}

function sum(arr, fn) {
  return arr.reduce((acc, x) => acc + (fn ? fn(x) : x), 0);
}

function todayMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getSettingsSafe() {
  const s = storage.getSettings?.() || {};
  return s || {};
}

function invoiceNumber() {
  const t = Date.now();
  const r = Math.random().toString(16).slice(2, 6).toUpperCase();
  return `INV-${t.toString().slice(-8)}-${r}`;
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function renderKasirPOS(container) {
  const settings = getSettingsSafe();
  const role = auth.role();

  renderShell({
    container,
    active: '/kasir',
    contentEl: `
      <section class="fade-in">
        <div class="card" style="padding:14px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
            <div>
              <div style="font-weight:900; font-size:18px;">Kasir POS</div>
              <div style="color:var(--muted); font-size:13px; margin-top:6px;">Tambah produk ke keranjang, atur diskon/pajak/service, lalu simpan transaksi.</div>
            </div>
            <div style="display:flex; gap:10px; align-items:center;">
              <button class="btn" data-ripple type="button" id="btnResetKeranjang">Reset</button>
              <button class="btn primary" data-ripple type="button" id="btnBayar" disabled>Simpan Transaksi</button>
            </div>
          </div>

          <div style="height:14px"></div>

          <div class="pos-grid" style="display:grid; grid-template-columns: 1.2fr .8fr; gap:14px; align-items:start;">
            <!-- LEFT: PRODUK -->
            <div>
              <div class="card" style="padding:12px;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                  <div>
                    <div style="font-weight:900;">Produk</div>
                    <div style="color:var(--muted); font-size:12px; margin-top:4px;">Cari nama/SKU/barcode dan klik Add.</div>
                  </div>
                  <div style="color:var(--muted); font-size:12px;">Kasir: <b>${ui.escapeHTML(role || '-')}</b></div>
                </div>

                <div style="height:12px"></div>

                <div class="grid-4">
                  <div style="grid-column: span 2;">
                    <label class="label">Search</label>
                    <input class="input" id="prodSearch" placeholder="nama / SKU / barcode" />
                  </div>
                  <div>
                    <label class="label">Filter Stok</label>
                    <select class="input" id="prodFilterStok">
                      <option value="ALL">Semua</option>
                      <option value="AVAILABLE">Tersedia</option>
                      <option value="LOW">Low</option>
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
                </div>

                <div style="height:12px"></div>

                <div class="table-wrap" style="max-height: 520px; overflow:auto;">
                  <table class="table">
                    <thead>
                      <tr>
                        <th>Produk</th>
                        <th>Harga</th>
                        <th>Stok</th>
                        <th style="min-width:120px;">Aksi</th>
                      </tr>
                    </thead>
                    <tbody id="prodTbody"></tbody>
                  </table>
                </div>

                <div id="prodEmpty" style="display:none; margin-top:12px; color:var(--muted); font-size:13px;">Tidak ada produk sesuai filter.</div>
              </div>
            </div>

            <!-- RIGHT: KERANJANG -->
            <div>
              <div class="card" style="padding:12px; position:sticky; top:90px;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                  <div>
                    <div style="font-weight:900;">Keranjang</div>
                    <div style="color:var(--muted); font-size:12px; margin-top:4px;">Item akan mengurangi stok saat simpan.</div>
                  </div>
                  <div style="text-align:right;">
                    <div style="color:var(--muted); font-size:12px;">Subtotal</div>
                    <div style="font-weight:900; color:var(--gold);" id="keranjangSubtotal">${ui.formatMoney(0, settings.mataUang)}</div>
                  </div>
                </div>

                <div style="height:12px"></div>

                <div>
                  <div style="display:flex; justify-content:flex-end; gap:10px; align-items:center; margin-bottom:10px;">
                    <button class="btn" data-ripple type="button" id="btnTambahMember" style="opacity:.95;">Tambah Member</button>
                  </div>

                  <div class="grid-2">
                    <div>
                      <label class="label">Customer / Member</label>
                      <select class="input" id="selMember">
                        <option value="">Umum</option>
                      </select>
                    </div>
                    <div>
                      <label class="label">Voucher dummy</label>
                      <select class="input" id="selVoucher">
                        <option value="NONE">NONE</option>
                        <option value="VOUCHER10">VOUCHER10 (Rp 10.000)</option>
                        <option value="VOUCHER5P">VOUCHER5P (5%)</option>
                      </select>
                    </div>
                  </div>

                  <div style="height:12px"></div>

                  <div class="grid-2">
                    <div>
                      <label class="label">Diskon (Rp)</label>
                      <input class="input" id="inpDiskon" type="number" min="0" step="100" value="0" />
                    </div>
                    <div>
                      <label class="label">Service charge (%)</label>
                      <input class="input" id="inpService" type="number" min="0" step="0.5" value="${toNumber(settings.serviceChargePersen, 0)}" />
                    </div>
                  </div>

                  <div style="height:12px"></div>

                  <div class="grid-2">
                    <div>
                      <label class="label">Pajak (%)</label>
                      <input class="input" id="inpPajak" type="number" min="0" step="0.5" value="${toNumber(settings.pajakPersen, 0)}" />
                    </div>
                    <div>
                      <label class="label">Uang Dibayar</label>
                      <input class="input" id="inpBayar" type="number" min="0" step="100" value="0" />
                    </div>
                  </div>

                  <div style="height:12px"></div>

                  <div class="card" style="padding:12px; background:rgba(255,255,255,.03);">
                    <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                      <div style="color:var(--muted); font-size:13px;">Diskon (termasuk member/voucher)</div>
                      <div style="font-weight:900; color:var(--gold);" id="keranjangDiskon">${ui.formatMoney(0, settings.mataUang)}</div>
                    </div>
                    <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                      <div style="color:var(--muted); font-size:13px;">Pajak</div>
                      <div style="font-weight:900; color:var(--gold);" id="keranjangPajak">${ui.formatMoney(0, settings.mataUang)}</div>
                    </div>
                    <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                      <div style="color:var(--muted); font-size:13px;">Service charge</div>
                      <div style="font-weight:900; color:var(--gold);" id="keranjangService">${ui.formatMoney(0, settings.mataUang)}</div>
                    </div>
                    <div style="height:1px; background:rgba(255,255,255,.08); margin:10px 0;"></div>
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                      <div style="color:var(--muted); font-size:13px; font-weight:700;">Total Bayar</div>
                      <div style="font-weight:1000; font-size:18px; letter-spacing:.2px; color:var(--gold);" id="keranjangTotal">${ui.formatMoney(0, settings.mataUang)}</div>
                    </div>

                    <div style="height:14px"></div>

                    <div class="grid-2" style="align-items:end;">
                      <button class="btn" data-ripple type="button" id="btnTambahAll" style="opacity:.9;">Tambah Semua</button>
                      <button class="btn primary" data-ripple type="button" id="btnSimpan" disabled>Simpan Transaksi</button>
                    </div>

                    <div style="height:12px"></div>

                    <div>
                      <div style="color:var(--muted); font-size:12px; margin-bottom:6px;">Daftar item</div>
                      <div class="table-wrap" style="max-height: 260px; overflow:auto;">
                        <table class="table">
                          <thead>
                            <tr>
                              <th>Nama</th>
                              <th>Qty</th>
                              <th>Subtotal</th>
                              <th style="min-width:84px;">Aksi</th>
                            </tr>
                          </thead>
                          <tbody id="keranjangTbody"></tbody>
                        </table>
                      </div>
                      <div id="keranjangEmpty" style="display:none; margin-top:10px; color:var(--muted); font-size:13px;">Keranjang kosong.</div>
                    </div>

                    <div style="height:12px"></div>

                    <div style="color:var(--muted); font-size:11px; line-height:1.4;">
                      <div>Catatan: Diskon = input diskon (Rp) + member discount dummy + voucher dummy.</div>
                      <div style="margin-top:4px;">Saat simpan, stok produk akan dikurangi sesuai qty.</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    `
  });

  const root = document.getElementById('app') || container;

  // els
  const el = {
    prodSearch: root.querySelector('#prodSearch'),
    prodFilterStok: root.querySelector('#prodFilterStok'),
    prodSortKey: root.querySelector('#prodSortKey'),
    prodTbody: root.querySelector('#prodTbody'),
    prodEmpty: root.querySelector('#prodEmpty'),

    selMember: root.querySelector('#selMember'),
    selVoucher: root.querySelector('#selVoucher'),

    inpDiskon: root.querySelector('#inpDiskon'),
    inpService: root.querySelector('#inpService'),
    inpPajak: root.querySelector('#inpPajak'),
    inpBayar: root.querySelector('#inpBayar'),

    keranjangSubtotal: root.querySelector('#keranjangSubtotal'),
    keranjangDiskon: root.querySelector('#keranjangDiskon'),
    keranjangPajak: root.querySelector('#keranjangPajak'),
    keranjangService: root.querySelector('#keranjangService'),
    keranjangTotal: root.querySelector('#keranjangTotal'),

    keranjangTbody: root.querySelector('#keranjangTbody'),
    keranjangEmpty: root.querySelector('#keranjangEmpty'),

    btnResetKeranjang: root.querySelector('#btnResetKeranjang'),
    btnBayar: root.querySelector('#btnBayar'),
    btnSimpan: root.querySelector('#btnSimpan'),
    btnTambahAll: root.querySelector('#btnTambahAll'),
    btnTambahMember: root.querySelector('#btnTambahMember')
  };


  const allProduk = storage.getProduks();
  const allMembers = storage.getMembers({ includeDeleted: false });
  // normalize member select
  el.selMember.innerHTML = `
    <option value="">Umum</option>
    ${allMembers.map(m => `
      <option value="${m.id}">${ui.escapeHTML(m.namaLengkap || m.nama || '-')}&nbsp;•&nbsp;${ui.escapeHTML(m.membershipType || m.type || '-')}</option>
    `).join('')}
  `;

  let cart = []; // {produkId, nama, hargaJual, qty}

  function getProdukById(id) {
    return allProduk.find(p => p.id === id) || null;
  }

  function getCartSubtotal() {
    return cart.reduce((acc, it) => acc + toNumber(it.hargaJual, 0) * toNumber(it.qty, 0), 0);
  }

function membershipDiscount(member) {
    if (!member) return 0;
    const hargaMember = toNumber(member.hargaMember, 0) || 0;
    if (hargaMember <= 0) return 0;
    // dummy: 10% dari hargaMember
    return Math.round(hargaMember * 0.1);
  }

  function seedHargaMembershipIfMissing() {
    const s = storage.getSettings?.() || {};
    const rule = s.hargaMembership;
    const isValid = rule && typeof rule === 'object' && Object.keys(rule).length > 0;
    if (isValid) return;

    // fallback deterministic defaults (sesuai pricelist lama)
    const defaults = {
      ALPHA_1BULAN: 130000,
      ALPHA_3BULAN: 349000,
      ALPHA_6BULAN: 650000,
      ALPHA_12BULAN: 1200000,
      PELAJAR_1BULAN: 90000
    };

    storage.setSettings({
      ...s,
      hargaMembership: defaults
    });
  }

  function getMembershipTypesFromSettings() {
    seedHargaMembershipIfMissing();
    const s = storage.getSettings?.() || {};
    const rule = s.hargaMembership || {};
    if (!rule || typeof rule !== 'object') return [];
    return Object.keys(rule);
  }

  function membershipPriceFor(type) {
    seedHargaMembershipIfMissing();
    const s = storage.getSettings?.() || {};
    const rule = s.hargaMembership || null;
    if (rule && typeof rule === 'object') {
      const v = rule[type];
      if (typeof v === 'number') return v;
      if (typeof v === 'string' && v.trim() !== '') {
        const n = Number(v);
        if (Number.isFinite(n)) return n;
      }
    }
    return 0;
  }




  function voucherDiscount(subtotal, voucherKey) {
    if (!voucherKey || voucherKey === 'NONE') return 0;

    if (!subtotal) return 0;
    const map = {
      VOUCHER10: { type: 'flat', value: 10000 },
      VOUCHER5P: { type: 'pct', value: 5 }
    };
    const v = map[voucherKey];
    if (!v) return 0;
    if (v.type === 'flat') return v.value;
    return Math.round((subtotal * v.value) / 100);
  }

  function computeTotals() {
    const currency = settings.mataUang || 'IDR';

    const subtotal = getCartSubtotal();

    const member = allMembers.find(m => m.id === el.selMember.value) || null;
    const discInput = Math.max(0, toNumber(el.inpDiskon.value, 0));
    const discMember = membershipDiscount(member);
    const discVoucher = voucherDiscount(subtotal - discInput, el.selVoucher.value);

    const diskonTotal = Math.max(0, discInput + discMember + discVoucher);
    const afterDiskon = Math.max(0, subtotal - diskonTotal);

    const pajak = Math.round((afterDiskon * toNumber(el.inpPajak.value, 0)) / 100);
    const service = Math.round((afterDiskon * toNumber(el.inpService.value, 0)) / 100);

    const total = afterDiskon + pajak + service;

    return { currency, subtotal, discInput, discMember, discVoucher, diskonTotal, pajak, service, total };
  }

  function renderProduk() {
    const q = normalizeSpaces(el.prodSearch?.value);
    const filterStok = el.prodFilterStok?.value || 'ALL';
    const sortKey = el.prodSortKey?.value || 'updatedAt';

    let list = [...allProduk].map(p => ({
      ...p,
      stok: toNumber(p.stok, 0),
      hargaJual: toNumber(p.hargaJual, 0),
      updatedAt: p.updatedAt ?? p.createdAt ?? 0
    }));

    // only stok > 0 by default
    list = list.filter(p => p.stok > 0);

    if (filterStok === 'LOW') {
      list = list.filter(p => {
        const m = toNumber(p.stokMin, 0);
        return m > 0 && p.stok <= m;
      });
    }

    if (filterStok === 'AVAILABLE') {
      list = list.filter(p => p.stok > toNumber(p.stokMin, 0));
    }

    if (q) {
      const needle = q.toLowerCase();
      list = list.filter(p => {
        const hay = [p.nama, p.sku, p.barcode].map(safeStr).join(' ').toLowerCase();
        return hay.includes(needle);
      });
    }

    list.sort((a, b) => {
      if (sortKey === 'updatedAt') return (b.updatedAt || 0) - (a.updatedAt || 0);
      return toNumber(b[sortKey], 0) - toNumber(a[sortKey], 0);
    });

    if (!list.length) {
      el.prodEmpty.style.display = 'block';
      el.prodTbody.innerHTML = '';
      return;
    }

    el.prodEmpty.style.display = 'none';

    el.prodTbody.innerHTML = list.map(p => {
      const stokWarn = toNumber(p.stokMin, 0) > 0 && p.stok <= toNumber(p.stokMin, 0);
      return `
        <tr>
          <td style="font-weight:800;">
            ${p.gambarB64 ? `<img src="${p.gambarB64}" alt="${ui.escapeHTML(p.nama)}" style="width:28px; height:28px; object-fit:cover; border-radius:10px; border:1px solid rgba(255,255,255,.12); margin-right:8px; vertical-align:middle;">` : ''}
            ${ui.escapeHTML(p.nama)}
            <div style="color:var(--muted); font-size:12px; font-weight:600; margin-top:2px;">${ui.escapeHTML(p.sku || '-')}${p.barcode ? ` • ${ui.escapeHTML(p.barcode)}` : ''}</div>
          </td>
          <td>${ui.formatMoney(p.hargaJual, settings.mataUang)}</td>
          <td>${stokWarn ? `<span style="color:rgba(255,77,109,.95); font-weight:900;">${p.stok} (LOW)</span>` : `<span style="font-weight:900;">${p.stok}</span>`}</td>
          <td>
            <div style="display:flex; gap:8px; align-items:center;">
              <button class="btn" data-ripple type="button" data-action="add" data-id="${p.id}">+1</button>
              <button class="btn gold" data-ripple type="button" data-action="addOne" data-id="${p.id}">Add</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderCart() {
    const totals = computeTotals();

    el.keranjangSubtotal.textContent = ui.formatMoney(totals.subtotal, totals.currency);
    el.keranjangDiskon.textContent = ui.formatMoney(totals.diskonTotal, totals.currency);
    el.keranjangPajak.textContent = ui.formatMoney(totals.pajak, totals.currency);
    el.keranjangService.textContent = ui.formatMoney(totals.service, totals.currency);
    el.keranjangTotal.textContent = ui.formatMoney(totals.total, totals.currency);

    el.btnSimpan.disabled = cart.length === 0 || totals.total <= 0;

    if (!cart.length) {
      el.keranjangEmpty.style.display = 'block';
      el.keranjangTbody.innerHTML = '';
      return;
    }

    el.keranjangEmpty.style.display = 'none';

    const produkMap = new Map(storage.getProduks().map(p => [p.id, p]));

    el.keranjangTbody.innerHTML = cart.map(it => {
      const p = produkMap.get(it.produkId);
      const stokNow = p ? toNumber(p.stok, 0) : 0;
      return `
        <tr>
          <td>
            <div style="font-weight:800;">${ui.escapeHTML(it.nama)}</div>
            <div style="color:var(--muted); font-size:12px; margin-top:2px;">Stok now: ${stokNow}</div>
          </td>
          <td>
            <div style="display:flex; gap:8px; align-items:center;">
              <button class="btn" data-ripple type="button" data-action="dec" data-id="${it.produkId}">−</button>
              <div style="min-width:26px; text-align:center; font-weight:900;">${it.qty}</div>
              <button class="btn" data-ripple type="button" data-action="inc" data-id="${it.produkId}">+</button>
            </div>
          </td>
          <td style="font-weight:900; color:var(--gold);">${ui.formatMoney(toNumber(it.hargaJual, 0) * toNumber(it.qty, 0), settings.mataUang)}</td>
          <td><button class="btn danger" data-ripple type="button" data-action="remove" data-id="${it.produkId}">Hapus</button></td>
        </tr>
      `;
    }).join('');
  }

  function addToCart(produk) {
    if (!produk) return;
    const stokNow = toNumber(produk.stok, 0);
    if (stokNow <= 0) {
      ui.showToast({ type: 'error', title: 'Stok habis', desc: 'Produk ini tidak tersedia.' });
      return;
    }

    const existing = cart.find(x => x.produkId === produk.id);
    if (!existing) cart.push({ produkId: produk.id, nama: produk.nama, hargaJual: toNumber(produk.hargaJual, 0), qty: 1 });
    else existing.qty += 1;

    renderCart();
  }

  function setQty(produkId, delta) {
    const it = cart.find(x => x.produkId === produkId);
    if (!it) return;
    it.qty += delta;
    if (it.qty <= 0) cart = cart.filter(x => x.produkId !== produkId);
    renderCart();
  }

  function removeFromCart(produkId) {
    cart = cart.filter(x => x.produkId !== produkId);
    renderCart();
  }

  function persistDraft() {
    try {
      const payload = {
        cart,
        selMember: el.selMember?.value || '',
        selVoucher: el.selVoucher?.value || 'NONE',
        inpDiskon: el.inpDiskon?.value || '0',
        inpService: el.inpService?.value || '0',
        inpPajak: el.inpPajak?.value || '0',
        inpBayar: el.inpBayar?.value || '0',
        savedAt: Date.now()
      };
      localStorage.setItem('alpha_pos_kasir_draft_v1', JSON.stringify(payload));
    } catch {}
  }

  function restoreDraft() {

    try {
      const raw = localStorage.getItem('alpha_pos_kasir_draft_v1');
      if (!raw) return;
      const d = JSON.parse(raw);
      if (!d || !Array.isArray(d.cart)) return;

      cart = d.cart;
      if (el.selMember) el.selMember.value = d.selMember ?? '';
      if (el.selVoucher) el.selVoucher.value = d.selVoucher ?? 'NONE';
      if (el.inpDiskon) el.inpDiskon.value = d.inpDiskon ?? '0';
      if (el.inpService) el.inpService.value = d.inpService ?? String(toNumber(settings.serviceChargePersen, 0));
      if (el.inpPajak) el.inpPajak.value = d.inpPajak ?? String(toNumber(settings.pajakPersen, 0));
      if (el.inpBayar) el.inpBayar.value = d.inpBayar ?? '0';

      ui.showToast({ type: 'info', title: 'Draft dipulihkan', desc: 'Keranjang & input POS di-load dari draft tersimpan.' });
      renderCart();
    } catch {}
  }

  function clearDraft() {
    try {
      localStorage.removeItem('alpha_pos_kasir_draft_v1');
    } catch {}
  }

  function resetAll() {
    cart = [];
    el.inpDiskon.value = '0';
    el.inpService.value = String(toNumber(settings.serviceChargePersen, 0));
    el.inpPajak.value = String(toNumber(settings.pajakPersen, 0));
    el.inpBayar.value = '0';
    el.selVoucher.value = 'NONE';
    el.selMember.value = '';
    clearDraft();
    renderCart();
  }

  function updateStockAndSaveTransaction() {
    const totals = computeTotals();
    if (!cart.length) return;

    const uangDibayar = Math.max(0, toNumber(el.inpBayar.value, 0));
    if (uangDibayar < totals.total) {
      ui.showToast({ type: 'error', title: 'Uang kurang', desc: `Total: ${ui.formatMoney(totals.total, totals.currency)}` });
      return;
    }

    // validate stock
    const produkMap = new Map(storage.getProduks().map(p => [p.id, p]));
    for (const it of cart) {
      const p = produkMap.get(it.produkId);
      if (!p) {
        ui.showToast({ type: 'error', title: 'Gagal', desc: 'Produk tidak ditemukan.' });
        return;
      }
      const stokNow = toNumber(p.stok, 0);
      if (toNumber(it.qty, 0) > stokNow) {
        ui.showToast({ type: 'error', title: 'Gagal transaksi', desc: `Stok tidak cukup untuk ${p.nama}.` });
        return;
      }
    }

    // apply stock reduction
    for (const it of cart) {
      const p = produkMap.get(it.produkId);
      storage.updateProduk(p.id, { stok: toNumber(p.stok, 0) - toNumber(it.qty, 0), updatedAt: Date.now() });
    }

    const now = Date.now();
    const nowDate = new Date(now);
    const monthKey = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}`;

    const member = allMembers.find(m => m.id === el.selMember.value) || null;
    const memberName = member ? (member.namaLengkap || member.nama || null) : null;

    const trx = {
      id: crypto.randomUUID(),
      invoiceNo: invoiceNumber(),
      createdAt: now,
      monthKey,
      kasirUserId: auth.user()?.id || null,
      kasirUsername: auth.user()?.username || null,

      memberId: member?.id || null,
      memberName,
      memberMembershipType: member?.membershipType || member?.type || null,

      items: clone(cart).map(it => ({
        produkId: it.produkId,
        nama: it.nama,
        hargaJual: it.hargaJual,
        qty: it.qty,
        subtotal: toNumber(it.hargaJual, 0) * toNumber(it.qty, 0)
      })),

      subtotal: totals.subtotal,
      diskonInput: toNumber(el.inpDiskon.value, 0),
      diskonMember: totals.discMember,
      diskonVoucher: totals.discVoucher,
      diskonTotal: totals.diskonTotal,
      voucherKey: el.selVoucher.value === 'NONE' ? '' : el.selVoucher.value,

      pajakPersen: toNumber(el.inpPajak.value, 0),
      pajak: totals.pajak,
      serviceChargePersen: toNumber(el.inpService.value, 0),
      serviceCharge: totals.service,

      total: totals.total,
      uangDibayar,
      kembalian: uangDibayar - totals.total,
      currency: totals.currency,
      status: 'PAID'
    };

    storage.addTransaksi(trx);

    ui.showToast({ type: 'success', title: 'Transaksi tersimpan', desc: `Invoice: ${trx.invoiceNo}` });
    // transaksi selesai => hapus draft
    try{ localStorage.removeItem('alpha_pos_kasir_draft_v1'); }catch{}
    cart = [];
    el.inpDiskon.value = '0';
    el.inpService.value = String(toNumber(settings.serviceChargePersen, 0));
    el.inpPajak.value = String(toNumber(settings.pajakPersen, 0));
    el.inpBayar.value = '0';
    el.selVoucher.value = 'NONE';
    el.selMember.value = '';
    renderCart();
    renderProduk();
  }

  // bind
  el.prodTbody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    const id = btn.getAttribute('data-id');
    const p = storage.getProduks().find(x => x.id === id);
    if (!p) return;

    if (action === 'add' || action === 'addOne') addToCart(p);
  });

  el.keranjangTbody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    const id = btn.getAttribute('data-id');

    if (action === 'inc') setQty(id, 1);
    if (action === 'dec') setQty(id, -1);
    if (action === 'remove') removeFromCart(id);
  });

  el.prodSearch?.addEventListener('input', () => renderProduk());
  el.prodFilterStok?.addEventListener('change', () => renderProduk());
  el.prodSortKey?.addEventListener('change', () => renderProduk());

  el.selMember?.addEventListener('change', renderCart);
  el.selVoucher?.addEventListener('change', renderCart);

  el.inpDiskon?.addEventListener('input', renderCart);
  el.inpPajak?.addEventListener('input', renderCart);
  el.inpService?.addEventListener('input', renderCart);
  el.inpBayar?.addEventListener('input', renderCart);

  el.btnResetKeranjang?.addEventListener('click', resetAll);
  el.btnSimpan?.addEventListener('click', updateStockAndSaveTransaction);

  el.btnTambahAll?.addEventListener('click', () => {
    // Dummy convenience: add first 3 available
    const list = storage.getProduks().filter(p => toNumber(p.stok, 0) > 0).slice(0, 3);
    list.forEach(p => addToCart(p));
  });

  // Autosave draft (throttled)
  let draftTimer = null;
  function schedulePersist() {
    if (draftTimer) clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      persistDraft();
      draftTimer = null;
    }, 400);
  }

  // restore on load
  restoreDraft();

  // bind autosave events
  [el.selMember, el.selVoucher, el.inpDiskon, el.inpService, el.inpPajak, el.inpBayar].forEach(x => {
    x?.addEventListener('input', schedulePersist);
    x?.addEventListener('change', schedulePersist);
  });
  el.prodTbody?.addEventListener('click', schedulePersist);
  el.keranjangTbody?.addEventListener('click', schedulePersist);
  el.btnResetKeranjang?.addEventListener('click', () => {
    clearDraft();
  });

  function membershipModalOpen() {
    const settingsNow = storage.getSettings?.() || {};

    // Ambil rules membership dari setting (atau seed default bila belum ada)
    const hargaMembership = settingsNow.hargaMembership && typeof settingsNow.hargaMembership === 'object'
      ? settingsNow.hargaMembership
      : (storage.getSettings?.()?.hargaMembership || {});

    const types = Object.keys(hargaMembership || {}).filter(k => k);
    if (!types.length) {
      ui.showToast({
        type: 'error',
        title: 'Membership belum di-set',
        desc: 'Silakan atur Harga Membership di Setting dulu.'
      });
      return;
    }

    // remove existing modal
    document.querySelector('.modal-overlay[data-modal="kasir_member_add"]').remove();


    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.setAttribute('data-modal', 'kasir_member_add');
    overlay.innerHTML = `
      <div class="modal glass" role="dialog" aria-modal="true" aria-label="Tambah Member" style="max-width:720px; width: min(720px, calc(100% - 24px));">
        <div class="modal-header" style="display:flex; justify-content:space-between; align-items:center; gap:12px;">
          <div>
            <div style="font-weight:900; font-size:16px;">Tambah Member</div>
          </div>
          <button class="btn" data-modal-close type="button">✕</button>
        </div>
        <div class="modal-body" style="margin-top:12px;">
          <form id="kasirMemberForm" class="card" style="padding:14px;">
            <div class="grid-2">
              <div>
                <label class="label">Nama Lengkap</label>
                <input class="input" name="nama" placeholder="Nama Lengkap" />
              </div>
              <div>
                <label class="label">Membership</label>
                <select class="input" name="membershipType" id="kasirMemberType">
                  ${types.map(t => `<option value="${ui.escapeHTML(t)}">${ui.escapeHTML(t)}</option>`).join('')}
                </select>
              </div>
            </div>

            <div style="height:12px"></div>

            <div class="grid-2">
              <div>
                <label class="label">No HP</label>
                <input class="input" name="noHP" placeholder="08xxxxxxxxxx" />
              </div>
              <div>
                <label class="label">Email (opsional)</label>
                <input class="input" name="email" type="email" placeholder="email@example.com" />
              </div>
            </div>

            <div style="height:12px"></div>

            <div class="card" style="padding:12px; background:rgba(255,255,255,.03);">
              <div style="color:var(--muted); font-size:12px; font-weight:700;">Harga Member (otomatis)</div>
              <div style="font-weight:900; font-size:18px; margin-top:4px; color:var(--gold);" id="kasirMemberAutoPrice">0</div>
              <div style="color:var(--muted); font-size:12px; margin-top:6px;">Diambil dari Setting: settings.hargaMembership.</div>
            </div>

            <div style="height:12px"></div>

            <div style="display:flex; justify-content:flex-end; gap:10px;">
              <button class="btn" type="button" data-modal-close>Cancel</button>
              <button class="btn primary" type="button" id="kasirMemberSubmit">Simpan</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    const autoPriceEl = overlay.querySelector('#kasirMemberAutoPrice');
    const selectType = overlay.querySelector('#kasirMemberType');

    function syncAutoPrice() {
      const t = String(selectType.value || '').toUpperCase();
      const v = hargaMembership?.[t];
      const n = Number(v);
      autoPriceEl.textContent = ui.formatMoney(Number.isFinite(n) ? n : 0, storage.getSettings().mataUang);
    }
    syncAutoPrice();
    selectType?.addEventListener('change', syncAutoPrice);

    overlay.querySelector('#kasirMemberSubmit')?.addEventListener('click', () => {
      const form = overlay.querySelector('#kasirMemberForm');
      if (!form) return;
      const nama = normalizeSpaces(form.querySelector('input[name="nama"]').value);
      const noHP = normalizeSpaces(form.querySelector('input[name="noHP"]').value);
      const email = normalizeSpaces(form.querySelector('input[name="email"]').value);
      const membershipType = String(selectType.value || '').toUpperCase();

      if (!nama || nama.length < 3) {
        ui.showToast({ type: 'error', title: 'Validasi gagal', desc: 'Nama minimal 3 karakter.' });
        return;
      }
      if (noHP && !/^\+?[0-9]{8,15}$/.test(noHP)) {
        ui.showToast({ type: 'error', title: 'Validasi gagal', desc: 'No HP tidak valid.' });
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        ui.showToast({ type: 'error', title: 'Validasi gagal', desc: 'Email tidak valid.' });
        return;
      }
      if (!types.includes(membershipType)) {
        ui.showToast({ type: 'error', title: 'Validasi gagal', desc: 'Membership type tidak valid.' });
        return;
      }

      const hargaMember = Number(hargaMembership[membershipType]);
      const patch = {
        id: crypto.randomUUID(),
        namaLengkap: nama,
        noHP,
        email,
        membershipType,
        hargaMember: Number.isFinite(hargaMember) ? hargaMember : 0,
        updatedAt: Date.now(),
        createdAt: Date.now()
      };

      if (patch.hargaMember <= 0) {
        ui.showToast({ type: 'error', title: 'Harga membership 0', desc: 'Pastikan harga untuk type ini di-set di Setting.' });
        return;
      }

      storage.addMember(patch);

      // refresh member select
      const allMembersNext = storage.getMembers({ includeDeleted: false });
      el.selMember.innerHTML = `
        <option value="">Umum</option>
        ${allMembersNext.map(m => `
          <option value="${m.id}">${ui.escapeHTML(m.namaLengkap || m.nama || '-')}&nbsp;•&nbsp;${ui.escapeHTML(m.membershipType || m.type || '-')}</option>
        `).join('')}
      `;

      // Setelah member dibuat, otomatis pilih member itu dan tambahkan transaksi pembayaran member
      el.selMember.value = patch.id;
      renderCart();

      const settingsNow2 = storage.getSettings?.() || {};
      const mataUang = settingsNow2.mataUang || 'IDR';
      const membershipPrice = toNumber(patch.hargaMember, 0);

      // Masuk ke kedalaman pemasukan: simpan sebagai transaksi PAID (tanpa item produk)
      // Ini mengikuti model laporan yang menghitung pendapatan dari storage.transaksis total.
      if (membershipPrice > 0) {
        const now2 = Date.now();
        const nowDate2 = new Date(now2);
        const monthKey2 = `${nowDate2.getFullYear()}-${String(nowDate2.getMonth() + 1).padStart(2, '0')}`;

        storage.addTransaksi({
          id: crypto.randomUUID(),
          invoiceNo: invoiceNumber(),
          createdAt: now2,
          monthKey: monthKey2,
          kasirUserId: auth.user()?.id || null,
          kasirUsername: auth.user()?.username || null,

          memberId: patch.id,
          memberName: patch.namaLengkap || patch.nama || null,
          memberMembershipType: patch.membershipType || patch.type || null,

          items: [],

          subtotal: membershipPrice,
          diskonInput: 0,
          diskonMember: 0,
          diskonVoucher: 0,
          diskonTotal: 0,

          voucherKey: '',

          pajakPersen: 0,
          pajak: 0,
          serviceChargePersen: 0,
          serviceCharge: 0,

          total: membershipPrice,
          uangDibayar: membershipPrice,
          kembalian: 0,
          currency: mataUang,
          status: 'PAID'
        });
      }

      overlay.remove();
      ui.showToast({ type: 'success', title: 'Member ditambahkan' });

    });
  }

  // Tambah member di Kasir POS hanya untuk role yang diizinkan (menghindari modal useless)
  // Saat ini, KASIR memang diizinkan, ADMIN tetap diizinkan.
  const roleGuard = auth.role();
  const canTambahMemberFromKasir = roleGuard === 'ADMIN' || roleGuard === 'KASIR';
  if (canTambahMemberFromKasir) {
    el.btnTambahMember?.addEventListener('click', membershipModalOpen);
  } else {
    if (el.btnTambahMember) el.btnTambahMember.style.display = 'none';
  }

  renderProduk();

  renderCart();
}


