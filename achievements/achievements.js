const db = window.SCHOOL_SUPABASE;
let items = [];

function esc(value = '') {
  return String(value).replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
}

async function loadFallback() {
  try {
    const r = await fetch('../assets/default-data.json');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const data = await r.json();
    return {
      settings: data,
      achievements: (data.achievements || []).map((x, i) => ({
        ...x,
        id: x.id || `def-${i}`,
        image_url: x.img,
        description: x.description || '',
        created_at: new Date(Date.now() - i * 1000).toISOString()
      }))
    };
  } catch (_) {
    return { settings: { info: { nameTh: 'โรงเรียนวัดหนองแวงวิทยา' } }, achievements: [] };
  }
}

window.openAchModal = idx => {
  const x = items[idx];
  if (!x) return;
  const img = document.getElementById('ach-modal-img');
  const yr = document.getElementById('ach-modal-year');
  const title = document.getElementById('ach-modal-title');
  const desc = document.getElementById('ach-modal-desc');
  const modal = document.getElementById('ach-modal');
  if (img) img.src = x.image_url || x.img || '';
  if (yr) yr.textContent = `ปีการศึกษา ${x.year || '-'}`;
  if (title) title.textContent = x.title || '';
  if (desc) desc.textContent = x.description || 'ผลงานแห่งความภาคภูมิใจ โรงเรียนวัดหนองแวงวิทยา';
  if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); }
  if (window.lucide) lucide.createIcons();
};

async function init() {
  let settings, achievements;
  try {
    const fallback = await loadFallback();
    settings = fallback.settings;
    achievements = fallback.achievements;
    if (db) {
      const [s, a] = await Promise.all([
        db.from('site_settings').select('data').eq('id', 1).maybeSingle(),
        db.from('achievements').select('id,title,year,image_url,description,created_at').eq('published', true).order('created_at', { ascending: false })
      ]);
      if (s.data?.data) settings = { ...settings, ...s.data.data };
      if (Array.isArray(a.data) && a.data.length) achievements = a.data;
    }
  } catch (e) { console.error(e); }

  const nameEl = document.getElementById('school-name');
  if (nameEl) nameEl.textContent = settings?.info?.nameTh || 'โรงเรียนวัดหนองแวงวิทยา';
  const logo = settings?.branding?.logoUrl;
  if (logo) {
    const img = document.getElementById('site-logo');
    const icon = document.getElementById('site-logo-icon');
    if (img) { img.src = logo; img.classList.remove('hidden'); }
    if (icon) icon.classList.add('hidden');
  }

  items = achievements || [];
  const years = [...new Set(items.map(x => x.year).filter(Boolean))].sort((a, b) => String(b).localeCompare(String(a), 'th'));
  const stTotal = document.getElementById('ach-stat-total');
  const stYears = document.getElementById('ach-stat-years');
  const stLatest = document.getElementById('ach-stat-latest');
  if (stTotal) stTotal.textContent = items.length.toLocaleString('th-TH');
  if (stYears) stYears.textContent = years.length.toLocaleString('th-TH');
  if (stLatest) stLatest.textContent = years[0] || '—';

  buildYearFilter(years);
  render();
  if (window.lucide) lucide.createIcons();
}

function buildYearFilter(years) {
  const select = document.getElementById('year-filter');
  if (!select) return;
  years.forEach(y => select.insertAdjacentHTML('beforeend', `<option value="${esc(y)}">ปี ${esc(y)}</option>`));
}

function render() {
  const q = (document.getElementById('search')?.value || '').trim().toLowerCase();
  const year = document.getElementById('year-filter')?.value || 'all';
  const filtered = items
    .map((item, rawIdx) => ({ item, rawIdx }))
    .filter(({ item: x }) => (!q || (x.title || '').toLowerCase().includes(q) || (x.description || '').toLowerCase().includes(q)) && (year === 'all' || String(x.year) === year));

  const status = document.getElementById('status');
  const grid = document.getElementById('grid');
  if (!filtered.length) {
    grid.classList.add('hidden');
    status.classList.remove('hidden');
    status.textContent = 'ไม่พบผลงานที่ตรงกับเงื่อนไข';
    return;
  }
  status.classList.add('hidden');
  grid.classList.remove('hidden');

  grid.innerHTML = filtered.map(({ item: x, rawIdx }) => `
    <article onclick="openAchModal(${rawIdx})" class="bento bento-hover overflow-hidden group cursor-pointer flex flex-col">
      <div class="ach-thumb aspect-[4/3] bg-stone-100 overflow-hidden relative">
        <img src="${esc(x.image_url || x.img || '')}" alt="${esc(x.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy">
        <span class="font-num absolute top-3 right-3 bg-[#141413]/85 text-amber-300 border border-white/15 text-[11px] font-semibold px-3 py-1 rounded-full backdrop-blur-md">ปี ${esc(x.year || '-')}</span>
      </div>
      <div class="p-5 flex-1 flex flex-col justify-between">
        <div>
          <h3 class="font-display font-semibold text-stone-900 leading-snug group-hover:text-amber-700 transition-colors">${esc(x.title)}</h3>
          ${x.description ? `<p class="text-xs sm:text-sm text-stone-500 mt-2.5 leading-relaxed line-clamp-3">${esc(x.description)}</p>` : ''}
        </div>
        <div class="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-[11px] font-semibold text-stone-400 group-hover:text-stone-900 transition-colors">
          <span>ดูรายละเอียด</span>
          <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
        </div>
      </div>
    </article>
  `).join('');
  if (window.lucide) lucide.createIcons();
}

document.getElementById('search')?.addEventListener('input', render);
document.getElementById('year-filter')?.addEventListener('change', render);
init();
