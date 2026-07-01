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

function membershipTypeLabel(type) {
  return type;
}


function sortBy(arr, key, dir = 'asc') {
  const m = dir === 'desc' ? -1 : 1;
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

function openModal({ title, bodyHTML, footerHTML = '' }) {
  const existing = document.querySelector('.modal-overlay[data-modal="member"]');
  existing?.remove();

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.setAttribute('data-modal', 'member');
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

function computeMemberPricing(member) {
  const type = member?.membershipType || member?.type || 'BULanan';
  const normalizedType = String(type).toUpperCase();
  const harga = membershipPriceFor(normalizedType);
  return { membershipType: normalizedType, hargaMember: harga };
}

function validateMemberPayload(payload) {
  const errors = [];
  const nama = normalizeSpaces(payload.nama);
  const noHP = normalizeSpaces(payload.noHP);
  const email = normalizeSpaces(payload.email);
  const membershipType = String(payload.membershipType || '').toUpperCase();

  if (!nama || nama.length < 3) errors.push('Nama minimal 3 karakter.');

  if (noHP && !/^\+?[0-9]{8,15}$/.test(noHP)) errors.push('No HP tidak valid. (contoh: 08xxxxxxxxxx)');

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Email tidak valid.');

  const allowed = getMembershipTypesFromSettings();
  if (!allowed.includes(membershipType)) errors.push('Membership type tidak valid.');

  return { ok: errors.length === 0, errors, value: { nama, noHP, email, membershipType } };
}


function roleCanManageMember(role) {
  // Di /member, ADMIN & KASIR boleh mengelola (CRUD) member.
  return role === 'ADMIN' || role === 'KASIR';
}




export function renderMember(container) {
  const role = auth.role();
  const canManage = roleCanManageMember(role);

  // seed membership rules if missing (backward compatible)
  seedHargaMembershipIfMissing();





  const pageSizeDefault = 10;


  container.innerHTML = '';

  const content = document.createElement('div');
  container.appendChild(content);

  renderShell({
    container: document.getElementById('app') || container,
    active: '/member',
    contentEl: `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
          <div>
            <div style="font-weight:900; font-size:18px;">Member</div>
            <div style="color:var(--muted); font-size:13px; margin-top:6px;">CRUD member dengan soft delete + search/filter/sort/pagination.</div>
          </div>
          <div>
            ${canManage ? `<button class="btn primary" data-ripple id="btnAddMember">Tambah Member</button>` : ''}
          </div>
        </div>

        <div style="height:14px"></div>

        <div class="grid-4">
          <div>
            <label class="label">Search</label>
            <input class="input" id="memSearch" placeholder="nama / noHP / email" />
          </div>
          <div>
            <label class="label">Membership</label>
            <select class="input" id="memFilterType">
              <option value="ALL">Semua</option>
              ${getMembershipTypesFromSettings().map(t => `
                <option value="${ui.escapeHTML(t)}">${ui.escapeHTML(membershipTypeLabel(t))}</option>
              `).join('')}
            </select>

          </div>
          <div>
            <label class="label">Status</label>
            <select class="input" id="memFilterStatus">
              <option value="ACTIVE">Active</option>
              <option value="DELETED">Deleted</option>
              <option value="ALL">All</option>
            </select>
          </div>
          <div>
            <label class="label">Sort</label>
            <select class="input" id="memSortKey">
              <option value="updatedAt">Terbaru</option>
              <option value="namaLengkap">Nama</option>
              <option value="membershipType">Tipe</option>
              <option value="createdAt">Dibuat</option>
            </select>
          </div>
        </div>

        <div style="height:12px"></div>

        <div class="row" style="align-items:center; justify-content:space-between;">
          <div class="col" style="color:var(--muted); font-size:13px;">Total: <span id="memTotal">0</span></div>
          <div class="col" style="display:flex; gap:10px; align-items:center; justify-content:flex-end;">
            <div style="display:flex; gap:8px; align-items:center;">
              <label class="label" style="margin:0;">Per halaman</label>
              <select class="input" id="memPageSize" style="width:110px;">
                <option value="10">10</option>
                <option value="20">20</option>
                <option value="50">50</option>
              </select>
            </div>
            <div style="display:flex; gap:8px; align-items:center;">
              <button class="btn" data-ripple type="button" id="memPrev">‹</button>
              <div style="min-width:52px; text-align:center; color:var(--muted); font-size:13px;" id="memPageInfo">1/1</div>
              <button class="btn" data-ripple type="button" id="memNext">›</button>
            </div>
          </div>
        </div>

        <div style="height:12px"></div>

        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Membership</th>
                <th>Harga</th>
                <th>No HP</th>
                <th>Email</th>
                <th>Status</th>
                <th style="min-width:240px;">Aksi</th>
              </tr>
            </thead>
            <tbody id="memTbody"></tbody>
          </table>
        </div>

        <div id="memEmpty" style="display:none; margin-top:12px; color:var(--muted); font-size:13px;">
          Tidak ada data sesuai filter.
        </div>
      </div>
    `
  });

  // bind elements inside shell container
  const shellContainer = document.getElementById('app');
  const root = shellContainer || container;

  const el = {
    search: root.querySelector('#memSearch'),
    filterType: root.querySelector('#memFilterType'),
    filterStatus: root.querySelector('#memFilterStatus'),
    sortKey: root.querySelector('#memSortKey'),
    pageSize: root.querySelector('#memPageSize'),
    prev: root.querySelector('#memPrev'),
    next: root.querySelector('#memNext'),
    total: root.querySelector('#memTotal'),
    pageInfo: root.querySelector('#memPageInfo'),
    tbody: root.querySelector('#memTbody'),
    empty: root.querySelector('#memEmpty'),
    btnAdd: root.querySelector('#btnAddMember')
  };

  let state = { page: 1 };

  function getAllMembersNormalized() {
    const arr = storage.getMembers({ includeDeleted: true });
    return arr.map(m => {
      const normType = String(m.membershipType || m.type || 'BULANAN').toUpperCase();
      const harga = typeof m.hargaMember === 'number' ? m.hargaMember : membershipPriceFor(normType);
      return {
        ...m,
        membershipType: normType,
        hargaMember: harga,
        updatedAt: m.updatedAt ?? m.createdAt ?? 0,
        namaLengkap: m.namaLengkap ?? m.nama ?? '',
        status: m.deletedAt ? 'DELETED' : 'ACTIVE'
      };
    });
  }

  function renderTable() {
    const query = normalizeSpaces(el.search?.value);
    const ft = el.filterType?.value || 'ALL';
    const fs = el.filterStatus?.value || 'ACTIVE';
    const sortKey = el.sortKey?.value || 'updatedAt';

    let data = getAllMembersNormalized();

    if (query) {
      data = data.filter(m => {
        const hay = [m.namaLengkap, m.noHP, m.email].map(safeStr).join(' ').toLowerCase();
        return hay.includes(query.toLowerCase());
      });
    }

    if (ft !== 'ALL') {
      data = data.filter(m => m.membershipType === ft);
    }

    if (fs !== 'ALL') {
      if (fs === 'ACTIVE') data = data.filter(m => !m.deletedAt);
      if (fs === 'DELETED') data = data.filter(m => !!m.deletedAt);
    }

    data = sortBy(data, sortKey, 'desc');

    const pageSize = Number(el.pageSize?.value || pageSizeDefault);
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

    el.tbody.innerHTML = items.map(m => {
      const status = m.deletedAt ? 'DELETED' : 'ACTIVE';
      const aksi = [];
      aksi.push(`
        <button class="btn" data-ripple type="button" data-action="detail" data-id="${m.id}">Detail</button>
      `);

      if (canManage) {
        aksi.push(`
          <button class="btn" data-ripple type="button" data-action="edit" data-id="${m.id}">Edit</button>
        `);

        if (m.deletedAt) {
          aksi.push(`
            <button class="btn gold" data-ripple type="button" data-action="restore" data-id="${m.id}">Restore</button>
          `);
        } else {
          aksi.push(`
            <button class="btn danger" data-ripple type="button" data-action="softDelete" data-id="${m.id}">Soft Delete</button>
          `);
        }
      }

      return `
        <tr>
          <td style="font-weight:700;">${ui.escapeHTML(m.namaLengkap)}</td>
          <td>${ui.escapeHTML(membershipTypeLabel(m.membershipType))}</td>
          <td>${ui.formatMoney(m.hargaMember || 0, storage.getSettings().mataUang)}</td>
          <td>${ui.escapeHTML(m.noHP || '-')}</td>
          <td>${ui.escapeHTML(m.email || '-')}</td>
          <td>${status === 'DELETED' ? `<span style="color:rgba(255,77,109,.95); font-weight:800;">DELETED</span>` : `<span style="color:var(--gold); font-weight:800;">ACTIVE</span>`}</td>
          <td style="display:flex; gap:8px; flex-wrap:wrap;">${aksi.join('')}</td>
        </tr>
      `;
    }).join('');
  }

  function setLoading(on) {
    el.prev.disabled = on;
    el.next.disabled = on;
    el.btnAdd && (el.btnAdd.disabled = on);
    if (el.tbody) {
      el.tbody.style.opacity = on ? '0.6' : '1';
    }
  }

  el.search?.addEventListener('input', () => {
    state.page = 1;
    renderTable();
  });
  el.filterType?.addEventListener('change', () => { state.page = 1; renderTable(); });
  el.filterStatus?.addEventListener('change', () => { state.page = 1; renderTable(); });
  el.sortKey?.addEventListener('change', () => { renderTable(); });

  el.pageSize?.addEventListener('change', () => { state.page = 1; renderTable(); });
  el.prev?.addEventListener('click', () => { state.page = Math.max(1, state.page - 1); renderTable(); });
  el.next?.addEventListener('click', () => { state.page = state.page + 1; renderTable(); });

  function parseFormValue(formEl) {
    return {
      nama: normalizeSpaces(formEl.querySelector('[name="nama"]').value),
      noHP: normalizeSpaces(formEl.querySelector('[name="noHP"]').value),
      email: normalizeSpaces(formEl.querySelector('[name="email"]').value),
      membershipType: formEl.querySelector('[name="membershipType"]').value
    };
  }

  function submitMemberForm({ mode, memberId }) {
    const form = document.getElementById('memberForm');
    if (!form) return;

    if (!canManage) {
      ui.showToast({ type: 'error', title: 'Akses ditolak', desc: 'Role Anda tidak dapat mengelola member.' });
      return;
    }

    const payload = parseFormValue(form);
    const v = validateMemberPayload(payload);
    if (!v.ok) {
      ui.showToast({ type: 'error', title: 'Validasi gagal', desc: v.errors[0] });
      return;
    }

    const nowAt = Date.now();
    const baseMember = {
      id: mode === 'add' ? crypto.randomUUID() : memberId,
      namaLengkap: v.value.nama,
      noHP: v.value.noHP,
      email: v.value.email,
      membershipType: v.value.membershipType,
      hargaMember: membershipPriceFor(v.value.membershipType),
      updatedAt: nowAt,
      createdAt: mode === 'add' ? nowAt : undefined
    };

    const patch = { ...baseMember };
    if (mode !== 'add') delete patch.createdAt;

    setLoading(true);
    setTimeout(() => {
      if (mode === 'add') {
        storage.addMember(patch);

        // Saat KASIR/ADMIN menambah member dari halaman /member, langsung catat sebagai pemasukan.
        // Di sistem laporan, pemasukan dihitung dari storage.transaksis berdasarkan field total.
        const mataUang = storage.getSettings?.().mataUang || 'IDR';
        const membershipPrice = Number(patch.hargaMember || 0);
        if (Number.isFinite(membershipPrice) && membershipPrice > 0) {
          const now = Date.now();
          const nowDate = new Date(now);
          const monthKey = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}`;

          // invoiceNo mengikuti pola di kasir.js (sekadar untuk UI laporan)
          const invoiceNo = `INV-${String(now).slice(-8)}-${Math.random().toString(16).slice(2, 6).toUpperCase()}`;

          storage.addTransaksi({
            id: crypto.randomUUID(),
            invoiceNo,
            createdAt: now,
            monthKey,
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
      } else {
        storage.updateMember(memberId, patch);
      }

      renderTable();
      setLoading(false);
      document.querySelector('.modal-overlay[data-modal="member"]')?.remove();
      ui.showToast({ type: 'success', title: mode === 'add' ? 'Member ditambahkan' : 'Member diperbarui' });
    }, 120);

  }

  function openAddEditModal({ mode, member }) {
    const initialType = (member?.membershipType || member?.type || 'ALPHA_1BULAN').toUpperCase();
    const initial = {
      nama: member?.namaLengkap ?? member?.nama ?? '',
      noHP: member?.noHP ?? '',
      email: member?.email ?? '',
      membershipType: initialType
    };

    const harga = membershipPriceFor(initial.membershipType);

    const overlay = openModal({
      title: mode === 'add' ? 'Tambah Member' : 'Edit Member',
      bodyHTML: `
        <form id="memberForm" class="card" style="padding:14px;">
          <div class="grid-2">
            <div>
              <label class="label">Nama Lengkap</label>
              <input class="input" name="nama" value="${ui.escapeHTML(initial.nama)}" placeholder="Nama Lengkap" />
            </div>
            <div>
              <label class="label">Membership</label>
              <select class="input" name="membershipType">
                ${getMembershipTypesFromSettings().map(t => `
                  <option value="${ui.escapeHTML(t)}" ${initial.membershipType === t ? 'selected' : ''}>${ui.escapeHTML(membershipTypeLabel(t))}</option>
                `).join('')}
              </select>

            </div>
          </div>

          <div style="height:12px"></div>

          <div class="grid-2">
            <div>
              <label class="label">No HP</label>
              <input class="input" name="noHP" value="${ui.escapeHTML(initial.noHP)}" placeholder="08xxxxxxxxxx" />
            </div>
            <div>
              <label class="label">Email (opsional)</label>
              <input class="input" name="email" type="email" value="${ui.escapeHTML(initial.email)}" placeholder="email@example.com" />
            </div>
          </div>

          <div style="height:12px"></div>

          <div class="card" style="padding:12px; background:rgba(255,255,255,.03);">
            <div style="color:var(--muted); font-size:12px; font-weight:700;">Harga Member (otomatis)</div>
            <div style="font-weight:900; font-size:18px; margin-top:4px; color:var(--gold);" id="memAutoPrice">${ui.formatMoney(harga, storage.getSettings().mataUang)}</div>
            <div style="color:var(--muted); font-size:12px; margin-top:6px;">Harga dihitung dari rules membership di Settings.</div>
          </div>

          <div style="height:12px"></div>

          <div style="display:flex; justify-content:flex-end; gap:10px;">
            <button class="btn" type="button" data-modal-close>Cancel</button>
            <button class="btn primary" type="button" id="memSubmit">Simpan</button>
          </div>
        </form>
      `,
      footerHTML: ''
    });

    const select = overlay.querySelector('[name="membershipType"]');
    const autoPrice = overlay.querySelector('#memAutoPrice');

    select?.addEventListener('change', () => {
      const t = String(select.value || '').toUpperCase();
      autoPrice.textContent = ui.formatMoney(membershipPriceFor(t), storage.getSettings().mataUang);
    });

    overlay.querySelector('#memSubmit')?.addEventListener('click', () => {
      submitMemberForm({ mode, memberId: member?.id });
    });
  }

  function openDetailModal({ member }) {
    const harga = typeof member.hargaMember === 'number' ? member.hargaMember : membershipPriceFor(member.membershipType);

    openModal({
      title: 'Detail Member',
      bodyHTML: `
        <div class="grid-2">
          <div>
            <div style="color:var(--muted); font-size:12px; font-weight:700;">Nama</div>
            <div style="font-weight:900; font-size:16px; margin-top:4px;">${ui.escapeHTML(member.namaLengkap)}</div>
          </div>
          <div>
            <div style="color:var(--muted); font-size:12px; font-weight:700;">Membership</div>
            <div style="font-weight:900; font-size:16px; margin-top:4px;">${ui.escapeHTML(member.membershipType)}</div>
          </div>
        </div>

        <div style="height:12px"></div>

        <div class="grid-2">
          <div>
            <div style="color:var(--muted); font-size:12px; font-weight:700;">Harga</div>
            <div style="font-weight:900; font-size:18px; margin-top:4px; color:var(--gold);">${ui.formatMoney(harga, storage.getSettings().mataUang)}</div>
          </div>
          <div>
            <div style="color:var(--muted); font-size:12px; font-weight:700;">Status</div>
            <div style="font-weight:900; font-size:16px; margin-top:4px;">${member.deletedAt ? `<span style="color:rgba(255,77,109,.95);">DELETED</span>` : `<span style="color:var(--gold);">ACTIVE</span>`}</div>
          </div>
        </div>

        <div style="height:12px"></div>

        <div class="card" style="padding:12px; background:rgba(255,255,255,.03);">
          <div style="display:flex; gap:12px;">
            <div style="flex:1;">
              <div style="color:var(--muted); font-size:12px; font-weight:700;">No HP</div>
              <div style="font-weight:800; margin-top:4px;">${ui.escapeHTML(member.noHP || '-') }</div>
            </div>
            <div style="flex:1;">
              <div style="color:var(--muted); font-size:12px; font-weight:700;">Email</div>
              <div style="font-weight:800; margin-top:4px;">${ui.escapeHTML(member.email || '-') }</div>
            </div>
          </div>
          <div style="height:10px"></div>
          <div style="color:var(--muted); font-size:12px;">Updated: ${new Date(member.updatedAt || member.createdAt || Date.now()).toLocaleString('id-ID')}</div>
        </div>
      `,
      footerHTML: ''
    });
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
          <button class="btn danger" type="button" id="memConfirm">${ui.escapeHTML(actionText)}</button>
        </div>
      `
    });

    document.querySelector('.modal-overlay[data-modal="member"] #memConfirm')?.addEventListener('click', () => {
      onConfirm();
      document.querySelector('.modal-overlay[data-modal="member"]')?.remove();
    });
  }

  function actionSoftDelete(memberId) {
    if (!canManage) return;
    openConfirmModal({
      title: 'Soft Delete Member',
      message: 'Member akan dipindahkan ke status DELETED (tidak dihapus permanen).',
      actionText: 'Soft Delete',
      onConfirm: () => {
        setLoading(true);
        setTimeout(() => {
          storage.softDeleteMember(memberId);
          renderTable();
          setLoading(false);
          ui.showToast({ type: 'success', title: 'Member dihapus (soft)' });
        }, 120);
      }
    });
  }

  function actionRestore(memberId) {
    if (!canManage) return;
    openConfirmModal({
      title: 'Restore Member',
      message: 'Member akan dikembalikan ke status ACTIVE.',
      actionText: 'Restore',
      onConfirm: () => {
        setLoading(true);
        setTimeout(() => {
          storage.restoreMember(memberId);
          renderTable();
          setLoading(false);
          ui.showToast({ type: 'success', title: 'Member dipulihkan' });
        }, 120);
      }
    });
  }

  function getMemberNormalizedById(id) {
    const all = getAllMembersNormalized();
    return all.find(m => m.id === id) || null;
  }

  container.querySelector('#memTbody')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    const id = btn.getAttribute('data-id');

    const mem = getMemberNormalizedById(id);
    if (!mem) return;

    if (action === 'detail') return openDetailModal({ member: mem });
    if (action === 'edit') {
      if (!canManage) {
        ui.showToast({ type: 'error', title: 'Akses ditolak' });
        return;
      }
      if (mem.deletedAt) {
        ui.showToast({ type: 'info', title: 'Member sudah DELETED', desc: 'Restore terlebih dahulu sebelum edit.' });
        return;
      }
      return openAddEditModal({ mode: 'edit', member: mem });
    }
    if (action === 'softDelete') return actionSoftDelete(id);
    if (action === 'restore') return actionRestore(id);
  });

  el.btnAdd?.addEventListener('click', () => {
    openAddEditModal({ mode: 'add', member: null });
  });

  renderTable();
}

