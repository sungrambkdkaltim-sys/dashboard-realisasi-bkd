// Mengisi landing page dengan data terbaru. Bila gagal, angka bawaan HTML tetap tampil.
(() => {
  const TAHUN = '2026';
  const all = key => document.querySelectorAll(`[data-live="${key}"]`);
  const set = (key, text) => all(key).forEach(el => el.textContent = text);

  const dec = v => v.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const full = v => 'Rp ' + Math.round(v).toLocaleString('id-ID');
  const short = v => v >= 1e9 ? `Rp ${dec(v / 1e9)} M` : `Rp ${dec(v / 1e6)} Jt`;

  async function api(params = {}) {
    const res = await fetch(`${SCRIPT_URL}?${new URLSearchParams({ tahun: TAHUN, ...params })}`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (json.error) throw new Error(json.error);
    return json;
  }

  const get = (row, name) => {
    const keys = Object.keys(row), n = name.toLowerCase();
    const k = keys.find(k => k.trim().toLowerCase() === n) || keys.find(k => k.toLowerCase().includes(n));
    return k ? row[k] : '';
  };
  const num = (row, name) => parseNumber(get(row, name));

  // Ringkasan, grafik bulanan, PA/KPA. Mengembalikan nama bulan yang dipakai.
  async function loadRingkasan() {
    const raw = await api();
    const data = Array.isArray(raw) ? raw : raw.data;
    const sekarang = String(new Date().getFullYear()) === TAHUN;
    const cocok = sekarang ? data.filter(r => String(get(r, 'Bulan')).trim().split('-')[0] === getNamaBulanSekarang()) : [];
    const row = cocok.at(-1) || data.at(-1);
    const bulan = String(get(row, 'Bulan')).trim();
    const pagu = num(row, 'Pagu'), real = num(row, 'Realisasi');
    if (!pagu || !real) throw new Error('Data ringkasan belum lengkap');

    [['pagu', pagu], ['real', real], ['sisa', num(row, 'Sisa')]].forEach(([k, v]) => { set(k, full(v)); set(k + 'S', short(v)); });
    set('persen', dec(num(row, 'Persentase')) + '%');
    [['pa', 'PA'], ['k1', 'KPA 1'], ['k2', 'KPA 2'], ['k3', 'KPA 3']].forEach(([k, col]) => {
      const v = num(row, 'Realisasi ' + col);
      if (v) set(k, short(v));
    });
    const status = String(get(row, 'Status Anggaran')).toLowerCase() === 'perubahan' ? ' (APBD-P)' : '';
    set('periode', `Periode: ${bulan.replace(/-P$/, '')} ${TAHUN}${status}`);
    set('bulan', `${bulan.slice(0, 3)} ${TAHUN}`);
    if (raw.updatedAt) set('sync', 'Sinkron • ' + new Date(raw.updatedAt).toLocaleDateString('id-ID', { dateStyle: 'medium' }));

    renderChart(data.slice(0, data.indexOf(row) + 1));
    return bulan;
  }

  function renderChart(rows) {
    const max = Math.max(...rows.map(r => num(r, 'Realisasi')));
    all('chart').forEach(box => box.replaceChildren(...rows.map((r, i) => {
      const last = i === rows.length - 1, nama = String(get(r, 'Bulan'));
      const wrap = document.createElement('div');
      wrap.className = 'chart-bar-wrap';
      wrap.title = `${nama}: ${short(num(r, 'Realisasi'))} (${dec(num(r, 'Persentase'))}%)`;
      const bar = document.createElement('div');
      bar.className = 'chart-bar' + (last ? ' peak' : '');
      bar.style.height = `${num(r, 'Realisasi') / max * 100}%`;
      const label = document.createElement('span');
      label.className = 'chart-month' + (last ? ' active' : '');
      label.textContent = nama.slice(0, 3) + (nama.endsWith('-P') ? '-P' : '');
      wrap.append(bar, label);
      return wrap;
    })));
  }

  // Serapan per bidang + jumlah baris, dari sheet bulanan
  async function loadBidang(bulan) {
    const data = await api({ bulan });
    const totals = computeBidangTotals(data);
    if (!BIDANG_LIST.every(b => totals[b].pagu > 0)) throw new Error('Data bidang belum lengkap');
    set('baris', data.length - 3);

    const rows = [...document.querySelectorAll('.unit-row')].map(el => {
      const nama = el.querySelector('.unit-name').textContent;
      const t = totals[BIDANG_LIST.find(b => nama.includes(b))];
      return t && { el, t, pct: progPct(t.realisasi, t.pagu) };
    }).filter(Boolean);

    rows.sort((a, b) => b.pct - a.pct).forEach(({ el, t, pct }) => {
      const warna = pct >= 90 ? 'emerald' : pct >= 80 ? 'blue' : 'amber';
      const val = el.querySelector('.unit-val'), fill = el.querySelector('.unit-fill');
      val.className = `unit-val ${warna}`;
      val.textContent = `${short(t.realisasi)} • ${dec(pct)}%`;
      fill.className = `unit-fill ${warna}`;
      fill.style.width = `${Math.min(pct, 100)}%`;
      el.parentNode.appendChild(el); // urutkan dari serapan tertinggi
    });
  }

  // Prognosis dari snapshot terbaru (tab terakhir), sama dengan default dashboard
  async function loadPrognosisRingkas() {
    const list = await api({ mode: 'prognosis' });
    const { sheet, kondisi } = list.at(-1);
    const { rows, header } = parsePrognosis((await api({ mode: 'prognosis', sheet })).data);
    if (!rows.length) throw new Error('Prognosis kosong');
    const t = progSum(rows), serap = progPct(t.serap, t.pagu), silpa = progPct(t.silpa, t.pagu);

    set('kondisi', kondisi);
    set('progpct', dec(serap) + '%');
    set('serap', `${short(t.serap)} (${dec(serap)}%)`);
    set('silpa', `${short(t.silpa)} (${dec(silpa)}%)`);
    set('rincian', `Rincian SILPA: Sisa kontrak ${short(t.sk)} • Tidak dapat dilaksanakan ${short(t.tdd)} • Tidak selesai ${short(t.ts)}`);
    const cocok = Math.abs(t.pagu - t.serap - t.silpa) <= 1 &&
      (!header || ['pagu', 'serap', 'silpa'].every(k => Math.abs(t[k] - header[k]) <= 1));
    set('cek', cocok ? 'Seimbang ✓' : 'Perlu dicek');
    all('barSerap').forEach(el => el.style.width = `${serap}%`);
    all('barSilpa').forEach(el => el.style.width = `${silpa}%`);
  }

  const warn = err => console.warn('Memakai angka bawaan:', err.message);
  loadRingkasan().then(loadBidang).catch(warn);
  loadPrognosisRingkas().catch(warn);
})();
