(() => {
  const { esc, loadSiteSettings, renderSubwebNav, renderSubwebFooter, applyBranding, initSpotlightAndReveal } = window.WNWShared;

  const STAFF_STORE = { executives: [], teachers: [], specialTeachers: [] };
  let activeCategory = 'all';

  function avatarFallback(name = 'บ') {
    const ch = String(name).trim().slice(0, 2) || 'บ';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><rect width="100%" height="100%" rx="32" fill="#fff7ed"/><circle cx="80" cy="62" r="28" fill="#fb923c"/><rect x="34" y="98" width="92" height="44" rx="22" fill="#ea580c"/><text x="80" y="152" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#9a3412">${esc(ch)}</text></svg>`;
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  function normalize(raw = {}) {
    const al = raw.isAlumni ?? raw.is_alumni ?? false;
    return {
      ...raw,
      name: raw.name || raw.full_name || '',
      img: raw.img || raw.image_url || '',
      position: raw.position || '',
      department: raw.department || '',
      education: raw.education || '',
      phone: raw.phone || '',
      email: raw.email || '',
      isAlumni: al === true || ['true', '1', 'yes', 'on'].includes(String(al).toLowerCase()),
      alumniBatch: raw.alumniBatch || raw.alumni_batch || '',
      isRoyalScholarship: !!(raw.isRoyalScholarship ?? raw.is_royal_scholarship),
      royalScholarshipBatch: raw.royalScholarshipBatch || raw.royal_scholarship_batch || '',
      royalScholarshipPhase: raw.royalScholarshipPhase || raw.royal_scholarship_phase || ''
    };
  }

  function renderLists() {
    const q = (document.getElementById('staff-search')?.value || '').trim().toLowerCase();
    const alumniOnly = !!document.getElementById('alumni-only-toggle')?.checked;

    const filterFn = p => {
      if (alumniOnly && !p.isAlumni) return false;
      if (!q) return true;
      const hay = `${p.name} ${p.position} ${p.department} ${p.education} ${p.alumniBatch}`.toLowerCase();
      return hay.includes(q);
    };

    const execs = STAFF_STORE.executives.map((p, idx) => ({ p, idx })).filter(({ p }) => filterFn(p));
    const teachers = STAFF_STORE.teachers.map((p, idx) => ({ p, idx })).filter(({ p }) => filterFn(p));
    const specials = STAFF_STORE.specialTeachers.map((p, idx) => ({ p, idx })).filter(({ p }) => filterFn(p));

    const showExec = (activeCategory === 'all' || activeCategory === 'executive') && execs.length > 0;
    const showTeacher = (activeCategory === 'all' || activeCategory === 'teacher') && teachers.length > 0;
    const showSpecial = (activeCategory === 'all' || activeCategory === 'special') && specials.length > 0;

    document.getElementById('executive-section').classList.toggle('hidden', !showExec);
    document.getElementById('teacher-section').classList.toggle('hidden', !showTeacher);
    document.getElementById('special-section').classList.toggle('hidden', !showSpecial);
    document.getElementById('staff-empty').classList.toggle('hidden', showExec || showTeacher || showSpecial);

    document.getElementById('executives-container').innerHTML = execs.map(({ p, idx }) => `
      <button type="button" onclick="openStaffModal('executives',${idx})" class="bento-card p-6 flex flex-col items-center text-center group cursor-pointer">
        <img src="${esc(p.img || avatarFallback(p.name))}" alt="${esc(p.name)}" width="96" height="96" class="wnw-avatar-lg rounded-full border-4 border-orange-100 shadow-sm mb-4 bg-orange-50" loading="lazy" onerror="this.src='${avatarFallback(p.name)}'">
        <span class="text-[10px] font-bold text-orange-700 bg-orange-50 border border-orange-200/70 px-2.5 py-0.5 rounded-full mb-2">คณะผู้บริหาร</span>
        <h3 class="font-display font-bold text-stone-900 group-hover:text-orange-600 transition-colors">${esc(p.name)}</h3>
        <p class="text-xs text-orange-600 font-medium mt-0.5">${esc(p.position)}</p>
        ${p.isAlumni ? `<span class="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full mt-2">ศิษย์เก่า${p.alumniBatch ? ' • ' + esc(p.alumniBatch) : ''}</span>` : ''}
      </button>
    `).join('');

    document.getElementById('teachers-container').innerHTML = teachers.map(({ p, idx }) => `
      <button type="button" onclick="openStaffModal('teachers',${idx})" class="bento-card p-4 flex flex-col items-center text-center group cursor-pointer">
        <img src="${esc(p.img || avatarFallback(p.name))}" alt="${esc(p.name)}" width="80" height="80" class="wnw-avatar-md rounded-2xl border-2 border-white shadow-sm mb-3 bg-stone-100" loading="lazy" onerror="this.src='${avatarFallback(p.name)}'">
        <h3 class="font-display text-sm font-bold text-stone-900 group-hover:text-orange-600 transition-colors leading-snug">${esc(p.name)}</h3>
        ${p.position ? `<p class="text-[11px] text-orange-600 font-semibold mt-0.5">${esc(p.position)}</p>` : ''}
        <p class="text-[11px] text-stone-600 bg-stone-100 px-2.5 py-1 rounded-full mt-1.5 line-clamp-1">${esc(p.department || 'ครูและบุคลากร')}</p>
        ${p.isAlumni ? `<span class="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full mt-2">ศิษย์เก่า${p.alumniBatch ? ' • ' + esc(p.alumniBatch) : ''}</span>` : ''}
      </button>
    `).join('');

    document.getElementById('special-teachers-container').innerHTML = specials.map(({ p, idx }) => `
      <button type="button" onclick="openStaffModal('specialTeachers',${idx})" class="bento-card bento-card-warm p-4 flex flex-col items-center text-center group cursor-pointer">
        <img src="${esc(p.img || avatarFallback(p.name))}" alt="${esc(p.name)}" width="80" height="80" class="wnw-avatar-md rounded-2xl border-2 border-white shadow-sm mb-3 bg-amber-50" loading="lazy" onerror="this.src='${avatarFallback(p.name)}'">
        <span class="text-[10px] font-bold text-sky-700 bg-sky-50 border border-sky-200/70 px-2 py-0.5 rounded-full mb-1.5">ครูพิเศษ</span>
        <h3 class="font-display text-sm font-bold text-stone-900 group-hover:text-orange-600 transition-colors leading-snug">${esc(p.name)}</h3>
        <p class="text-[11px] text-orange-700 bg-orange-100/70 px-2.5 py-1 rounded-full mt-1.5 line-clamp-1">${esc(p.department || 'ครูพิเศษ')}</p>
        ${p.isAlumni ? `<span class="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full mt-2">ศิษย์เก่า</span>` : ''}
      </button>
    `).join('');

    if (window.lucide) lucide.createIcons();
  }

  function populateModal(person, kind, statusText = '') {
    const img = document.getElementById('staff-modal-img');
    img.src = person.img || avatarFallback(person.name);
    img.onerror = () => { img.src = avatarFallback(person.name); };
    document.getElementById('staff-modal-name').textContent = person.name || '-';
    document.getElementById('staff-modal-position').textContent = person.position || '';
    document.getElementById('staff-modal-department').textContent = person.department || '';

    const badges = document.getElementById('staff-modal-badges');
    const kindLabel = kind === 'executives' ? 'คณะผู้บริหาร' : kind === 'specialTeachers' ? 'ครูพิเศษ' : 'ครูและบุคลากร';
    badges.innerHTML = `<span class="text-[10px] font-bold text-orange-700 bg-orange-50 border border-orange-200/70 px-2.5 py-1 rounded-full">${kindLabel}</span>` +
      (person.isAlumni ? `<span class="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">ศิษย์เก่า${person.alumniBatch ? ' • ' + esc(person.alumniBatch) : ''}</span>` : '');

    const phone = String(person.phone || '').trim();
    const email = String(person.email || '').trim();
    document.getElementById('staff-modal-phone').textContent = phone || '–';
    document.getElementById('staff-modal-email').textContent = email || '–';
    const pl = document.getElementById('staff-modal-phone-link');
    const el = document.getElementById('staff-modal-email-link');
    pl.href = phone ? `tel:${phone.replace(/[^0-9+]/g, '')}` : '#';
    el.href = email ? `mailto:${email}` : '#';
    pl.classList.toggle('pointer-events-none', !phone);
    el.classList.toggle('pointer-events-none', !email);

    const edu = document.getElementById('staff-modal-education');
    const lines = String(person.education || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
    edu.innerHTML = lines.length
      ? lines.map(l => `<p class="flex gap-2"><span class="text-orange-500 shrink-0">•</span><span>${esc(l)}</span></p>`).join('')
      : '<p>–</p>';

    document.getElementById('staff-modal-alumni-status').textContent = person.isAlumni ? 'เคยเป็นศิษย์เก่าโรงเรียน' : 'ไม่ได้ระบุว่าเป็นศิษย์เก่า';
    document.getElementById('staff-modal-alumni-batch').textContent = person.isAlumni ? (person.alumniBatch || '–') : '–';
    document.getElementById('staff-modal-royal-scholarship').textContent = person.isRoyalScholarship
      ? `นักเรียนทุนเฉลิมราชกุมารี${person.royalScholarshipBatch ? ' • ' + person.royalScholarshipBatch : ''}${person.royalScholarshipPhase ? ' • ' + person.royalScholarshipPhase : ''}`
      : 'ไม่ได้ระบุว่าเป็นนักเรียนทุน';
    document.getElementById('staff-modal-live-status').textContent = statusText;
  }

  window.openStaffModal = async (kind, index) => {
    const person = STAFF_STORE[kind]?.[index];
    if (!person) return;
    populateModal(person, kind, person.id ? 'กำลังตรวจสอบข้อมูลล่าสุด…' : '');
    const modal = document.getElementById('staff-profile-modal');
    modal.classList.remove('hidden'); modal.classList.add('flex');
    document.body.style.overflow = 'hidden';

    if (person.id && window.SCHOOL_SUPABASE) {
      try {
        const { data } = await window.SCHOOL_SUPABASE
          .from('personnel')
          .select('*')
          .eq('id', person.id)
          .maybeSingle();
        if (data) {
          const fresh = normalize(data);
          Object.assign(person, fresh);
          populateModal(fresh, kind, 'ข้อมูลล่าสุดจากฐานข้อมูล Supabase');
        }
      } catch (_) {}
    }
  };

  window.closeStaffModal = () => {
    const modal = document.getElementById('staff-profile-modal');
    modal?.classList.add('hidden'); modal?.classList.remove('flex');
    document.body.style.overflow = '';
  };

  document.addEventListener('DOMContentLoaded', async () => {
    renderSubwebNav('personnel', '..');
    renderSubwebFooter('..');
    initSpotlightAndReveal();
    if (window.lucide) lucide.createIcons();

    const settings = await loadSiteSettings('..');
    applyBranding(settings);

    STAFF_STORE.executives = (settings.executives || []).map(normalize);
    STAFF_STORE.teachers = (settings.teachers || []).map(normalize);
    STAFF_STORE.specialTeachers = (settings.specialTeachers || []).map(normalize);

    if (window.SCHOOL_SUPABASE) {
      try {
        const { data, error } = await window.SCHOOL_SUPABASE
          .from('personnel')
          .select('*')
          .eq('published', true)
          .order('staff_type', { ascending: true })
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true });
        if (!error && Array.isArray(data) && data.length) {
          STAFF_STORE.executives = [];
          STAFF_STORE.teachers = [];
          STAFF_STORE.specialTeachers = [];
          data.forEach(row => {
            const k = ['executives', 'teachers', 'specialTeachers'].includes(row.staff_type) ? row.staff_type : 'teachers';
            STAFF_STORE[k].push(normalize(row));
          });
        }
      } catch (err) {
        console.warn('Personnel Supabase fallback:', err);
      }
    }

    document.getElementById('count-exec').textContent = STAFF_STORE.executives.length;
    document.getElementById('count-teacher').textContent = STAFF_STORE.teachers.length;
    document.getElementById('count-special').textContent = STAFF_STORE.specialTeachers.length;
    document.getElementById('staff-loading').classList.add('hidden');

    document.getElementById('staff-search')?.addEventListener('input', renderLists);
    document.getElementById('alumni-only-toggle')?.addEventListener('change', renderLists);
    document.querySelectorAll('[data-staff-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeCategory = btn.dataset.staffFilter;
        document.querySelectorAll('[data-staff-filter]').forEach(b => {
          b.className = 'staff-filter-btn px-4 py-2 rounded-full text-xs sm:text-sm font-semibold bg-stone-100 text-stone-600 hover:text-orange-600';
        });
        btn.className = 'staff-filter-btn px-4 py-2 rounded-full text-xs sm:text-sm font-semibold bg-stone-900 text-white';
        renderLists();
      });
    });

    document.addEventListener('keydown', e => { if (e.key === 'Escape') window.closeStaffModal(); });
    renderLists();
  });
})();
