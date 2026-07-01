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

function formatCreatedAt(ms) {
  try {
    if (!ms) return '-';
    return new Date(ms).toLocaleString('id-ID', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '-';
  }
}

function roleLabel(role) {
  if (role === 'ADMIN') return 'ADMIN';
  if (role === 'KASIR') return 'KASIR';
  return safeStr(role || '-');
}

export function renderAdminUsers(container) {
  const role = auth.role();
  const allUsers = storage.getUsers();


  const canView = role === 'ADMIN';

  container.innerHTML = '';

  const contentEl = `
    <section class="fade-in">
      <div class="card" style="padding:14px;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
          <div>
            <div style="font-weight:900; font-size:18px;">Admin • Akun Kasir</div>
            <div style="color:var(--muted); font-size:13px; margin-top:6px;">Menampilkan akun dengan role <b>KASIR</b> yang terdaftar.</div>
          </div>
          <div style="color:var(--muted); font-size:13px; padding-top:6px;">Role Anda: <b>${ui.escapeHTML(role || '-')}</b></div>
        </div>

        <div style="height:12px"></div>

        <div class="grid-4">
          <div style="grid-column: span 2;">
            <label class="label">Search</label>
            <input class="input" id="adminUserSearch" placeholder="nama / username / email / no HP" />
          </div>
          <div>
            <label class="label">Urutkan</label>
            <select class="input" id="adminUserSort">
              <option value="createdAt_desc">Terbaru</option>
              <option value="createdAt_asc">Terlama</option>
              <option value="username_asc">Username A-Z</option>
              <option value="namaLengkap_asc">Nama A-Z</option>
            </select>
          </div>
          <div>
            <label class="label">Per halaman</label>
            <select class="input" id="adminUserPageSize">
              <option value="10">10</option>
              <option value="20">20</option>
              <option value="50">50</option>
            </select>
          </div>
        </div>

        <div style="height:12px"></div>

        <div class="row" style="align-items:center; justify-content:space-between;">
          <div class="col" style="color:var(--muted); font-size:13px;">Total: <span id="adminUserTotal">0</span></div>
          <div class="col" style="display:flex; gap:8px; align-items:center; justify-content:flex-end;">
            <button class="btn" data-ripple type="button" id="adminUserPrev">‹</button>
            <div style="min-width:56px; text-align:center; color:var(--muted); font-size:13px;" id="adminUserPageInfo">1/1</div>
            <button class="btn" data-ripple type="button" id="adminUserNext">›</button>
          </div>
        </div>

        <div style="height:12px"></div>

        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Username</th>
                <th>No HP</th>
                <th>Email</th>
                <th>Role</th>
                <th>Dibuat</th>
                <th style="min-width:140px;">Aksi</th>
              </tr>
            </thead>
            <tbody id="adminUserTbody"></tbody>
          </table>
        </div>


        <div id="adminUserEmpty" style="display:none; margin-top:12px; color:var(--muted); font-size:13px;">Tidak ada akun kasir.</div>
      </div>
    </section>
  `;

  renderShell({
    container,
    active: '/admin/users',
    contentEl
  });

  // guard just in case (route guard should handle it)
  if (!canView) {
    ui.showToast({ type: 'error', title: 'Akses ditolak', desc: 'Hanya ADMIN yang bisa melihat akun kasir.' });
    return;
  }

  const root = document.getElementById('app') || container;

  const el = {
    search: root.querySelector('#adminUserSearch'),
    sort: root.querySelector('#adminUserSort'),
    pageSize: root.querySelector('#adminUserPageSize'),
    prev: root.querySelector('#adminUserPrev'),
    next: root.querySelector('#adminUserNext'),
    pageInfo: root.querySelector('#adminUserPageInfo'),
    total: root.querySelector('#adminUserTotal'),
    tbody: root.querySelector('#adminUserTbody'),
    empty: root.querySelector('#adminUserEmpty')
  };

  const pageSizeDefault = 10;
  const state = { page: 1 };

  function getKasirUsersNormalized() {
    return allUsers
      .filter(u => u?.role === 'KASIR')
      .map(u => ({
        ...u,
        namaLengkap: u?.namaLengkap || u?.namaLengkap || '-',
        noHP: u?.noHP || '-',
        email: u?.email || '-',
        username: u?.username || '-',
        createdAt: u?.createdAt || null,
        role: u?.role || 'KASIR'
      }));
  }

  function sortUsers(arr, sortKey) {
    const data = [...arr];
    if (sortKey === 'createdAt_asc') {
      data.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      return data;
    }
    if (sortKey === 'username_asc') {
      data.sort((a, b) => String(a.username).localeCompare(String(b.username), 'id'));
      return data;
    }
    if (sortKey === 'namaLengkap_asc') {
      data.sort((a, b) => String(a.namaLengkap).localeCompare(String(b.namaLengkap), 'id'));
      return data;
    }
    // default createdAt_desc
    data.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return data;
  }

  function paginate(arr, page, pageSize) {
    const total = arr.length;
    const pages = Math.max(1, Math.ceil(total / pageSize));
    const p = Math.min(Math.max(1, page), pages);
    const start = (p - 1) * pageSize;
    return { items: arr.slice(start, start + pageSize), total, pages, page: p };
  }

  function deleteUserById(userId) {
    if (!userId) return;

    ui.confirm({
      title: 'Hapus akun kasir',
      desc: 'Akun kasir akan dihapus permanen dari LocalStorage. Pastikan benar.',
      confirmText: 'Hapus',
      cancelText: 'Batal'
    }).then((ok) => {
      if (!ok) return;

      try {
        const users = storage.getUsers();
        const target = users.find(u => u.id === userId);
        if (!target) {
          ui.showToast({ type: 'error', title: 'Gagal', desc: 'Akun tidak ditemukan.' });
          return;
        }
        if (target.role !== 'KASIR') {
          ui.showToast({ type: 'error', title: 'Akses ditolak', desc: 'Hanya akun kasir yang bisa dihapus di halaman ini.' });
          return;
        }

        const next = users.filter(u => u.id !== userId);
        // storage layer tidak punya deleteUser langsung, jadi gunakan upsert workaround via import JSON
        // but importJSON writes full array; so we mutate and persist using upsertUser approach by re-seeding.
        // Implementasi paling aman: overwrite dengan importJSON payload.
        storage.importJSON({ ...storage.exportJSON(), users: next });

        // logout kalau menghapus akun yang sedang login
        const current = auth.user();
        if (current?.id === userId) {
          auth.logout();
          ui.navigate('/login');
        }


        ui.showToast({ type: 'success', title: 'Akun dihapus', desc: `User: ${target.username}` });
        // refresh list
        state.page = 1;
        renderTable();
      } catch (e) {
        ui.showToast({ type: 'error', title: 'Gagal hapus', desc: String(e?.message || e) });
      }
    });
  }

  function renderTable() {

    const q = normalizeSpaces(el.search?.value);
    const sortKey = el.sort?.value || 'createdAt_desc';
    const pageSize = Number(el.pageSize?.value || pageSizeDefault);

    let data = getKasirUsersNormalized();

    if (q) {
      const needle = q.toLowerCase();
      data = data.filter(u => {
        const hay = [u.namaLengkap, u.username, u.email, u.noHP].map(safeStr).join(' ').toLowerCase();
        return hay.includes(needle);
      });
    }

    data = sortUsers(data, sortKey);

    const { items, total, pages, page } = paginate(data, state.page, pageSize);
    state.page = page;

    el.total.textContent = String(total);
    el.pageInfo.textContent = `${page}/${pages}`;

    el.tbody.innerHTML = '';

    if (!items.length) {
      el.empty.style.display = 'block';
      return;
    }

    el.empty.style.display = 'none';

    el.tbody.innerHTML = items
      .map(u => {
        return `
          <tr>
            <td style="font-weight:800;">${ui.escapeHTML(u.namaLengkap)}</td>
            <td>${ui.escapeHTML(u.username)}</td>
            <td>${ui.escapeHTML(u.noHP)}</td>
            <td>${ui.escapeHTML(u.email)}</td>
            <td>
              <span style="color:var(--gold); font-weight:900;">${ui.escapeHTML(roleLabel(u.role))}</span>
            </td>
            <td>${ui.escapeHTML(formatCreatedAt(u.createdAt))}</td>
            <td>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button class="btn danger" type="button" data-action="delete" data-userid="${ui.escapeHTML(u.id || '')}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  el.search?.addEventListener('input', () => {
    state.page = 1;
    renderTable();
  });

  el.sort?.addEventListener('change', () => {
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

  // bind actions
  root.querySelector('#adminUserTbody')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    const userId = btn.getAttribute('data-userid');

    if (action === 'delete') deleteUserById(userId);
  });

  // init
  renderTable();
}


