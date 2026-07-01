import { renderShell } from './layout.js';
import { storage } from '../../storage.js';
import { ui } from '../../utils.js';

function toNumber(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function sum(arr, fn) {
  return arr.reduce((acc, x) => acc + (fn ? fn(x) : x), 0);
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

function monthRangeMs(ym) {
  const [y, m] = String(ym).split('-').map(x => Number(x));
  const start = new Date(y, (m - 1), 1, 0, 0, 0, 0).getTime();
  const end = new Date(y, m, 0, 23, 59, 59, 999).getTime();
  return { start, end };
}

function yearRangeMs(y) {
  const yy = Number(y);
  const start = new Date(yy, 0, 1, 0, 0, 0, 0).getTime();
  const end = new Date(yy, 11, 31, 23, 59, 59, 999).getTime();
  return { start, end };
}

function openModal({ title, bodyHTML }) {
  const existing = document.querySelector('.modal-overlay[data-modal="laporan"]');
  existing?.remove();

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.setAttribute('data-modal', 'laporan');
  overlay.innerHTML = `
    <div class="modal glass" role="dialog" aria-modal="true" aria-label="${ui.escapeHTML(title)}" style="max-width:920px; width: min(920px, calc(100% - 24px));">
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
}

function chartDraw(canvas, labels, values, color) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width = canvas.clientWidth;
  const h = canvas.height = canvas.clientHeight;

  ctx.clearRect(0, 0, w, h);

  // grid
  ctx.strokeStyle = 'rgba(255,255,255,.08)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 4; i++) {
    const y = (h / 5) * i;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const pad = 24;

  const pts = values.map((v, i) => {
    const x = pad + (i * (w - 2 * pad)) / Math.max(1, values.length - 1);
    const y = pad + (1 - (v - min) / ((max - min) || 1)) * (h - 2 * pad);
    return { x, y };
  });

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  pts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();

  pts.forEach(p => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.3, 0, Math.PI * 2);
    ctx.fill();
  });
}

function filterByRange(transaksis, pengeluaran, range) {
  const t = transaksis.filter(x => x.createdAt >= range.start && x.createdAt <= range.end);
  const p = pengeluaran.filter(x => x.createdAt >= range.start && x.createdAt <= range.end);
  return { t, p };
}

function normalizeDateInputDay(isoYmd) {
  const [y, m, d] = String(isoYmd).split('-').map(n => Number(n));
  return new Date(y, m - 1, d);
}

function formatCompactMonth(ym) {
  const [y, m] = String(ym).split('-').map(n => Number(n));
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

function formatCompactYear(y) {
  return `${y}`;
}

export function renderLaporan(container) {
  renderShell({
    container,
    active: '/laporan',
    contentEl: `
      <section class="fade-in">
        <div class="card" style="padding:14px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
            <div>
              <div style="font-weight:900; font-size:18px;">Laporan</div>
              <div style="color:var(--muted); font-size:13px; margin-top:6px;">
                Ringkasan transaksi & pengeluaran + chart demo. Keuntungan dihitung per <b>bulan</b> & <b>tahun</b>.
              </div>
            </div>
            <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:flex-end;">
              <button class="btn" data-ripple type="button" id="btnPrint">Print</button>
              <button class="btn gold" data-ripple type="button" id="btnExport">Export (stub)</button>
            </div>
          </div>

          <div style="height:14px"></div>

          <div class="grid-4">
            <div>
              <label class="label">Mode</label>
              <select class="input" id="lapMode">
                <option value="daily">Harian</option>
                <option value="monthly" selected>Bulanan</option>
                <option value="yearly">Tahunan</option>
              </select>
            </div>
            <div>
              <label class="label">Tanggal (mulai)</label>
              <input class="input" type="date" id="lapFrom" />
            </div>
            <div>
              <label class="label">Tanggal (akhir)</label>
              <input class="input" type="date" id="lapTo" />
            </div>
            <div>
              <label class="label">Interval Chart</label>
              <select class="input" id="lapChartBars">
                <option value="7">7</option>
                <option value="12" selected>12</option>
                <option value="20">20</option>
              </select>
            </div>
          </div>

          <div style="height:14px"></div>

          <div class="grid-3" style="grid-template-columns: 1fr 1fr 1fr;">
            <div class="card" style="padding:12px;">
              <div style="font-weight:900;">Pemasukan</div>
              <div style="color:var(--muted); font-size:12px; margin-top:4px;">Jumlah total transaksi</div>
              <div style="font-weight:1000; font-size:22px; color:var(--gold); margin-top:8px;" id="sumIncome">${ui.formatMoney(0, 'IDR')}</div>
            </div>
            <div class="card" style="padding:12px;">
              <div style="font-weight:900;">Pengeluaran</div>
              <div style="color:var(--muted); font-size:12px; margin-top:4px;">Total pengeluaran</div>
              <div style="font-weight:1000; font-size:22px; color:var(--gold); margin-top:8px;" id="sumExpense">${ui.formatMoney(0, 'IDR')}</div>
            </div>
            <div class="card" style="padding:12px;">
              <div style="font-weight:900;">Keuntungan</div>
              <div style="color:var(--muted); font-size:12px; margin-top:4px;">Bulanan/Tahunan saja</div>
              <div style="font-weight:1000; font-size:22px; color:var(--gold); margin-top:8px;" id="sumProfit">${ui.formatMoney(0, 'IDR')}</div>
            </div>
          </div>

          <div style="height:14px"></div>

          <div class="row" style="align-items:flex-start; gap:14px;">
            <div class="col" style="flex:1;">
              <div class="card" style="padding:12px;">
                <div style="display:flex; justify-content:space-between; gap:10px; align-items:center;">
                  <div>
                    <div style="font-weight:900;">Chart Pemasukan vs Pengeluaran</div>
                    <div style="color:var(--muted); font-size:12px; margin-top:4px;">Canvas demo (line chart)</div>
                  </div>
                  <button class="btn" data-ripple type="button" id="btnApply">Apply</button>
                </div>
                <div style="height:240px; margin-top:12px;">
                  <canvas id="chartIncomeExpense" style="width:100%; height:240px;"></canvas>
                </div>

                <div style="height:14px"></div>

                <div class="grid-3" style="grid-template-columns: 1fr 1fr 1fr;">
                  <div>
                    <div style="color:var(--muted); font-size:12px;">Total Member Baru</div>
                    <div style="font-weight:1000; font-size:18px; margin-top:4px; color:var(--gold);" id="sumNewMembers">0</div>
                  </div>
                  <div>
                    <div style="color:var(--muted); font-size:12px;">Total Pembelian Produk</div>
                    <div style="font-weight:1000; font-size:18px; margin-top:4px; color:var(--gold);" id="sumProdukIncome">0</div>
                  </div>
                  <div>
                    <div style="color:var(--muted); font-size:12px;">Total Pengeluaran</div>
                    <div style="font-weight:1000; font-size:18px; margin-top:4px; color:var(--gold);" id="sumExpense2">${ui.formatMoney(0, 'IDR')}</div>
                  </div>
                </div>
              </div>
            </div>

            <div class="col" style="flex:1;">
              <div class="card" style="padding:12px;">
                <div style="font-weight:900;">Tabel Ringkas</div>
                <div style="color:var(--muted); font-size:12px; margin-top:4px;">Agregasi sesuai mode</div>
                <div style="height:10px"></div>
                <div class="table-wrap" style="max-height:240px; overflow:auto;">
                  <table class="table">
                    <thead>
                      <tr>
                        <th>Periode</th>
                        <th>Pemasukan</th>
                        <th>Pengeluaran</th>
                        <th>Keuntungan</th>
                      </tr>
                    </thead>
                    <tbody id="tblSummary"></tbody>
                  </table>
                </div>
                <div id="tblEmpty" style="display:none; margin-top:10px; color:var(--muted); font-size:13px;">Belum ada data.</div>
              </div>
            </div>
          </div>

          <div style="height:12px"></div>

          <div class="row" style="align-items:flex-start; gap:14px;">
            <div class="col" style="flex:1;">
              <div class="card" style="padding:12px;">
                <div style="font-weight:900;">Riwayat Pengeluaran</div>
                <div style="color:var(--muted); font-size:12px; margin-top:4px;">Daftar pengeluaran dalam rentang tanggal</div>
                <div style="height:10px"></div>
                <div class="table-wrap" style="max-height:240px; overflow:auto;">
                  <table class="table">
                    <thead>
                      <tr>
                        <th>Tanggal</th>
                        <th>Nama</th>
                        <th>Jenis</th>
                        <th>Nominal</th>
                        <th>Catatan</th>
                      </tr>
                    </thead>
                    <tbody id="tblExpenses"></tbody>
                  </table>
                </div>
                <div id="tblExpensesEmpty" style="display:none; margin-top:10px; color:var(--muted); font-size:13px;">Belum ada pengeluaran.</div>
              </div>
            </div>

            <div class="col" style="flex:1;">
              <div class="card" style="padding:12px;">
                <div style="font-weight:900;">Riwayat Transaksi</div>
                <div style="color:var(--muted); font-size:12px; margin-top:4px;">Total member baru & pembelian produk (ringkas)</div>
                <div style="height:10px"></div>
                <div class="table-wrap" style="max-height:240px; overflow:auto;">
                  <table class="table">
                    <thead>
                      <tr>
                        <th>Tanggal</th>
                        <th>Jenis</th>
                        <th>Invoice</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody id="tblTrans"></tbody>
                  </table>
                </div>
                <div id="tblTransEmpty" style="display:none; margin-top:10px; color:var(--muted); font-size:13px;">Belum ada transaksi.</div>
              </div>
            </div>
          </div>

          <div style="height:12px"></div>

          <div class="card" style="padding:12px; background:rgba(255,255,255,.03);">
            <div style="color:var(--muted); font-size:12px; line-height:1.5;">
              Export/Print: stub (placeholder). Implementasi lengkap menyusul di step berikutnya.
            </div>
          </div>

        </div>
      </section>
    `
  });

  const root = document.getElementById('app') || container;

  const settings = storage.getSettings();
  const currency = settings.mataUang || 'IDR';

  const el = {
    mode: root.querySelector('#lapMode'),
    from: root.querySelector('#lapFrom'),
    to: root.querySelector('#lapTo'),
    bars: root.querySelector('#lapChartBars'),

    sumIncome: root.querySelector('#sumIncome'),
    sumExpense: root.querySelector('#sumExpense'),
    sumProfit: root.querySelector('#sumProfit'),

    // tambahan ringkasan + riwayat
    sumNewMembers: root.querySelector('#sumNewMembers'),
    sumProdukIncome: root.querySelector('#sumProdukIncome'),
    sumExpense2: root.querySelector('#sumExpense2'),
    tblExpenses: root.querySelector('#tblExpenses'),
    tblExpensesEmpty: root.querySelector('#tblExpensesEmpty'),
    tblTrans: root.querySelector('#tblTrans'),
    tblTransEmpty: root.querySelector('#tblTransEmpty'),

    chart: root.querySelector('#chartIncomeExpense'),
    tbl: root.querySelector('#tblSummary'),
    tblEmpty: root.querySelector('#tblEmpty'),

    btnApply: root.querySelector('#btnApply'),
    btnExport: root.querySelector('#btnExport'),
    btnPrint: root.querySelector('#btnPrint')
  };

  const now = new Date();
  const todayISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  el.from.value = todayISO;
  el.to.value = todayISO;

  // default range monthly: last 12 months
  const defaultMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const toMonth = monthKey(now);
  const fromMonth = new Date(defaultMonth.getFullYear(), defaultMonth.getMonth() - 11, 1);
  el.from.value = `${fromMonth.getFullYear()}-${String(fromMonth.getMonth() + 1).padStart(2, '0')}-01`;
  el.to.value = `${toMonth}-28`; // safe date

  function computeRange() {
    const mode = el.mode.value;
    const fromV = el.from.value;
    const toV = el.to.value;

    if (!fromV) {
      return { start: 0, end: Date.now() };
    }

    if (mode === 'daily') {
      const fromD = normalizeDateInputDay(fromV);
      const toD = normalizeDateInputDay(toV || fromV);
      return { start: startOfDayMs(fromD), end: endOfDayMs(toD) };
    }

    if (mode === 'monthly') {
      const fromYm = String(fromV).slice(0, 7);
      const toYm = String(toV).slice(0, 7);
      const rFrom = monthRangeMs(fromYm);
      const rTo = monthRangeMs(toYm);
      return { start: rFrom.start, end: rTo.end };
    }

    // yearly
    const fromY = String(fromV).slice(0, 4);
    const toY = String(toV || fromV).slice(0, 4);
    const rFrom = yearRangeMs(fromY);
    const rTo = yearRangeMs(toY);
    return { start: rFrom.start, end: rTo.end };
  }

  function aggregate(mode, range) {
    const transaksis = storage.getTransaksis();
    const pengeluaran = storage.getPengeluaran();

    const inRange = filterByRange(transaksis, pengeluaran, range);
    const t = inRange.t;
    const p = inRange.p;

    if (mode === 'daily') {
      const days = Number(el.bars.value || 12);
      const endDay = new Date(range.end);
      endDay.setHours(0, 0, 0, 0);
      const keys = [];
      for (let i = days - 1; i >= 0; i--) {
        const dt = new Date(endDay);
        dt.setDate(dt.getDate() - i);
        keys.push(yyyymmdd(dt));
      }

      const mapT = new Map();
      t.forEach(x => {
        const k = yyyymmdd(x.createdAt);
        mapT.set(k, (mapT.get(k) || 0) + toNumber(x.total, 0));
      });
      const mapP = new Map();
      p.forEach(x => {
        const k = yyyymmdd(x.createdAt);
        mapP.set(k, (mapP.get(k) || 0) + toNumber(x.nominal, 0));
      });

      const rows = keys.map(k => ({
        k,
        income: mapT.get(k) || 0,
        expense: mapP.get(k) || 0,
        profit: (mapT.get(k) || 0) - (mapP.get(k) || 0)
      }));

      return { rows, t, p };
    }

    if (mode === 'monthly') {
      const bars = Number(el.bars.value || 12);
      const end = new Date(range.end);
      end.setDate(1);
      end.setHours(0, 0, 0, 0);

      const keys = [];
      for (let i = bars - 1; i >= 0; i--) {
        const dt = new Date(end);
        dt.setMonth(dt.getMonth() - i);
        keys.push(monthKey(dt));
      }

      const mapT = new Map();
      t.forEach(x => {
        const k = x.monthKey || monthKey(x.createdAt);
        mapT.set(k, (mapT.get(k) || 0) + toNumber(x.total, 0));
      });
      const mapP = new Map();
      p.forEach(x => {
        const k = x.monthKey || monthKey(x.createdAt);
        mapP.set(k, (mapP.get(k) || 0) + toNumber(x.nominal, 0));
      });

      const rows = keys.map(k => ({
        k,
        income: mapT.get(k) || 0,
        expense: mapP.get(k) || 0,
        profit: (mapT.get(k) || 0) - (mapP.get(k) || 0)
      }));

      return { rows, t, p };
    }

    // yearly
    const bars = Number(el.bars.value || 12);
    const end = new Date(range.end);
    const endY = end.getFullYear();
    const keys = [];
    for (let i = bars - 1; i >= 0; i--) keys.push(String(endY - i));

    const mapT = new Map();
    t.forEach(x => {
      const k = x.yearKey || yearKey(x.createdAt);
      mapT.set(k, (mapT.get(k) || 0) + toNumber(x.total, 0));
    });
    const mapP = new Map();
    p.forEach(x => {
      const k = x.yearKey || yearKey(x.createdAt);
      mapP.set(k, (mapP.get(k) || 0) + toNumber(x.nominal, 0));
    });

    const rows = keys.map(k => ({
      k,
      income: mapT.get(k) || 0,
      expense: mapP.get(k) || 0,
      profit: (mapT.get(k) || 0) - (mapP.get(k) || 0)
    }));

    return { rows, t, p };
  }

  function renderTable(rows, mode) {
    el.tbl.innerHTML = '';

    if (!rows.length || rows.every(r => r.income === 0 && r.expense === 0)) {
      el.tblEmpty.style.display = 'block';
      return;
    }

    el.tblEmpty.style.display = 'none';

    el.tbl.innerHTML = rows.map(r => {
      let label = r.k;
      if (mode === 'monthly') label = formatCompactMonth(r.k);
      if (mode === 'yearly') label = formatCompactYear(r.k);

      const profit = r.profit;
      return `
        <tr>
          <td style="font-weight:900;">${ui.escapeHTML(label)}</td>
          <td style="color:var(--gold); font-weight:900;">${ui.formatMoney(r.income, currency)}</td>
          <td style="color:var(--gold); font-weight:900;">${ui.formatMoney(r.expense, currency)}</td>
          <td style="font-weight:1000; color:${profit >= 0 ? 'var(--gold)' : 'rgba(255,77,109,.95)'};">${ui.formatMoney(profit, currency)}</td>
        </tr>
      `;
    }).join('');
  }

  function renderChart(rows) {
    const labels = rows.map(r => r.k);
    const incomeVals = rows.map(r => r.income);
    const expenseVals = rows.map(r => r.expense);

    chartDraw(el.chart, labels, incomeVals, 'rgba(58,166,255,.95)');
    chartDraw(el.chart, labels, expenseVals, 'rgba(255,77,109,.9)');
  }

  function formatCreatedAt(ts) {
    if (!ts) return '-';
    try {
      return new Date(ts).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch {
      return '-';
    }
  }

  function getTransaksiTypeText(t) {
    const jenisCandidates = [
      t.jenisTransaksi,
      t.jenis,
      t.transaksiJenis,
      t.kategori,
      t.catatan,
      t.nama,
      t.type
    ];
    const firstJenis = jenisCandidates.find(v => String(v ?? '').trim().length > 0);
    return firstJenis ? String(firstJenis).trim() : 'Transaksi';
  }

  function apply() {
    const mode = el.mode.value;
    const range = computeRange();

    const { rows, t, p } = aggregate(mode, range);

    const totalIncome = sum(t, x => toNumber(x.total, 0));
    const totalExpense = sum(p, x => toNumber(x.nominal, 0));
    const profit = totalIncome - totalExpense;

    el.sumIncome.textContent = ui.formatMoney(totalIncome, currency);
    el.sumExpense.textContent = ui.formatMoney(totalExpense, currency);

    // profit hanya ditampilkan meaningful untuk monthly/yearly
    const showProfit = mode !== 'daily';
    el.sumProfit.textContent = ui.formatMoney(showProfit ? profit : 0, currency);

    // Ringkasan tambahan
    const settingsNow = storage.getSettings?.() || {};
    const hargaMembership = settingsNow.hargaMembership || {};

    // heuristik: member baru dianggap transaksi PAID dengan items kosong dan memberId terisi
    const trxInRange = t;
    const memberNew = trxInRange.filter(x => (x.items && x.items.length === 0) || x.items === undefined);
    const memberNewFiltered = memberNew.filter(x => !!x.memberId || (x.memberName && String(x.memberName).trim().length > 0));

    // pembelian produk: transaksi PAID dengan items tidak kosong
    const produkPurchased = trxInRange.filter(x => Array.isArray(x.items) && x.items.length > 0);

    const sumNewMembers = memberNewFiltered.reduce((acc, x) => {
      // uang yang masuk dari member transaksi disimpan di x.total
      return acc + toNumber(x.total, 0);
    }, 0);

    const sumProdukIncome = produkPurchased.reduce((acc, x) => acc + toNumber(x.total, 0), 0);

    // total pengeluaran (nominal)
    el.sumNewMembers.textContent = ui.formatMoney(sumNewMembers, currency);
    el.sumProdukIncome.textContent = ui.formatMoney(sumProdukIncome, currency);
    el.sumExpense2.textContent = ui.formatMoney(totalExpense, currency);

    // Riwayat Pengeluaran
    if (el.tblExpenses) {
      const expensesInRange = p.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      if (!expensesInRange.length) {
        el.tblExpensesEmpty.style.display = 'block';
        el.tblExpenses.innerHTML = '';
      } else {
        el.tblExpensesEmpty.style.display = 'none';
        el.tblExpenses.innerHTML = expensesInRange.map(x => `
          <tr>
            <td style="font-weight:900;">${ui.escapeHTML(x.tanggalISO || yyyymmdd(x.createdAt))}</td>
            <td style="font-weight:800;">${ui.escapeHTML(x.nama || '-')}</td>
            <td>${ui.escapeHTML(x.jenis || '-')}</td>
            <td style="color:var(--gold); font-weight:900;">${ui.formatMoney(toNumber(x.nominal, 0), currency)}</td>
            <td>${ui.escapeHTML(x.catatan || '-')}</td>
          </tr>
        `).join('');
      }
    }

    // Riwayat Transaksi
    if (el.tblTrans) {
      const trxSorted = trxInRange.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      if (!trxSorted.length) {
        el.tblTransEmpty.style.display = 'block';
        el.tblTrans.innerHTML = '';
      } else {
        el.tblTransEmpty.style.display = 'none';
        el.tblTrans.innerHTML = trxSorted.slice(0, 50).map(x => {
          const typeText = getTransaksiTypeText(x);
          const invoice = x.invoiceNo ? `#${String(x.invoiceNo).slice(-6)}` : '-';

          // Nama produk dari transaksi.items (jika ada)
          const items = Array.isArray(x.items) ? x.items : [];
          const produkNama = items
            .map(it => it?.nama)
            .filter(Boolean)
            .slice(0, 3)
            .join(', ');
          const produkText = produkNama || '-';

          return `
            <tr>
              <td style="font-weight:900;">${ui.escapeHTML(yyyymmdd(x.createdAt))}</td>
              <td>${ui.escapeHTML(typeText)}</td>
              <td>${ui.escapeHTML(invoice)}<div style="color:var(--muted); font-size:12px; margin-top:2px;">${ui.escapeHTML(produkText)}</div></td>
              <td style="color:var(--gold); font-weight:900;">${ui.formatMoney(toNumber(x.total, 0), currency)}</td>
            </tr>
          `;
        }).join('');
      }
    }

    renderTable(rows, mode);
    renderChart(rows);
  }


  el.btnApply?.addEventListener('click', apply);
  el.btnExport?.addEventListener('click', () => {
    openModal({
      title: 'Export (Stub)',
      bodyHTML: `<div style="color:var(--muted); font-size:13px;">Export PDF/Excel/CSV belum diimplementasi (stub).</div>`
    });
  });
  el.btnPrint?.addEventListener('click', () => {
    ui.showToast({ type: 'info', title: 'Print stub', desc: 'CSS print & PDF stub akan diimplementasi pada step berikutnya.' });
  });

  apply();

  el.mode?.addEventListener('change', () => {
    const n = new Date();
    if (el.mode.value === 'daily') {
      const iso = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
      el.from.value = iso;
      el.to.value = iso;
    } else if (el.mode.value === 'monthly') {
      const toYm = monthKey(n);
      const from = new Date(n.getFullYear(), n.getMonth() - 11, 1);
      const fromYm = monthKey(from);
      el.from.value = `${fromYm}-01`;
      el.to.value = `${toYm}-28`;
    } else {
      const y = String(n.getFullYear());
      el.from.value = `${y}-01-01`;
      el.to.value = `${y}-12-31`;
    }
    apply();
  });
}

