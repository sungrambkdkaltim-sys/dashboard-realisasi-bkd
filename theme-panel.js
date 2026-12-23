// Panel "Tampilan": dark mode + template warna. Butuh tema.js, theme.css, dan toggleTheme() bawaan dashboard.
(() => {
  const root = document.documentElement;

  // CSS dibuat dari TEMA: tambah tema baru cukup satu baris di atas
  const warna = Object.entries(TEMA).slice(1).map(([id, [, , nav, aksen, lembut, sorot]]) =>
    `html:not(.dark)[data-tema="${id}"]{--ink:${nav};--accent:${aksen};--soft:${lembut};--lime:${sorot}}`).join('');
  const css = document.createElement('style');
  css.textContent = `@media screen{${warna}
    html:not(.dark)[data-tema] body>nav.no-print{background:var(--ink)}}
  #tampilan{margin:0 0 0 auto;width:min(400px,100%);height:100dvh;max-height:none;border:0;padding:20px;overflow:auto;background:var(--card);color:var(--text)}
  #tampilan::backdrop{background:#0008}
  #tampilan .baris{display:flex;justify-content:space-between;align-items:center;gap:12px}
  #tampilan .grid-tema{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}
  #tampilan .kartu{text-align:left;border:1px solid var(--line);border-radius:14px;padding:10px}
  #tampilan .kartu[aria-pressed="true"]{border:2px solid var(--accent);padding:9px}
  #tampilan .contoh{display:block;border-radius:8px;overflow:hidden;margin-bottom:8px;font-size:11px}
  #tampilan .contoh span{display:block;padding:6px 8px}
  #tampilan small{display:block;color:var(--muted)}
  @media print{#tampilan{display:none}}`;
  document.head.append(css);

  const panel = document.createElement('dialog'); // Esc & fokus ditangani browser
  panel.id = 'tampilan';
  panel.setAttribute('aria-label', 'Pengaturan tampilan');
  panel.innerHTML = `
    <div class="baris"><div><b>Tampilan</b><small>Preferensi disimpan di perangkat ini.</small></div>
      <button data-tutup aria-label="Tutup" class="text-2xl px-2">&times;</button></div>
    <label class="baris my-5 cursor-pointer"><span><b>Mode gelap</b><small>Template warna berlaku saat mode terang.</small></span>
      <input type="checkbox" data-gelap class="w-5 h-5"></label>
    <b>Template warna</b>
    <div class="grid-tema">${Object.entries(TEMA).map(([id, [nama, ket, nav, aksen, lembut]]) => `
      <button type="button" class="kartu" data-id="${id}">
        <span class="contoh" aria-hidden="true"><span style="background:${nav};color:#fff">${nama}</span>
          <span style="background:${lembut};color:${aksen};font-weight:700">Aktif</span></span>
        <b class="text-sm">${nama}</b><small class="text-xs">${ket}</small>
      </button>`).join('')}</div>`;
  document.body.append(panel);

  function pakai(id) {
    if (!TEMA[id]) id = 'default';
    if (id === 'default') delete root.dataset.tema; else root.dataset.tema = id;
    panel.querySelectorAll('.kartu').forEach(k => k.setAttribute('aria-pressed', k.dataset.id === id));
    try { localStorage.setItem(TEMA_KEY, id); } catch {}
  }

  const gelap = panel.querySelector('[data-gelap]');
  gelap.onchange = () => toggleTheme(); // logika lama: simpan preferensi + warna grafik
  panel.onclick = e => {
    const kartu = e.target.closest('.kartu');
    if (kartu) {
      if (root.classList.contains('dark')) gelap.click(); // pilih warna = pindah ke mode terang
      pakai(kartu.dataset.id);
    } else if (e.clientX && e.clientX < panel.getBoundingClientRect().left || e.target.closest('[data-tutup]')) panel.close();
  };

  // Tombol bulan/matahari di navbar diganti fungsinya menjadi pembuka panel
  const tombol = document.querySelector('[onclick="toggleTheme()"]');
  tombol.removeAttribute('onclick');
  tombol.title = 'Tampilan';
  tombol.innerHTML = '<i class="fas fa-palette"></i><i id="theme-icon" style="display:none"></i>'; // #theme-icon masih dipakai toggleTheme
  tombol.onclick = () => { gelap.checked = root.classList.contains('dark'); panel.showModal(); };

  let simpan; try { simpan = localStorage.getItem(TEMA_KEY); } catch {}
  pakai(simpan);
})();
