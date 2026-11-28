(() => {
  const { esc, loadSiteSettings, renderSubwebNav, renderSubwebFooter, applyBranding, initSpotlightAndReveal } = window.WNWShared;

  function parseMins(str) {
    const m = String(str || '').match(/(\d{1,2})[:.](\d{2})/);
    return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : -1;
  }

  function renderRoutines(routines) {
    const list = (routines || []).filter(r => r.published !== false);
    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    let activeIdx = -1;
    list.forEach((r, idx) => {
      const m = parseMins(r.time);
      if (m >= 0 && nowMins >= m) activeIdx = idx;
    });
    if (activeIdx === -1 && list.length) activeIdx = list.length - 1;

    const nowEl = document.getElementById('live-routine-now');
    if (nowEl && list[activeIdx]) nowEl.textContent = `${list[activeIdx].time} • ${list[activeIdx].task}`;

    const container = document.getElementById('routine-container');
    container.innerHTML = list.map((r, idx) => {
      const active = idx === activeIdx;
      return `
        <div class="rounded-2xl p-4 border transition-all ${active
          ? 'bg-gradient-to-br from-orange-600 to-amber-500 text-white border-transparent shadow-lg'
          : 'bg-stone-50 text-stone-800 border-stone-200/70'}">
          <div class="flex items-center justify-between mb-3">
            <span class="w-9 h-9 rounded-xl flex items-center justify-center ${active ? 'bg-white/20 text-white' : 'bg-white text-orange-600 shadow-xs'}">
              <i data-lucide="${esc(r.icon || 'clock')}" class="w-4 h-4"></i>
            </span>
            ${active ? '<span class="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full">ขณะนี้</span>' : ''}
          </div>
          <p class="font-num text-sm font-extrabold ${active ? 'text-amber-100' : 'text-orange-600'}">${esc(r.time)}</p>
          <p class="text-sm font-semibold mt-1 leading-snug">${esc(r.task)}</p>
        </div>`;
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', async () => {
    renderSubwebNav('about', '..');
    renderSubwebFooter('..');
    initSpotlightAndReveal();

    const sliderInput = document.getElementById('ba-slider-input');
    const sliderBox = document.getElementById('ba-slider-box');
    const sliderBtn = document.getElementById('ba-slider-btn');
    sliderInput?.addEventListener('input', e => {
      const v = e.target.value;
      sliderBox?.style.setProperty('--pos', `${v}%`);
      if (sliderBtn) sliderBtn.style.left = `${v}%`;
    });

    const data = await loadSiteSettings('..');
    applyBranding(data);

    const h = data.history || {};
    document.getElementById('history-p1').textContent = h.paragraph1 || '';
    document.getElementById('history-p2').textContent = h.paragraph2 || '';
    document.getElementById('history-vision').textContent = h.vision || '';
    document.getElementById('history-img-old').src = h.oldImage || '';
    document.getElementById('history-img-new').src = h.newImage || '';

    document.getElementById('curriculums-container').innerHTML = (data.curriculums || []).filter(c => c.published !== false).map(c => `
      <div class="bento-card p-6 flex gap-4 items-start flex-1">
        <span class="w-12 h-12 rounded-2xl ${esc(c.color || 'bg-amber-100 text-amber-700')} flex items-center justify-center shrink-0">
          <i data-lucide="${esc(c.icon || 'book')}" class="w-6 h-6"></i>
        </span>
        <div>
          <h3 class="font-display text-lg font-bold text-stone-900">${esc(c.title)}</h3>
          <p class="text-xs font-semibold text-orange-600 mb-2">${esc(c.subtitle)}</p>
          <p class="text-sm text-stone-600 leading-relaxed">${esc(c.desc)}</p>
        </div>
      </div>
    `).join('');

    const barHtml = (items, barClass, textClass) => (items || []).filter(s => s.published !== false).map(s => `
      <div>
        <div class="flex justify-between text-sm mb-1.5">
          <span class="font-medium text-stone-700">${esc(s.name)}</span>
          <span class="font-num font-bold ${textClass}">${Number(s.passRate || 0)}%</span>
        </div>
        <div class="w-full bg-stone-100 rounded-full h-2.5 overflow-hidden">
          <div class="${barClass} h-2.5 rounded-full" style="width:${Math.min(100, Number(s.passRate || 0))}%"></div>
        </div>
      </div>
    `).join('');

    document.getElementById('naktham-stats-container').innerHTML = barHtml(data.examStats?.naktham, 'bg-gradient-to-r from-amber-400 to-amber-500', 'text-amber-700');
    document.getElementById('pali-stats-container').innerHTML = barHtml(data.examStats?.pali, 'bg-gradient-to-r from-orange-500 to-orange-600', 'text-orange-600');

    renderRoutines(data.routines || []);

    document.getElementById('about-address').textContent = data.info?.address || '';
    document.getElementById('about-map-link').href = data.map?.linkUrl || '#';
    document.getElementById('about-map-iframe').src = data.map?.embedIframe || '';

    if (window.lucide) lucide.createIcons();
  });
})();
