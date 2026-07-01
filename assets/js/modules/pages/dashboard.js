import { renderShell } from './layout.js';
import { storage } from '../../storage.js';
import { ui } from '../../utils.js';

function sum(arr, fn) {
  return arr.reduce((acc, x) => acc + (fn ? fn(x) : x), 0);
}

function byRange(transaksis, predicate) {
  return transaksis.filter(predicate);
}

function startOfDay(d) {
  const t = new Date(d);
  t.setHours(0,0,0,0);
  return t.getTime();
}

function endOfDay(d) {
  const t = new Date(d);
  t.setHours(23,59,59,999);
  return t.getTime();
}

export function renderDashboard(container) {
  const transaksis = storage.getTransaksis();
  const pengeluaran = storage.getPengeluaran();
  const members = storage.getMembers();
  const produk = storage.getProduks();

  const now = new Date();
  const d0 = startOfDay(now);
  const d1 = endOfDay(now);

  const todays = byRange(transaksis, t => t.createdAt >= d0 && t.createdAt <= d1);

  const monthKey = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  const monthTrans = transaksis.filter(t => t.monthKey === monthKey);
  const monthExp = pengeluaran.filter(p => p.monthKey === monthKey);

  const totalMember = members.length;
  const totalProduk = produk.length;

  const transaksiHariIni = todays.length;
  const pendapatanHariIni = sum(todays, t => t.total);
  const pendapatanBulanIni = sum(monthTrans, t => t.total);
  const pengeluaranBulanIni = sum(monthExp, p => p.nominal);
  const keuntunganBulanIni = pendapatanBulanIni - pengeluaranBulanIni;

  // Kasir aktif: dummy dari users yang login? pakai total users dengan role KASIR
  const users = storage.getUsers();
  const kasirAktif = users.filter(u => u.role === 'KASIR').length;

  const content = `
    <section class="fade-in">
      <div class="grid-4">
        ${statCard('Jumlah Member', totalMember)}
        ${statCard('Produk', totalProduk)}
        ${statCard('Transaksi Hari Ini', transaksiHariIni, false)}
        ${statCard('Pendapatan Hari Ini', ui.formatMoney(pendapatanHariIni, storage.getSettings().mataUang), true)}
        ${statCard('Pendapatan Bulan Ini', ui.formatMoney(pendapatanBulanIni, storage.getSettings().mataUang), true)}
        ${statCard('Pengeluaran Bulan Ini', ui.formatMoney(pengeluaranBulanIni, storage.getSettings().mataUang), true)}
        ${statCard('Keuntungan Bulan Ini', ui.formatMoney(keuntunganBulanIni, storage.getSettings().mataUang), true, keuntunganBulanIni < 0)}
        ${statCard('Kasir Aktif', kasirAktif, false)}
      </div>

      <div style="height:16px"></div>

      <div class="row">
        <div class="col">
          <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <div>
                <div style="font-weight:800;">Grafik Pendapatan</div>
                <div style="color:var(--muted); font-size:12px; margin-top:4px;">(Canvas demo)</div>
              </div>
              <div class="btn" data-ripple style="padding:8px 10px;">View</div>
            </div>
            <div style="height:210px; margin-top:12px;">
              <canvas id="chartPendapatan" style="width:100%; height:210px;"></canvas>
            </div>
          </div>
        </div>
        <div class="col">
          <div class="card">
            <div style="font-weight:800;">Grafik Pengeluaran</div>
            <div style="color:var(--muted); font-size:12px; margin-top:4px;">(Canvas demo)</div>
            <div style="height:210px; margin-top:12px;">
              <canvas id="chartPengeluaran" style="width:100%; height:210px;"></canvas>
            </div>
          </div>
        </div>
      </div>

      <div style="height:16px"></div>

      <div class="row">
        <div class="col">
          <div class="card">
            <div style="font-weight:800;">Grafik Keuntungan</div>
            <div style="color:var(--muted); font-size:12px; margin-top:4px;">(Canvas demo)</div>
            <div style="height:210px; margin-top:12px;">
              <canvas id="chartKeuntungan" style="width:100%; height:210px;"></canvas>
            </div>
          </div>
        </div>
        <div class="col">
          <div class="card">
            <div style="font-weight:800;">Recent Activity</div>
            <div style="color:var(--muted); font-size:12px; margin-top:4px;">Transaksi & Pengeluaran terbaru</div>
            <div style="height:210px; overflow:auto; padding-right:6px; margin-top:12px;">
              ${recentActivityHTML()}
            </div>
          </div>
        </div>
      </div>
    </section>
  `;

  renderShell({ container, active: '/dashboard', contentEl: content });

  // Simple charts (vanilla canvas)
  setTimeout(() => drawCharts({
    pendapatan: [10, 14, 12, 18, 16, 20],
    pengeluaran: [4, 7, 6, 9, 7, 10],
    keuntungan: [6, 7, 6, 9, 9, 10]
  }), 50);

  function statCard(title, value, isMoney = true, warn = false) {
    const color = warn ? 'rgba(255,77,109,.95)' : 'var(--gold)';
    return `
      <div class="card" style="padding:14px;">
        <div style="color:var(--muted); font-size:12px; font-weight:600;">${ui.escapeHTML(title)}</div>
        <div style="margin-top:8px; font-size:22px; font-weight:900; letter-spacing:.2px; color:${color};">
          ${ui.escapeHTML(String(value))}
        </div>
      </div>
    `;
  }

  function recentActivityHTML() {
    const items = [];
    const latestT = [...transaksis].sort((a,b)=>b.createdAt-a.createdAt).slice(0,5).map(t => {
      // Tampilkan jenis transaksi (misal: air mineral / tambahan member) jika ada.
      // Skema data bisa berbeda antar versi, jadi kita coba ambil dari field yang mungkin.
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
      const jenisText = firstJenis ? String(firstJenis).trim() : `Transaksi`;

      return {
        type: 'transaksi',
        title: `${jenisText} #${String(t.invoiceNo ?? '').slice(-6)}`,
        desc: `Total: ${ui.formatMoney(t.total, storage.getSettings().mataUang)}`,
        at: new Date(t.createdAt).toLocaleString('id-ID', { hour:'2-digit', minute:'2-digit', day:'2-digit', month:'short' })
      };
    });
    const latestE = [...pengeluaran].sort((a,b)=>b.createdAt-a.createdAt).slice(0,3).map(p => ({
      type: 'pengeluaran',
      title: p.nama,
      desc: `Nominal: ${ui.formatMoney(p.nominal, storage.getSettings().mataUang)}`,
      at: new Date(p.createdAt).toLocaleString('id-ID', { hour:'2-digit', minute:'2-digit', day:'2-digit', month:'short' })
    }));

    items.push(...latestT, ...latestE);
    items.sort((a,b)=> b.at.localeCompare(a.at));

    if (!items.length) {
      return `<div style="color:var(--muted); font-size:13px;">Belum ada aktivitas.</div>`;
    }

    return items.slice(0,8).map(it => `
      <div class="card" style="padding:12px; margin-bottom:10px; background:rgba(255,255,255,.03);">
        <div style="display:flex; justify-content:space-between; gap:10px;">
          <div style="font-weight:800;">${ui.escapeHTML(it.title)}</div>
          <div style="color:var(--muted); font-size:12px;">${ui.escapeHTML(it.at)}</div>
        </div>
        <div style="color:var(--muted); font-size:12px; margin-top:6px;">${ui.escapeHTML(it.desc)}</div>
      </div>
    `).join('');
  }
}

