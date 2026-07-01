/**
 * LocalStorage layer (siap migrasi ke MySQL/API)
 * Struktur data dipisah per domain.
 */

import { passwordHash } from './modules/auth.js';

const LS = {
  USERS: 'alpha_pos_users_v1',
  MEMBERS: 'alpha_pos_members_v1',
  PRODUKS: 'alpha_pos_produks_v1',
  TRANSAKSIS: 'alpha_pos_transaksis_v1',
  PENGELUARANS: 'alpha_pos_pengeluarans_v1',
  SETTINGS: 'alpha_pos_settings_v1',
  THEME: 'alpha_pos_theme_v1'
};

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export const storage = {
  ensureSeeds() {
    // default settings
    if (!localStorage.getItem(LS.SETTINGS)) {
      writeJSON(LS.SETTINGS, {
        namaGym: 'ALPHA GYM',
        alamat: 'Alamat Gym',
        noHP: '08xxxxxxxxxx',
        instagram: '',
        facebook: '',
        whatsapp: '',
        printer: 'default',
        pajakPersen: 0,
        diskonDefault: 0,
        mataUang: 'IDR',
        logoText: 'ALPHA GYM',
        // membership rules (dummy seed; edit in Setting)
        hargaMembership: {
          // ALPHA MEMBER
          ALPHA_1BULAN: 130000,
          ALPHA_3BULAN: 349000,
          ALPHA_6BULAN: 650000,
          ALPHA_12BULAN: 1200000,
          // KHUSUS PELAJAR
          PELAJAR_1BULAN: 90000
        }
      });
    }

    // theme
    if (!localStorage.getItem(LS.THEME)) {
      localStorage.setItem(LS.THEME, JSON.stringify({ mode: 'dark' }));
    }

    // default admin user
    const users = readJSON(LS.USERS, []);
    if (!users.length) {
      writeJSON(LS.USERS, [
        {
          id: crypto.randomUUID(),
          namaLengkap: 'Admin ALPHA',
          username: 'admin',
          passwordHash: passwordHash('admin123'),
          noHP: '0857-8255-4720',
          email: 'krisdesign0@gmail.com',
          role: 'ADMIN',
          createdAt: Date.now()
        }
      ]);
    }

    // ensure arrays
    if (!localStorage.getItem(LS.MEMBERS)) writeJSON(LS.MEMBERS, []);
    if (!localStorage.getItem(LS.PRODUKS)) writeJSON(LS.PRODUKS, []);
    if (!localStorage.getItem(LS.TRANSAKSIS)) writeJSON(LS.TRANSAKSIS, []);
    if (!localStorage.getItem(LS.PENGELUARANS)) writeJSON(LS.PENGELUARANS, []);
  },

  // Settings
  getSettings() { return readJSON(LS.SETTINGS, {}); },
  setSettings(s) { writeJSON(LS.SETTINGS, s); },

  // Theme
  getTheme() { return readJSON(LS.THEME, { mode: 'dark' }); },
  setTheme(v) { writeJSON(LS.THEME, v); },

  // Users
  getUsers() { return readJSON(LS.USERS, []); },
  upsertUser(user) {
    const users = this.getUsers();
    const idx = users.findIndex(u => u.username.toLowerCase() === user.username.toLowerCase());
    if (idx >= 0) users[idx] = user;
    else users.push(user);
    writeJSON(LS.USERS, users);
  },

  // Members
  getMembers({ includeDeleted = false } = {}) {
    const arr = readJSON(LS.MEMBERS, []);
    if (includeDeleted) return arr;
    return arr.filter(m => !m.deletedAt);
  },
  getMemberById(id) {
    const arr = readJSON(LS.MEMBERS, []);
    return arr.find(m => m.id === id) || null;
  },
  addMember(member) {
    const arr = readJSON(LS.MEMBERS, []);
    arr.push(member);
    writeJSON(LS.MEMBERS, arr);
  },
  updateMember(id, patch) {
    const arr = readJSON(LS.MEMBERS, []);
    const idx = arr.findIndex(m => m.id === id);
    if (idx < 0) return false;
    arr[idx] = { ...arr[idx], ...patch };
    writeJSON(LS.MEMBERS, arr);
    return true;
  },
  deleteMember(id) {
    // hard delete (legacy)
    const arr = readJSON(LS.MEMBERS, []).filter(m => m.id !== id);
    writeJSON(LS.MEMBERS, arr);
  },
  softDeleteMember(id, deletedAt = Date.now()) {
    return this.updateMember(id, { deletedAt });
  },
  restoreMember(id) {
    return this.updateMember(id, { deletedAt: null });
  },

  // Products

  getProduks() { return readJSON(LS.PRODUKS, []); },
  addProduk(p) {
    const arr = this.getProduks();
    arr.push(p);
    writeJSON(LS.PRODUKS, arr);
  },
  updateProduk(id, patch) {
    const arr = this.getProduks();
    const idx = arr.findIndex(x => x.id === id);
    if (idx < 0) return false;
    arr[idx] = { ...arr[idx], ...patch };
    writeJSON(LS.PRODUKS, arr);
    return true;
  },
  deleteProduk(id) {
    const arr = this.getProduks().filter(x => x.id !== id);
    writeJSON(LS.PRODUKS, arr);
  },

  // Transactions
  getTransaksis() { return readJSON(LS.TRANSAKSIS, []); },
  addTransaksi(t) {
    const arr = this.getTransaksis();
    arr.push(t);
    writeJSON(LS.TRANSAKSIS, arr);
  },

  // Expenses
  getPengeluaran() { return readJSON(LS.PENGELUARANS, []); },
  addPengeluaran(p) {
    const arr = this.getPengeluaran();
    arr.push(p);
    writeJSON(LS.PENGELUARANS, arr);
  },
  updatePengeluaran(id, patch) {
    const arr = this.getPengeluaran();
    const idx = arr.findIndex(x => x.id === id);
    if (idx < 0) return false;
    arr[idx] = { ...arr[idx], ...patch };
    writeJSON(LS.PENGELUARANS, arr);
    return true;
  },
  deletePengeluaran(id) {
    const arr = this.getPengeluaran().filter(x => x.id !== id);
    writeJSON(LS.PENGELUARANS, arr);
  },

  // Backup/Restore/Export
  exportJSON() {
    return {
      users: this.getUsers(),
      members: this.getMembers(),
      produk: this.getProduks(),
      transaksis: this.getTransaksis(),
      pengeluaran: this.getPengeluaran(),
      settings: this.getSettings(),
      theme: this.getTheme(),
      exportedAt: Date.now()
    };
  },
  importJSON(payload) {
    if (!payload) return false;
    if (payload.users) writeJSON(LS.USERS, payload.users);
    if (payload.members) writeJSON(LS.MEMBERS, payload.members);
    if (payload.produk) writeJSON(LS.PRODUKS, payload.produk);
    if (payload.transaksis) writeJSON(LS.TRANSAKSIS, payload.transaksis);
    if (payload.pengeluaran) writeJSON(LS.PENGELUARANS, payload.pengeluaran);
    if (payload.settings) writeJSON(LS.SETTINGS, payload.settings);
    if (payload.theme) writeJSON(LS.THEME, payload.theme);
    return true;
  }
};

