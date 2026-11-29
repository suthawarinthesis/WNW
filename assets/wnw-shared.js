/* ==========================================================================
   WNW Shared Brand Shell & Utilities (Used by Subwebs: /personnel, /about, /news, /achievements)
   ========================================================================== */

window.WNWShared = (() => {
  function esc(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function deepMerge(target, source) {
    if (!source || typeof source !== 'object') return target;
    Object.keys(source).forEach(key => {
      const value = source[key];
      if (Array.isArray(value)) target[key] = value;
      else if (value && typeof value === 'object') {
        if (!target[key] || typeof target[key] !== 'object' || Array.isArray(target[key])) target[key] = {};
        deepMerge(target[key], value);
      } else target[key] = value;
    });
    return target;
  }

  async function fetchDefaultJson(basePath = '..') {
    try {
      const res = await fetch(`${basePath}/assets/default-data.json`, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch (_) {
      return {
        branding: { logoUrl: '' },
        info: {
          nameTh: 'โรงเรียนวัดหนองแวงวิทยา',
          nameEn: 'Wat Nongwang Wittaya School',
          phone: '043-123-4567',
          email: 'info@nongwang.ac.th',
          address: 'วัดหนองแวง พระอารามหลวง จังหวัดขอนแก่น'
        },
        history: {},
        examStats: { naktham: [], pali: [] },
        curriculums: [],
        routines: [],
        news: [],
        events: [],
        documents: [],
        executives: [],
        teachers: [],
        specialTeachers: [],
        social: {},
        map: {}
      };
    }
  }

  async function loadSiteSettings(basePath = '..') {
    const data = await fetchDefaultJson(basePath);
    const db = window.SCHOOL_SUPABASE;
    if (!db) return data;
    try {
      const { data: row } = await Promise.race([
        db.from('site_settings').select('data').eq('id', 1).maybeSingle(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000))
      ]);
      if (row?.data) deepMerge(data, row.data);
    } catch (err) {
      console.warn('Subweb site_settings fallback:', err?.message || err);
    }
    return data;
  }

  function renderSubwebNav(activeKey, basePath = '..') {
    const mount = document.getElementById('wnw-subweb-nav');
    if (!mount) return;
    const links = [
      { key: 'home', label: 'หน้าหลัก', href: `${basePath}/index.html` },
      { key: 'about', label: 'เกี่ยวกับ & วิชาการ', href: `${basePath}/about/index.html` },
      { key: 'personnel', label: 'บุคลากร', href: `${basePath}/personnel/index.html` },
      { key: 'news', label: 'ข่าว & ปฏิทิน', href: `${basePath}/news/index.html` },
      { key: 'achievements', label: 'ผลงาน', href: `${basePath}/achievements/index.html` },
      { key: 'alumni', label: 'ศิษย์เก่า', href: `${basePath}/alumni/index.html` },
      { key: 'donation', label: 'ร่วมทำบุญ', href: `${basePath}/donation/index.html` }
    ];

    mount.innerHTML = `
      <header class="sticky top-0 z-50 px-3 sm:px-6 pt-3 pb-2 bg-[#fbf9f5]/85 backdrop-blur-xl border-b border-stone-200/70">
        <nav class="max-w-7xl mx-auto flex items-center justify-between gap-3 h-14">
          <a href="${basePath}/index.html" class="flex items-center gap-2.5 min-w-0 group">
            <div id="subnav-logo-frame" class="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center overflow-hidden shadow-sm shrink-0">
              <img id="subnav-logo-img" src="" alt="โลโก้โรงเรียน" class="w-full h-full object-contain hidden">
              <i id="subnav-logo-icon" data-lucide="book-open" class="w-5 h-5"></i>
            </div>
            <div class="min-w-0">
              <span id="subnav-school-th" class="font-display block text-sm sm:text-base font-bold text-stone-900 leading-tight truncate">โรงเรียนวัดหนองแวงวิทยา</span>
              <span id="subnav-school-en" class="block text-[11px] font-medium text-orange-600 truncate">Wat Nongwang Wittaya School</span>
            </div>
          </a>

          <div class="hidden lg:flex items-center gap-1 bg-white/90 border border-stone-200/80 rounded-full p-1 shadow-xs">
            ${links.map(l => `
              <a href="${l.href}" class="px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${l.key === activeKey
                ? 'bg-stone-900 text-white shadow-xs'
                : 'text-stone-600 hover:text-orange-600 hover:bg-orange-50'}">${l.label}</a>
            `).join('')}
          </div>

          <div class="flex items-center gap-2">
            <a href="${basePath}/student-portal/index.html" class="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-sky-50 border border-stone-200 text-xs font-semibold text-stone-700 hover:text-sky-700 transition-colors">
              <i data-lucide="school" class="w-3.5 h-3.5 text-sky-600"></i> Portal
            </a>
            <a href="${basePath}/admission/index.html" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-700 hover:to-amber-600 text-white text-xs font-semibold shadow-sm transition-all">
              <i data-lucide="graduation-cap" class="w-3.5 h-3.5"></i> สมัครเรียน
            </a>
            <button type="button" id="subnav-mobile-btn" class="lg:hidden w-9 h-9 rounded-full bg-white border border-stone-200 text-stone-700 flex items-center justify-center" aria-label="เมนู">
              <i data-lucide="menu" class="w-4 h-4"></i>
            </button>
          </div>
        </nav>

        <div id="subnav-mobile-drawer" class="hidden lg:hidden max-w-7xl mx-auto mt-2 pb-3 pt-2 border-t border-stone-200/70">
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            ${links.map(l => `
              <a href="${l.href}" class="px-3 py-2.5 rounded-xl text-xs font-semibold text-center ${l.key === activeKey
                ? 'bg-stone-900 text-white'
                : 'bg-white text-stone-700 border border-stone-200/70'}">${l.label}</a>
            `).join('')}
            <a href="${basePath}/student-portal/index.html" class="px-3 py-2.5 rounded-xl text-xs font-semibold text-center bg-sky-50 text-sky-700 border border-sky-200/70">Student Portal</a>
          </div>
        </div>
      </header>
    `;

    const btn = document.getElementById('subnav-mobile-btn');
    const drawer = document.getElementById('subnav-mobile-drawer');
    if (btn && drawer) btn.onclick = () => drawer.classList.toggle('hidden');

    mountAccessibilityAndMobileDock(activeKey, basePath);
  }

  function applySavedPrefs() {
    try {
      const fs = localStorage.getItem('wnw_font_scale');
      if (['sm', 'md', 'lg'].includes(fs)) document.documentElement.setAttribute('data-font-scale', fs);
      const rm = localStorage.getItem('wnw_read_mode');
      if (['light', 'sepia'].includes(rm)) document.documentElement.setAttribute('data-read-mode', rm);
    } catch (_) {}
  }

  function mountAccessibilityAndMobileDock(activeKey, basePath = '..') {
    applySavedPrefs();
    if (!document.getElementById('wnw-subweb-a11y-wrap')) {
      const wrap = document.createElement('div');
      wrap.id = 'wnw-subweb-a11y-wrap';
      wrap.className = 'fixed bottom-[82px] lg:bottom-6 right-3.5 sm:right-6 z-[85] flex flex-col items-end gap-2';
      wrap.innerHTML = `
        <div id="wnw-sub-a11y-panel" class="hidden w-60 bg-white/95 backdrop-blur-2xl rounded-3xl border border-stone-200 shadow-2xl p-4">
          <div class="flex items-center justify-between mb-2.5">
            <p class="font-display font-bold text-xs text-stone-800">ขนาดตัวอักษร & การอ่าน</p>
            <button type="button" id="wnw-sub-a11y-close" class="w-6 h-6 rounded-full bg-stone-100 text-stone-500 flex items-center justify-center text-xs">✕</button>
          </div>
          <div class="grid grid-cols-3 gap-1.5 mb-2.5">
            <button type="button" data-sub-font="sm" class="py-1.5 rounded-xl border border-stone-200 text-xs font-bold text-stone-700">ก- เล็ก</button>
            <button type="button" data-sub-font="md" class="py-1.5 rounded-xl border border-stone-200 text-xs font-bold text-stone-700">ก ปกติ</button>
            <button type="button" data-sub-font="lg" class="py-1.5 rounded-xl border border-stone-200 text-sm font-bold text-stone-700">ก+ ใหญ่</button>
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <button type="button" data-sub-read="light" class="py-1.5 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700">สว่างปกติ</button>
            <button type="button" data-sub-read="sepia" class="py-1.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs font-semibold">ถนอมสายตา</button>
          </div>
        </div>
        <button type="button" id="wnw-sub-a11y-btn" class="w-11 h-11 rounded-full bg-white/95 hover:bg-amber-50 border border-stone-200 text-stone-800 shadow-lg flex items-center justify-center font-display font-extrabold text-xs" title="ปรับขนาดตัวอักษรและโหมดอ่าน" aria-label="ปรับขนาดตัวอักษร">ก+</button>
      `;
      document.body.appendChild(wrap);

      const panel = document.getElementById('wnw-sub-a11y-panel');
      document.getElementById('wnw-sub-a11y-btn').onclick = () => panel.classList.toggle('hidden');
      document.getElementById('wnw-sub-a11y-close').onclick = () => panel.classList.add('hidden');
      wrap.querySelectorAll('[data-sub-font]').forEach(b => b.onclick = () => {
        document.documentElement.setAttribute('data-font-scale', b.dataset.subFont);
        try { localStorage.setItem('wnw_font_scale', b.dataset.subFont); } catch (_) {}
      });
      wrap.querySelectorAll('[data-sub-read]').forEach(b => b.onclick = () => {
        document.documentElement.setAttribute('data-read-mode', b.dataset.subRead);
        try { localStorage.setItem('wnw_read_mode', b.dataset.subRead); } catch (_) {}
      });
    }

    if (!document.getElementById('wnw-subweb-mobile-dock')) {
      const dock = document.createElement('nav');
      dock.id = 'wnw-subweb-mobile-dock';
      dock.className = 'wnw-mobile-dock fixed bottom-0 inset-x-0 z-[80] lg:hidden border-t border-stone-200/80 px-2 pt-1.5';
      dock.setAttribute('aria-label', 'เมนูหลักมือถือ');
      const tabs = [
        { key: 'home', icon: 'home', label: 'หน้าหลัก', href: `${basePath}/index.html` },
        { key: 'about', icon: 'landmark', label: 'โรงเรียน', href: `${basePath}/about/index.html` },
        { key: 'personnel', icon: 'users', label: 'บุคลากร', href: `${basePath}/personnel/index.html` },
        { key: 'alumni', icon: 'book-open', label: 'ทำเนียบรุ่น', href: `${basePath}/alumni/index.html` },
        { key: 'news', icon: 'newspaper', label: 'ข่าวสาร', href: `${basePath}/news/index.html` }
      ];
      dock.innerHTML = `<div class="grid grid-cols-5 gap-1 max-w-md mx-auto text-center">${tabs.map(t => `
        <a href="${t.href}" class="flex flex-col items-center justify-center py-1 rounded-2xl ${t.key === activeKey ? 'text-orange-600 font-bold' : 'text-stone-600 hover:text-orange-600 font-medium'}">
          <i data-lucide="${t.icon}" class="w-5 h-5"></i>
          <span class="text-[10px] mt-0.5 leading-none">${t.label}</span>
        </a>
      `).join('')}</div>`;
      document.body.appendChild(dock);
      if (window.lucide) lucide.createIcons();
    }
  }

  function renderSubwebFooter(basePath = '..') {
    const mount = document.getElementById('wnw-subweb-footer');
    if (!mount) return;
    mount.innerHTML = `
      <footer class="bg-[#141a24] text-stone-400 mt-16 border-t-4 border-amber-500">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p id="subfooter-school-th" class="font-display text-white font-bold text-base">โรงเรียนวัดหนองแวงวิทยา</p>
            <p id="subfooter-address" class="text-xs text-stone-400 mt-1 max-w-md">วัดหนองแวง พระอารามหลวง จังหวัดขอนแก่น</p>
          </div>
          <div class="flex flex-wrap gap-3 text-xs font-medium">
            <a href="${basePath}/index.html" class="hover:text-orange-400 transition-colors">หน้าหลัก</a>
            <a href="${basePath}/about/index.html" class="hover:text-orange-400 transition-colors">เกี่ยวกับ & วิชาการ</a>
            <a href="${basePath}/personnel/index.html" class="hover:text-orange-400 transition-colors">ทำเนียบบุคลากร</a>
            <a href="${basePath}/news/index.html" class="hover:text-orange-400 transition-colors">ข่าวสาร & ปฏิทิน</a>
            <a href="${basePath}/achievements/index.html" class="hover:text-orange-400 transition-colors">ผลงาน</a>
            <a href="${basePath}/donation/index.html" class="text-rose-300 hover:text-rose-200 transition-colors">ร่วมทำบุญ</a>
            <a href="${basePath}/manager/index.html" class="text-stone-500 hover:text-orange-400 transition-colors">Manager</a>
          </div>
        </div>
      </footer>
    `;
  }

  function applyBranding(data) {
    const info = data?.info || {};
    const logoUrl = data?.branding?.logoUrl;
    const set = (id, v) => { const el = document.getElementById(id); if (el && v) el.textContent = v; };
    set('subnav-school-th', info.nameTh);
    set('subnav-school-en', info.nameEn);
    set('subfooter-school-th', info.nameTh);
    set('subfooter-address', info.address);
    if (logoUrl) {
      const img = document.getElementById('subnav-logo-img');
      const icon = document.getElementById('subnav-logo-icon');
      const frame = document.getElementById('subnav-logo-frame');
      if (img && icon) {
        img.src = logoUrl;
        img.classList.remove('hidden');
        icon.classList.add('hidden');
        if (frame) {
          frame.classList.remove('bg-gradient-to-br', 'from-orange-500', 'to-amber-500');
          frame.classList.add('bg-white', 'border', 'border-stone-200', 'p-1');
        }
      }
    }
  }

  function getUpcomingHolyDays(daysAhead = 60) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const refNewMoon = new Date('2024-01-11T12:00:00').getTime();
    const lunarCycle = 29.530588 * 86400000;
    const phaseNames = ['แรม ๑๔/๑๕ ค่ำ (วันดับ)', 'ขึ้น ๘ ค่ำ', 'ขึ้น ๑๕ ค่ำ (วันเพ็ญ)', 'แรม ๘ ค่ำ'];
    const results = [];
    for (let i = 0; i <= daysAhead; i++) {
      const testDate = new Date(today.getTime() + i * 86400000);
      testDate.setHours(12, 0, 0, 0);
      let phase = ((testDate.getTime() - refNewMoon) % lunarCycle) / lunarCycle;
      if (phase < 0) phase += 1;
      const quarter = Math.round(phase * 4) % 4;
      const targetPhase = quarter / 4;
      let diff = Math.abs(phase - targetPhase);
      if (diff > 0.5) diff = 1 - diff;
      if (diff * 29.53 < 0.6) {
        const thDate = testDate.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long' });
        const last = results[results.length - 1];
        if (!last || last.phaseName !== phaseNames[quarter]) {
          results.push({ isToday: i === 0, phaseName: phaseNames[quarter], thDate });
        }
      }
    }
    return results;
  }

  function initSpotlightAndReveal() {
    if (!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) {
      document.addEventListener('mousemove', e => {
        const card = e.target.closest('.bento-card');
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      }, { passive: true });
    }
    const els = document.querySelectorAll('.reveal-up');
    if (!('IntersectionObserver' in window)) {
      els.forEach(el => el.classList.add('is-visible'));
      return;
    }
    const obs = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06 });
    els.forEach(el => obs.observe(el));
  }

  return {
    esc,
    deepMerge,
    fetchDefaultJson,
    loadSiteSettings,
    renderSubwebNav,
    renderSubwebFooter,
    applyBranding,
    getUpcomingHolyDays,
    initSpotlightAndReveal
  };
})();
