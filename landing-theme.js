// Landing page mengikuti warna yang dipilih di dashboard. Butuh tema.js.
(() => {
  const root = document.documentElement;
  const gelap = (warna, persen) => `color-mix(in srgb, ${warna} ${persen}%, #000)`;

  const css = document.createElement('style');
  css.textContent = Object.entries(TEMA).slice(1).map(([id, [, , nav, , , sorot]]) => `
    html[data-tema="${id}"]{--lime:${sorot};--lime-hover:color-mix(in srgb,${sorot} 80%,#fff);
      --lime-soft:color-mix(in srgb,${sorot} 14%,transparent);
      --bg-dark:${gelap(nav, 35)};--bg-card:${gelap(nav, 55)};--bg-card-2:${gelap(nav, 70)}}`).join('') + `
    /* Warna yang di index.html masih ditulis langsung */
    html[data-tema] :is(.navbar-pill,.module-preview){background:var(--bg-dark)}
    html[data-tema] :is(.modules-box,.flow-card,.cta-bar){background:var(--bg-card)}
    html[data-tema] .mini-action-card.dark{background:var(--bg-card-2)}
    html[data-tema] .dark-zone{background:var(--bg-dark)}
    html[data-tema] :is(.module-pill:hover,.module-pill.active,.flow-step,.preview-badge){background:var(--lime-soft)}
    html[data-tema] .marquee-dot{color:var(--bg-card-2)}
    html[data-tema] .hero-tag-dot{background:var(--lime)}
    /* Sisa sorot lime yang ditulis sebagai rgba */
    html[data-tema] .chart-bar:not(.peak){background:color-mix(in srgb,var(--lime) 45%,transparent)}
    html[data-tema] .chart-bar-wrap:hover .chart-bar{background:var(--lime)}
    html[data-tema] .chart-bar.peak{box-shadow:0 0 14px var(--lime-soft)}
    html[data-tema] :is(.preview-badge,.collage-sync-pill,.flow-card:hover){border-color:var(--lime)}
    html[data-tema] .cta-model-glow{background:radial-gradient(circle,var(--lime-soft),transparent 68%)}
    html[data-tema] .unit-row:hover{box-shadow:0 20px 44px var(--lime-soft)}`;
  document.head.append(css);

  function pakai() {
    let id; try { id = localStorage.getItem(TEMA_KEY); } catch {}
    if (TEMA[id] && id !== 'default') root.dataset.tema = id; else delete root.dataset.tema;
  }
  pakai();
  addEventListener('storage', pakai); // ikut berubah langsung bila dashboard diubah di tab lain
})();
