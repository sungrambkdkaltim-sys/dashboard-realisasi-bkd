// Tab Perbandingan Pagu & Realisasi per tahun, langsung dari Apps Script.
// Butuh: shared.js, fetchWithRetry + buildScriptUrl (dashboard.html), TAHUN_TERSEDIA, Chart.js, SheetJS.
(() => {
  const TAHUN = [...TAHUN_TERSEDIA].sort();   // daftar tahun diatur di dashboard.html
  const LEVEL = ['Total', 'Unit', 'Program', 'Kegiatan', 'Sub Kegiatan', 'Rincian'];
  const WARNA = ['bg-orange-100 font-bold', 'bg-gray-200 font-bold', 'bg-indigo-100 font-bold',
                 'bg-cyan-100 font-semibold', 'bg-emerald-50 font-semibold', 'bg-white'];

  const el = id => document.getElementById(id);
  const fmt = v => Math.round(v).toLocaleString('id-ID');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pct = (a, b) => b ? (a / b * 100).toFixed(2) + '%' : '-';
  let ada = [], akar = null, tampil = [], chart = null, sedang = false;

  const tingkat = k => k === '5.03' ? 0 : k.startsWith('5.03.0.00') ? 1
    : !k.startsWith('5.03') ? 5 : k.length === 7 ? 2 : k.length === 12 ? 3 : 4;

  // Samakan format lama & baru: 5.1.02.01.01.0026 -> 5.1.02.01.001.00026
  const normal = k => k.split('.').map((s, i) => tingkat(k) === 5 && i === 4 ? s.padStart(3, '0')
    : tingkat(k) === 5 && i === 5 ? s.padStart(5, '0') : s).join('.');

  // ---------- 1. Pilih bulan acuan tiap tahun ----------
  async function ambilTahun(tahun) {
    const raw = await fetchWithRetry(buildScriptUrl({ tahun }));
    const rows = Array.isArray(raw) ? raw : raw.data;
    if (!Array.isArray(rows)) throw new Error(raw.error || 'Data tidak sesuai');
    const get = (r, n) => r[Object.keys(r).find(k => k.trim().toLowerCase() === n)];
    const bln = r => String(get(r, 'bulan') || '').trim();
    const kini = new Date().getFullYear(), t = Number(tahun);
    const terisi = rows.filter(r => parseNumber(get(r, 'realisasi')) > 0);

    let row;
    if (t === kini) row = rows.filter(r => bln(r).split('-')[0] === getNamaBulanSekarang()).at(-1) || terisi.at(-1);
    else if (t < kini) row = rows.filter(r => parseNumber(get(r, 'pagu')) > 0).at(-1); // bulan terakhir
    else row = rows.find(r => parseNumber(get(r, 'pagu')) > 0);                        // tahun belum jalan
    if (!row) throw new Error('Master_Realisasi belum terisi');

    const sheet = await fetchWithRetry(buildScriptUrl({ tahun, bulan: bln(row) }));
    if (!Array.isArray(sheet)) throw new Error(sheet.error || `Sheet ${bln(row)} tidak ditemukan`);
    return { tahun, bulan: bln(row), sheet,
             master: { pagu: parseNumber(get(row, 'pagu')), real: parseNumber(get(row, 'realisasi')) } };
  }

  // ---------- 2. Gabungkan semua tahun jadi satu pohon (kode sama di unit beda tetap terpisah) ----------
  function susun(list) {
    const root = { anak: new Map() };
    list.forEach((th, y) => {
      const jalur = [root];
      th.sheet.slice(3).forEach(r => {
        const asli = String(r[0] || '').trim();
        if (!asli) return;
        const level = tingkat(asli), kode = normal(asli);
        let induk = root;
        for (let l = Math.min(level, jalur.length) - 1; l >= 0; l--) if (jalur[l]) { induk = jalur[l]; break; }
        let node = induk.anak.get(kode);
        if (!node) {
          node = { kode, level, uraian: '', induk, anak: new Map(), pagu: list.map(() => 0), real: list.map(() => 0) };
          induk.anak.set(kode, node);
        }
        node.uraian = String(r[1] || '').trim();   // nama dari tahun terbaru yang diproses
        node.pagu[y] += parseNumber(r[2]);         // rekening ganda dijumlahkan
        node.real[y] += parseNumber(r[3]);
        if (level < 5) { jalur.length = level; jalur[level] = node; }
      });
    });
    return root;
  }

  const ratakan = n => [...n.anak.values()].sort((a, b) => a.kode.localeCompare(b.kode))
    .flatMap(c => [c, ...ratakan(c)]);

  // ---------- 3. Tampilan ----------
  function baris() {                                   // filter level + pencarian (dengan induknya)
    const q = el('cmp-cari').value.trim().toLowerCase(), maks = Number(el('cmp-level').value);
    let list = ratakan(akar);
    if (q) {
      const set = new Set();
      list.filter(n => `${n.kode} ${n.uraian}`.toLowerCase().includes(q))
          .forEach(n => { for (let x = n; x !== akar; x = x.induk) set.add(x); });
      list = list.filter(n => set.has(n));
    }
    return list.filter(n => n.level <= maks);
  }

  function kolom() {
    const a = Number(el('cmp-a').value), b = Number(el('cmp-b').value);
    return {
      judul: ['Kode Rekening', 'Uraian',
        ...ada.flatMap(t => [`Pagu ${t.tahun}`, `Realisasi ${t.tahun}`, `% ${t.tahun}`]),
        `Δ Pagu ${ada[a].tahun}→${ada[b].tahun}`, `Δ Realisasi ${ada[a].tahun}→${ada[b].tahun}`],
      nilai: n => [n.kode, n.uraian, ...ada.flatMap((_, y) => [n.pagu[y], n.real[y], pct(n.real[y], n.pagu[y])]),
        n.pagu[b] - n.pagu[a], n.real[b] - n.real[a]]
    };
  }

  function render() {
    const k = kolom(), td = 'p-1.5 border border-slate-300';
    tampil = baris();
    el('cmp-head').innerHTML = `<tr class="bg-blue-200 font-bold">${k.judul.map(h => `<th class="${td}">${h}</th>`).join('')}</tr>`;
    el('cmp-body').innerHTML = tampil.map(n => `<tr class="${WARNA[n.level]}">${k.nilai(n).map((v, i) =>
      i === 1 ? `<td class="${td}" style="min-width:16rem;padding-left:${n.level * 10 + 6}px">${esc(v)}</td>`
              : `<td class="${td} whitespace-nowrap ${i ? 'text-right' : ''}">${typeof v === 'number' ? fmt(v) : esc(v)}</td>`
    ).join('')}</tr>`).join('');
  }

  function grafik() {
    const set = (label, key, color) => ({ label, data: ada.map(t => t.master[key] / 1e9), backgroundColor: color });
    chart?.destroy();
    chart = new Chart(el('cmp-chart'), {
      type: 'bar',
      data: { labels: ada.map(t => `${t.tahun} (${t.bulan})`), datasets: [set('Pagu', 'pagu', '#94a3b8'), set('Realisasi', 'real', '#10b981')] },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }

  // Peringatan: tahun gagal dimuat, atau total sheet ≠ Master_Realisasi
  function cek(gagal) {
    const pesan = gagal.slice();
    ada.forEach((t, y) => {
      const total = akar.anak.get('5.03');
      if (!total || Math.abs(total.pagu[y] - t.master.pagu) > 1 || Math.abs(total.real[y] - t.master.real) > 1)
        pesan.push(`${t.tahun}: total sheet ${t.bulan} berbeda dengan Master_Realisasi.`);
    });
    el('cmp-info').textContent = pesan.join(' ');
  }

  function unduh() {
    const k = kolom(), wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([k.judul, ...tampil.map(k.nilai)]), 'Perbandingan');
    XLSX.writeFile(wb, `Perbandingan_Pagu_Realisasi_${ada.map(t => t.tahun).join('-')}.xlsx`);
  }

  function pasang(gagal) {
    const input = 'border border-slate-300 rounded-lg text-sm p-2';
    const opsi = (list, pilih) => list.map((t, i) => `<option value="${i}" ${i === pilih ? 'selected' : ''}>${t}</option>`).join('');
    const thn = ada.map(t => t.tahun), kini = String(new Date().getFullYear());
    const b = thn.includes(kini) ? thn.indexOf(kini) : thn.length - 1;   // default: tahun lalu -> tahun berjalan
    el('tab-perbandingan').innerHTML = `
      <h3 class="text-xl font-bold text-slate-700 mb-3">Perbandingan Pagu &amp; Realisasi <span class="text-xs font-normal">(grafik: Miliar Rupiah)</span></h3>
      <p id="cmp-info" class="text-xs text-amber-600 mb-3"></p>
      <div class="h-64 relative mb-6"><canvas id="cmp-chart"></canvas></div>
      <div class="flex flex-wrap items-center gap-2 mb-4 no-print">
        <select id="cmp-a" class="${input}" aria-label="Tahun pembanding">${opsi(thn, Math.max(b - 1, 0))}</select>
        <span class="text-sm">ke</span>
        <select id="cmp-b" class="${input}" aria-label="Tahun dibandingkan">${opsi(thn, b)}</select>
        <select id="cmp-level" class="${input}" aria-label="Tingkat rincian">${opsi(LEVEL.map(l => 's.d. ' + l), 3)}</select>
        <input id="cmp-cari" type="text" placeholder="Cari kode / uraian..." class="${input} flex-grow">
        <button id="cmp-unduh" class="bg-emerald-600 text-white text-sm rounded-lg px-4 py-2">Unduh Excel</button>
      </div>
      <div class="overflow-auto" style="max-height:70vh">
        <table class="w-full text-xs border-collapse"><thead id="cmp-head" class="sticky top-0"></thead><tbody id="cmp-body"></tbody></table>
      </div>`;
    ['cmp-a', 'cmp-b', 'cmp-level'].forEach(id => el(id).onchange = render);
    el('cmp-cari').oninput = () => { if (el('cmp-cari').value) el('cmp-level').value = 5; render(); };
    el('cmp-unduh').onclick = unduh;
    cek(gagal); render(); grafik();
  }

  async function muat() {
    if (akar || sedang) return;
    sedang = true;
    el('tab-perbandingan').innerHTML = '<p class="text-sm py-8 text-center">Memuat data semua tahun...</p>';
    try {
      const hasil = await Promise.allSettled(TAHUN.map(ambilTahun));   // paralel
      ada = hasil.filter(h => h.status === 'fulfilled').map(h => h.value);
      const gagal = hasil.flatMap((h, i) => h.status === 'rejected' ? [`${TAHUN[i]} tidak dimuat: ${h.reason.message}.`] : []);
      if (!ada.length) throw new Error(gagal.join(' '));
      akar = susun(ada);
      pasang(gagal);
    } catch (err) {
      el('tab-perbandingan').innerHTML = `<p class="text-rose-500 text-sm">Gagal memuat: ${esc(err.message)} Klik tab lagi untuk mencoba ulang.</p>`;
    } finally { sedang = false; }
  }

  el('btn-perbandingan').addEventListener('click', muat);
  if (!el('tab-perbandingan').classList.contains('hidden')) muat(); // dibuka lewat ?tab=perbandingan
})();