function drawCharts({ pendapatan, pengeluaran, keuntungan }) {
  // very light demo charts
  drawLine(document.getElementById('chartPendapatan'), pendapatan, 'rgba(58,166,255,.95)');
  drawLine(document.getElementById('chartPengeluaran'), pengeluaran, 'rgba(255,77,109,.9)');
  drawLine(document.getElementById('chartKeuntungan'), keuntungan, 'rgba(215,184,106,.95)');
}

function drawLine(canvas, values, color) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width = canvas.clientWidth;
  const h = canvas.height = canvas.clientHeight;

  ctx.clearRect(0,0,w,h);

  // grid
  ctx.strokeStyle = 'rgba(255,255,255,.08)';
  ctx.lineWidth = 1;
  for (let i=1;i<=4;i++) {
    const y = (h/5)*i;
    ctx.beginPath();
    ctx.moveTo(0,y);
    ctx.lineTo(w,y);
    ctx.stroke();
  }

  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const pad = 18;

  const pts = values.map((v, i) => {
    const x = pad + (i*(w-2*pad)/(values.length-1));
    const y = pad + (1 - (v-min)/((max-min)||1))*(h-2*pad);
    return {x,y,v};
  });

  // line
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx===0) ctx.moveTo(p.x,p.y);
    else ctx.lineTo(p.x,p.y);
  });
  ctx.stroke();

  // points glow
  pts.forEach(p => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x,p.y,4.3,0,Math.PI*2);
    ctx.fill();
  });
}

