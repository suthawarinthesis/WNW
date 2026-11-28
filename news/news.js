(() => {
  const { esc, loadSiteSettings, renderSubwebNav, renderSubwebFooter, applyBranding, getUpcomingHolyDays, initSpotlightAndReveal } = window.WNWShared;

  let allNews = [];
  let activeCat = 'all';

  function renderNewsGrid() {
    const q = (document.getElementById('news-search')?.value || '').trim().toLowerCase();
    const filterBar = document.getElementById('news-filter-bar');
    const grid = document.getElementById('news-grid');
    const empty = document.getElementById('news-empty');

    const cats = ['all', ...new Set(allNews.map(n => n.type || 'ข่าวสาร'))];
    filterBar.innerHTML = cats.map(c => `
      <button type="button" onclick="setNewsCat('${esc(c)}')" class="px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${c === activeCat
        ? 'bg-stone-900 text-white'
        : 'bg-stone-100 text-stone-600 hover:text-orange-600'}">${c === 'all' ? 'ทั้งหมด' : esc(c)}</button>
    `).join('');

    const filtered = allNews.filter(item => {
      const catOk = activeCat === 'all' || (item.type || 'ข่าวสาร') === activeCat;
      const searchOk = !q || `${item.title} ${item.summary} ${item.type}`.toLowerCase().includes(q);
      return catOk && searchOk;
    });

    if (!filtered.length) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }
    empty.classList.add('hidden');

    grid.innerHTML = filtered.map(item => {
      const idx = allNews.indexOf(item);
      const imgHtml = item.image
        ? `<img src="${esc(item.image)}" alt="${esc(item.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy">`
        : `<div class="w-full h-full bg-orange-50 flex items-center justify-center text-orange-300"><i data-lucide="newspaper" class="w-10 h-10"></i></div>`;
      return `
        <article onclick="openNewsModal(${idx})" class="bento-card group cursor-pointer flex flex-col">
          <div class="aspect-[16/10] bg-stone-100 overflow-hidden relative">
            ${imgHtml}
            <span class="absolute top-3 left-3 text-[11px] font-bold px-2.5 py-1 rounded-full ${esc(item.typeColor || 'bg-orange-100 text-orange-700')}">${esc(item.type || 'ข่าวสาร')}</span>
          </div>
          <div class="p-5 flex-1 flex flex-col justify-between">
            <div>
              <p class="text-[11px] text-stone-400 font-semibold mb-1.5">${esc(item.date || '')} ${esc(item.monthYear || '')}</p>
              <h3 class="font-display font-bold text-stone-900 text-base leading-snug line-clamp-2 group-hover:text-orange-600 transition-colors">${esc(item.title)}</h3>
              ${item.summary ? `<p class="text-xs sm:text-sm text-stone-500 mt-2 line-clamp-3">${esc(item.summary)}</p>` : ''}
            </div>
            <span class="mt-4 pt-3 border-t border-stone-100 text-xs font-bold text-orange-600 inline-flex items-center gap-1">อ่านรายละเอียด <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i></span>
          </div>
        </article>`;
    }).join('');
    if (window.lucide) lucide.createIcons();
  }

  window.setNewsCat = cat => { activeCat = cat; renderNewsGrid(); };

  window.openNewsModal = idx => {
    const item = allNews[idx];
    if (!item) return;
    document.getElementById('news-modal-img').src = item.image || '';
    document.getElementById('news-modal-badge').textContent = item.type || 'ข่าวสาร';
    document.getElementById('news-modal-date').textContent = `${item.date || ''} ${item.monthYear || ''}`.trim();
    document.getElementById('news-modal-title').textContent = item.title || '';
    document.getElementById('news-modal-summary').textContent = item.summary || '';
    const link = document.getElementById('news-modal-link');
    if (item.url) { link.href = item.url; link.classList.remove('hidden'); } else link.classList.add('hidden');
    const modal = document.getElementById('news-reader-modal');
    modal.classList.remove('hidden'); modal.classList.add('flex');
    document.body.style.overflow = 'hidden';
    if (window.lucide) lucide.createIcons();
  };

  window.closeNewsModal = () => {
    const modal = document.getElementById('news-reader-modal');
    modal?.classList.add('hidden'); modal?.classList.remove('flex');
    document.body.style.overflow = '';
  };

  document.addEventListener('DOMContentLoaded', async () => {
    renderSubwebNav('news', '..');
    renderSubwebFooter('..');
    initSpotlightAndReveal();

    const data = await loadSiteSettings('..');
    applyBranding(data);

    allNews = (data.news || []).filter(n => n.published !== false);

    if (window.SCHOOL_SUPABASE) {
      try {
        const { data: rows, error } = await window.SCHOOL_SUPABASE
          .from('news')
          .select('id,title,summary,image_url,category,category_color,date_text,month_year,url,sort_order,created_at')
          .eq('published', true)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: false });
        if (!error && Array.isArray(rows)) {
          allNews = rows.map(item => ({
            id: item.id, title: item.title || '', summary: item.summary || '', image: item.image_url || '',
            type: item.category || 'ข่าวสาร', typeColor: item.category_color || 'bg-orange-100 text-orange-700',
            date: item.date_text || '', monthYear: item.month_year || '', url: item.url || ''
          }));
        }
      } catch (err) {
        console.warn('News Supabase fallback:', err);
      }
    }

    document.getElementById('news-search')?.addEventListener('input', renderNewsGrid);
    renderNewsGrid();

    // Events
    const events = (data.events || []).filter(e => e.published !== false && !/กีฬาสี|แสด-ขาว\s*เกมส์/i.test(String(e.title || '')));
    document.getElementById('events-list').innerHTML = events.length
      ? events.map(ev => `
          <div class="flex items-center justify-between gap-3 p-4 rounded-2xl bg-stone-50 border border-stone-200/70">
            <div>
              <p class="text-xs font-bold text-orange-600">${esc(ev.date)}</p>
              <p class="font-display font-bold text-stone-900 text-sm sm:text-base mt-0.5">${esc(ev.title)}</p>
            </div>
            <span class="text-xs font-medium text-stone-500 bg-white px-3 py-1 rounded-full border border-stone-200 shrink-0">${esc(ev.time || 'ตลอดวัน')}</span>
          </div>`).join('')
      : '<p class="text-sm text-stone-400">ยังไม่มีรายการกิจกรรม</p>';

    // Holy Days
    const holydays = getUpcomingHolyDays(60);
    document.getElementById('holydays-list').innerHTML = holydays.map(h => `
      <div class="p-3.5 rounded-2xl border ${h.isToday ? 'bg-amber-100 border-amber-300' : 'bg-white border-stone-200/70'}">
        <p class="text-xs font-bold text-amber-700">${esc(h.phaseName)} ${h.isToday ? '• วันนี้' : ''}</p>
        <p class="text-sm font-semibold text-stone-800 mt-0.5">${esc(h.thDate)}</p>
      </div>
    `).join('');

    // Documents
    const docs = (data.documents || []).filter(d => d.published !== false);
    document.getElementById('documents-list').innerHTML = docs.length
      ? docs.map(doc => `
          <${doc.url ? 'a' : 'div'} ${doc.url ? `href="${esc(doc.url)}" target="_blank" rel="noopener"` : ''} class="flex items-center justify-between p-3.5 rounded-2xl bg-stone-50 hover:bg-orange-50 border border-stone-200/70 transition-colors group">
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 group-hover:bg-rose-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors"><i data-lucide="file-text" class="w-5 h-5"></i></span>
              <div class="min-w-0">
                <p class="text-sm font-bold text-stone-800 truncate">${esc(doc.title)}</p>
                <p class="text-xs text-stone-500">${esc(doc.type || 'PDF')}${doc.size ? ' • ' + esc(doc.size) : ''}</p>
              </div>
            </div>
            <i data-lucide="download" class="w-4 h-4 text-stone-400 group-hover:text-orange-600 shrink-0 ml-2"></i>
          </${doc.url ? 'a' : 'div'}>`).join('')
      : '<p class="text-sm text-stone-400">ยังไม่มีเอกสารดาวน์โหลด</p>';

    // Facebook
    const fbUrl = data.social?.facebook || '';
    document.getElementById('fb-page-link').href = fbUrl || '#';
    if (fbUrl) {
      document.getElementById('fb-iframe').src = `https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(fbUrl)}&tabs=timeline&width=640&height=360&small_header=false&adapt_container_width=true&hide_cover=false&show_facepile=true&appId`;
    }

    document.addEventListener('keydown', e => { if (e.key === 'Escape') window.closeNewsModal(); });
    if (window.lucide) lucide.createIcons();
  });
})();
