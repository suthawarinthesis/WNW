/* ==========================================================================
   WNW Full-Screen 3D Alumni Yearbook Engine (Slow Realistic Page-Flip Physics)
   Supports:
   - Single-Page Mode (เปิดทีละหน้า) & 2-Page Spread Mode (เปิดคู่ 2 หน้า)
   - True Book Aspect Ratio on Desktop & Mobile
   - Slow ~1.02s Double-Sided 3D Turning Leaf with Moving Shadows & Paper Sound
   - Bilingual TH / EN + 3 Cover Themes + Director Page + PNG Card Export
   - 100% Supabase Compatibility
   ========================================================================== */

const db = window.SCHOOL_SUPABASE;
const $ = s => document.querySelector(s);
const esc = (v = '') => String(v ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
const collator = new Intl.Collator('th', { numeric: true, sensitivity: 'base' });

let schoolSettings = {};
let alumniRows = [];
let staffAlumni = [];
let combined = [];
let directoryMode = 'all';
let viewMode = 'book'; // 'book' | 'grid'

// Book Reader State
let ybPages = [];         // Individual page definitions: [cover, director, toc, ...contentPages, backcover]
let ybViews = [];         // Rendered view indices depending on bookLayout ('single' | 'spread')
let ybChapterMap = [];    // { batch, count, pageIndex, pageNo }
let ybCurrentPageIdx = 0; // Canonical current page index (preserved when toggling 1-page <-> 2-page!)
let ybBookLayout = window.innerWidth < 768 ? 'single' : 'spread';
let ybCoverTheme = 'navy';
let ybSoundEnabled = true;
let ybFullscreen = false;
let ybIsAnimating = false;
let ybTouchStartX = 0;
let ybTouchStartY = 0;
let activeProfileRecord = null;
let currentLang = 'th';

const FLIP_DURATION_MS = 900;
let ybFlipTimer = null;
const preloadedPhotoCache = new Set();

// Inline micro SVG icons used inside book pages (ZERO lucide.createIcons DOM-scanning lag during flips!)
const SVG_ARROW_R = '<svg class="w-3.5 h-3.5 inline" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';
const SVG_AWARD = '<svg class="w-10 h-10 text-amber-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>';
const SVG_HEART = '<svg class="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
const SVG_USER = '<svg class="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>';
const SVG_FEATHER = '<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12.67 19a2 2 0 0 0 1.416-.588l6.154-6.172a6 6 0 0 0-8.49-8.49L5.586 9.914A2 2 0 0 0 5 11.328V18a1 1 0 0 0 1 1z"/><path d="M16 8 2 22"/><path d="M17.5 15H9"/></svg>';
const SVG_ROTATE = '<svg class="w-3.5 h-3.5 inline" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>';

function preloadAdjacentPages(centerViewIdx) {
  for (let delta = -2; delta <= 2; delta++) {
    const v = ybViews[centerViewIdx + delta];
    if (!v) continue;
    v.indices.forEach(pIdx => {
      const p = ybPages[pIdx];
      if (!p || !Array.isArray(p.items)) return;
      p.items.forEach(item => {
        if (!item.photo || preloadedPhotoCache.has(item.photo)) return;
        preloadedPhotoCache.add(item.photo);
        const img = new Image();
        img.decoding = 'async';
        img.src = item.photo;
        if (img.decode) img.decode().catch(() => {});
      });
    });
  }
}

const ALUMNI_I18N = {
  th: {
    headerSub: 'สมุดทำเนียบรุ่น • Digital Yearbook',
    modeBook: 'สมุดรุ่น',
    modeGrid: 'ตาราง',
    btnSearchFilter: 'ค้นหา/กรองรุ่น',
    btnRegister: 'ลงทะเบียนศิษย์เก่า',
    filterAll: 'ทั้งหมด',
    filterScholar: 'ทุนเฉลิมราชกุมารี',
    statAlumni: 'ศิษย์เก่า',
    statBatches: 'รุ่น',
    statStaff: 'ครูศิษย์เก่า',
    statScholar: 'ทุนฯ',
    btnPathways: 'เส้นทางศึกษาต่อ',
    btnPrint: 'พิมพ์หนังสือรุ่น',
    btnCover: 'ปกหน้า',
    btnToc: 'สารบัญรุ่น',
    layoutSingle: 'ทีละหน้า',
    layoutSpread: 'เปิดคู่ 2 หน้า',
    btnFullscreen: 'เต็มจอ',
    btnExitFullscreen: 'ออกเต็มจอ',
    btnPrev: 'หน้าก่อนหน้า',
    btnNext: 'พลิกหน้าถัดไป',
    emptyTitle: 'ไม่พบรายชื่อศิษย์เก่าที่ตรงกับเงื่อนไข',
    emptySub: 'ลองล้างคำค้นหาหรือเลือกดูทุกรุ่น',
    cardShareHint: 'บันทึกการ์ดศิษย์เก่าเพื่อแชร์ลง Facebook / LINE',
    btnDownloadCard: 'โหลดการ์ด PNG',
    btnCopyLink: 'คัดลอกลิงก์',
    navHome: 'หน้าหลัก',
    navAbout: 'เกี่ยวกับ',
    navPeople: 'บุคลากร',
    navAlumni: 'ทำเนียบรุ่น',
    navNews: 'ข่าวสาร',
    searchPlaceholder: 'ค้นหาชื่อ รุ่น อาชีพ มหาวิทยาลัย...',
    allBatches: 'ทุกรุ่น',
    jumpChapter: 'ข้ามไปรุ่น...'
  },
  en: {
    headerSub: 'Digital Alumni Yearbook',
    modeBook: 'Yearbook',
    modeGrid: 'Grid',
    btnSearchFilter: 'Search / Filter',
    btnRegister: 'Register Alumni',
    filterAll: 'All',
    filterScholar: 'Royal Scholarship',
    statAlumni: 'Alumni',
    statBatches: 'Classes',
    statStaff: 'Alumni Staff',
    statScholar: 'Scholars',
    btnPathways: 'Pathways',
    btnPrint: 'Print',
    btnCover: 'Cover',
    btnToc: 'Contents',
    layoutSingle: '1 Page',
    layoutSpread: '2 Pages',
    btnFullscreen: 'Fullscreen',
    btnExitFullscreen: 'Exit Full',
    btnPrev: 'Previous',
    btnNext: 'Next Page',
    emptyTitle: 'No matching alumni found',
    emptySub: 'Try clearing search or viewing all batches',
    cardShareHint: 'Save a shareable portrait card for Facebook / LINE',
    btnDownloadCard: 'Save PNG Card',
    btnCopyLink: 'Copy Link',
    navHome: 'Home',
    navAbout: 'About',
    navPeople: 'People',
    navAlumni: 'Alumni',
    navNews: 'News',
    searchPlaceholder: 'Search name, batch, career, university...',
    allBatches: 'All Classes',
    jumpChapter: 'Jump to Class...'
  }
};

// Restore saved preferences
try {
  const savedTheme = localStorage.getItem('wnw_yb_cover_theme');
  if (['navy', 'crimson', 'ivory'].includes(savedTheme)) ybCoverTheme = savedTheme;
  const savedLang = localStorage.getItem('wnw_lang');
  if (savedLang === 'en' || savedLang === 'th') currentLang = savedLang;
  const fs = localStorage.getItem('wnw_font_scale');
  if (fs) document.documentElement.setAttribute('data-font-scale', fs);
  const rm = localStorage.getItem('wnw_read_mode');
  if (rm) document.documentElement.setAttribute('data-read-mode', rm);
} catch (_) {}

function normalize(v = '') { return String(v).trim().toLowerCase().replace(/\s+/g, ' '); }
function batchLabel(v = '') { return String(v).trim() || 'ไม่ระบุรุ่น'; }
function toThaiDigits(num) {
  const map = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'];
  return currentLang === 'en' ? String(num) : String(num).replace(/\d/g, d => map[d]);
}

function placeholderAvatar(name = 'ศิษย์เก่า') {
  const initials = String(name).trim().split(/\s+/).slice(0, 2).map(x => x[0] || '').join('') || 'ศ';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360"><rect width="100%" height="100%" rx="36" fill="#f3ede2"/><circle cx="180" cy="136" r="64" fill="#d9b782"/><rect x="74" y="216" width="212" height="108" rx="54" fill="#8f6232"/><text x="180" y="346" text-anchor="middle" font-family="sans-serif" font-size="24" fill="#4f3314">${esc(initials)}</text></svg>`;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

// Realistic Slow Two-Stage Paper Swish & Settle Audio (Synthesized via Web Audio API)
let audioCtx = null;
function playPageTurnSound() {
  if (!ybSoundEnabled) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!audioCtx) audioCtx = new AudioContext();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const dur = 0.42;
    const size = Math.floor(audioCtx.sampleRate * dur);
    const buf = audioCtx.createBuffer(1, size, audioCtx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < size; i++) {
      const t = i / size;
      // Gentle rise + airy mid-swish + soft paper settle
      const env = Math.sin(t * Math.PI) * (0.65 + 0.35 * Math.sin(t * Math.PI * 3));
      ch[i] = (Math.random() * 2 - 1) * env * 0.048;
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + dur * 0.55);
    filter.frequency.exponentialRampToValueAtTime(680, now + dur);
    filter.Q.setValueAtTime(1.1, now);
    src.connect(filter);
    filter.connect(audioCtx.destination);
    src.start(now);
  } catch (_) {}
}

/* ==========================================================================
   BILINGUAL ENGINE (TH / EN)
   ========================================================================== */
window.setAlumniLang = lang => {
  currentLang = lang === 'en' ? 'en' : 'th';
  document.documentElement.lang = currentLang;
  try { localStorage.setItem('wnw_lang', currentLang); } catch (_) {}
  const dict = ALUMNI_I18N[currentLang];
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const k = el.dataset.i18n;
    if (dict[k] !== undefined) el.textContent = dict[k];
  });
  document.querySelectorAll('[data-lang-switch]').forEach(btn => {
    const active = btn.dataset.langSwitch === currentLang;
    btn.className = active
      ? 'lang-btn px-2 py-1 rounded-full bg-stone-900 text-white transition-all'
      : 'lang-btn px-2 py-1 rounded-full text-stone-600 transition-all';
  });
  const searchInp = $('#search-input');
  if (searchInp) searchInp.placeholder = dict.searchPlaceholder;
  const homeLink = $('#home-brand-link');
  if (homeLink) homeLink.href = `../index.html?lang=${currentLang}`;
  document.querySelectorAll('.mobile-home-link').forEach(a => a.href = `../index.html?lang=${currentLang}`);
  const fsLabel = $('#yb-fullscreen-label');
  if (fsLabel) fsLabel.textContent = ybFullscreen ? dict.btnExitFullscreen : dict.btnFullscreen;

  applyBranding();
  if (ybPages.length && viewMode === 'book') renderCurrentBookView();
};

/* ==========================================================================
   DATA LOADING (100% SUPABASE COMPATIBLE)
   ========================================================================== */
async function loadData() {
  if (!db) {
    renderError('ยังไม่ได้เชื่อมต่อ Supabase');
    return;
  }
  const [
    { data: settingsRow, error: settingsError },
    { data: rows, error: alumniError },
    { data: personnelRows, error: personnelError }
  ] = await Promise.all([
    db.from('site_settings').select('data').eq('id', 1).maybeSingle(),
    db.from('alumni').select('*').eq('published', true).order('sort_order', { ascending: true }).order('full_name', { ascending: true }),
    db.from('personnel').select('*').eq('published', true).eq('is_alumni', true).order('sort_order', { ascending: true }).order('full_name', { ascending: true })
  ]);

  if (settingsError) console.warn(settingsError);
  if (alumniError) {
    renderError('ยังไม่พบตาราง alumni กรุณารัน ALUMNI-SUPABASE-UPGRADE.sql ก่อน');
    return;
  }

  schoolSettings = settingsRow?.data || {};
  alumniRows = (rows || []).map(r => ({
    id: r.id, source: 'alumni', fullName: r.full_name, photo: r.photo_url, batch: r.batch,
    graduationYear: r.graduation_year, graduationLevel: r.graduation_level,
    nakthamLevel: r.naktham_level || '', paliLevel: r.pali_level || '',
    isRoyalScholarship: !!r.is_royal_scholarship,
    royalScholarshipBatch: r.royal_scholarship_batch || '',
    royalScholarshipPhase: r.royal_scholarship_phase || '',
    currentPosition: r.current_position, occupation: r.occupation, organization: r.organization,
    education: r.education, furtherStudyInstitution: r.further_study_institution || '',
    faculty: r.faculty || '', major: r.major || '', degreeLevel: r.degree_level || '',
    studyStartYear: r.study_start_year || '', studyEndYear: r.study_end_year || '',
    careerGroup: r.career_group || '', showPathway: !!r.show_pathway,
    phone: r.phone, email: r.email, facebookUrl: r.facebook_url, bio: r.bio,
    showContact: !!r.show_contact, featured: !!r.featured
  }));

  staffAlumni = personnelError ? extractStaffAlumni(schoolSettings) : extractPersonnelAlumni(personnelRows || []);
  combined = mergeAlumni(alumniRows, staffAlumni);
  applyBranding();
  populateBatches();
  render(false);

  const requestedProfile = new URLSearchParams(window.location.search).get('profile');
  if (requestedProfile) setTimeout(() => openProfile(requestedProfile), 90);
}

function extractPersonnelAlumni(rows) {
  const labels = { executives: 'คณะผู้บริหาร', teachers: 'ครูและบุคลากร', specialTeachers: 'ครูพิเศษ' };
  return (rows || []).filter(p => p?.is_alumni).map((p, i) => ({
    id: `staff-${p.id || i}`, source: 'staff', staffKind: p.staff_type || 'teachers',
    fullName: p.full_name || '', photo: p.image_url || '', batch: p.alumni_batch || '',
    graduationYear: '', graduationLevel: '', currentPosition: p.position || '',
    occupation: p.position || '', organization: p.department || labels[p.staff_type] || 'บุคลากร',
    education: p.education || '', phone: p.phone || '', email: p.email || '', facebookUrl: '',
    bio: `ปัจจุบันเป็น${p.position || labels[p.staff_type] || 'บุคลากร'}${p.department ? ' • ' + p.department : ''}`,
    nakthamLevel: '', paliLevel: '',
    isRoyalScholarship: !!p.is_royal_scholarship,
    royalScholarshipBatch: p.royal_scholarship_batch || '',
    royalScholarshipPhase: p.royal_scholarship_phase || '',
    furtherStudyInstitution: '', faculty: '', major: '', degreeLevel: '',
    studyStartYear: '', studyEndYear: '', careerGroup: '', showPathway: false,
    showContact: true, featured: false, staffLabel: labels[p.staff_type] || 'บุคลากร'
  }));
}

function extractStaffAlumni(s) {
  const groups = [['executives', 'คณะผู้บริหาร'], ['teachers', 'ครูและบุคลากร'], ['specialTeachers', 'ครูพิเศษ']];
  const out = [];
  groups.forEach(([key, label]) => {
    (Array.isArray(s?.[key]) ? s[key] : []).forEach((p, i) => {
      if (!p?.isAlumni) return;
      out.push({
        id: `staff-${key}-${i}`, source: 'staff', staffKind: key, fullName: p.name || '', photo: p.img || '',
        batch: p.alumniBatch || '', graduationYear: '', graduationLevel: '', currentPosition: p.position || '',
        occupation: p.position || '', organization: p.department || label, education: p.education || '',
        phone: p.phone || '', email: p.email || '', facebookUrl: '',
        bio: `ปัจจุบันเป็น${p.position || label}${p.department ? ' • ' + p.department : ''}`,
        nakthamLevel: '', paliLevel: '', isRoyalScholarship: false, royalScholarshipBatch: '',
        royalScholarshipPhase: '', furtherStudyInstitution: '', faculty: '', major: '', degreeLevel: '',
        studyStartYear: '', studyEndYear: '', careerGroup: '', showPathway: false,
        showContact: true, featured: false, staffLabel: label
      });
    });
  });
  return out;
}

function mergeAlumni(dbRows, staffRows) {
  const map = new Map();
  dbRows.forEach(x => map.set(`${normalize(x.fullName)}|${normalize(x.batch)}`, x));
  staffRows.forEach(x => {
    const k = `${normalize(x.fullName)}|${normalize(x.batch)}`;
    if (!map.has(k)) map.set(k, x);
  });
  return [...map.values()].sort((a, b) => {
    const batchCmp = collator.compare(batchLabel(b.batch), batchLabel(a.batch));
    return batchCmp || collator.compare(a.fullName, b.fullName);
  });
}

function applyBranding() {
  const nameTh = schoolSettings?.info?.nameTh || 'โรงเรียนวัดหนองแวงวิทยา';
  const nameEn = schoolSettings?.info?.nameEn || 'Wat Nongwang Wittaya School';
  const displayName = currentLang === 'en' ? nameEn : nameTh;
  $('#school-name').textContent = displayName;
  $('#hero-school-name').textContent = displayName;
  document.title = currentLang === 'en' ? `Alumni Yearbook — ${nameEn}` : `สมุดทำเนียบรุ่น — ${nameTh}`;
  const logo = schoolSettings?.branding?.logoUrl;
  if (logo) {
    $('#school-logo').src = logo;
    $('#school-logo').classList.remove('hidden');
    $('#logo-fallback').classList.add('hidden');
    $('#logo-frame')?.classList.add('bg-white', 'p-1');
  }
}

function populateBatches() {
  const batches = [...new Set(combined.map(x => batchLabel(x.batch)))].sort((a, b) => collator.compare(b, a));
  const select = $('#batch-filter');
  select.innerHTML = `<option value="">${esc(ALUMNI_I18N[currentLang].allBatches)}</option>` + batches.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join('');
  $('#stat-total').textContent = combined.length.toLocaleString('th-TH');
  $('#stat-batches').textContent = batches.length.toLocaleString('th-TH');
  $('#stat-staff').textContent = staffAlumni.length.toLocaleString('th-TH');
  $('#stat-scholarship').textContent = combined.filter(x => x.isRoyalScholarship).length.toLocaleString('th-TH');
}

function getFiltered() {
  const q = normalize($('#search-input').value);
  const batch = $('#batch-filter').value;
  return combined.filter(x => {
    const searchable = normalize([
      x.fullName, x.batch, x.currentPosition, x.occupation, x.organization, x.education,
      x.graduationYear, x.graduationLevel, x.nakthamLevel, x.paliLevel,
      x.royalScholarshipBatch, x.royalScholarshipPhase, x.furtherStudyInstitution,
      x.faculty, x.major, x.degreeLevel, x.careerGroup
    ].join(' '));
    const modeOk = directoryMode !== 'scholarship' || x.isRoyalScholarship;
    return modeOk && (!q || searchable.includes(q)) && (!batch || batchLabel(x.batch) === batch);
  });
}

/* ==========================================================================
   PAGE MODEL (SUPPORTS BOTH 1-PAGE SINGLE MODE & 2-PAGE SPREAD MODE!)
   ========================================================================== */
function buildBookPages(list) {
  const groups = new Map();
  list.forEach(x => {
    const b = batchLabel(x.batch);
    if (!groups.has(b)) groups.set(b, []);
    groups.get(b).push(x);
  });
  const batchKeys = [...groups.keys()].sort((a, b) => collator.compare(b, a));

  const pages = [];
  const chapters = [];

  // Index 0: Front Cover
  pages.push({ type: 'cover', totalMembers: list.length, totalBatches: batchKeys.length });
  // Index 1: Page 1 — Director's Message
  pages.push({ type: 'director', pageNo: 1 });
  // Index 2: Page 2 — Interactive Table of Contents
  pages.push({ type: 'toc', pageNo: 2, chapters });

  // Content Pages: 4 portraits per page (perfect 2x2 grid at 0.72:1 ratio on both mobile & desktop!)
  const PER_PAGE = 4;
  let pageNo = 3;

  batchKeys.forEach(batch => {
    const members = groups.get(batch);
    const startPageIndex = pages.length;
    chapters.push({ batch, count: members.length, pageIndex: startPageIndex, pageNo });

    for (let i = 0; i < members.length; i += PER_PAGE) {
      pages.push({
        type: 'portraits',
        batch,
        totalInBatch: members.length,
        isChapterStart: i === 0,
        items: members.slice(i, i + PER_PAGE),
        pageNo: pageNo++
      });
    }
    // If spread mode expects even interior pages before next batch? No—keep continuous & compact!
  });

  // Ensure even interior count before back cover so spread mode always pairs cleanly
  if ((pages.length - 1) % 2 === 1) {
    pages.push({ type: 'closing_note', pageNo: pageNo++ });
  }

  // Final Index: Back Cover
  pages.push({ type: 'backcover' });

  return { pages, chapters };
}

// Compute navigable view stops based on layout ('single' vs 'spread')
function computeViews() {
  const views = [];
  if (!ybPages.length) return views;
  if (ybBookLayout === 'single') {
    ybPages.forEach((p, idx) => {
      views.push({ kind: p.type === 'cover' || p.type === 'backcover' ? 'cover' : 'single', indices: [idx] });
    });
  } else {
    // Spread mode: Cover alone -> pairs (1,2), (3,4)... -> Backcover alone
    views.push({ kind: 'cover', indices: [0] });
    for (let i = 1; i < ybPages.length - 1; i += 2) {
      views.push({ kind: 'spread', indices: [i, i + 1] });
    }
    views.push({ kind: 'cover', indices: [ybPages.length - 1] });
  }
  return views;
}

function getCurrentViewIdx() {
  if (!ybViews.length) return 0;
  const found = ybViews.findIndex(v => v.indices.includes(ybCurrentPageIdx));
  return found >= 0 ? found : 0;
}

/* ==========================================================================
   PAGE HTML TEMPLATES (REUSED BY STATIC PAGES & 3D TURNING LEAF!)
   ========================================================================== */
function portraitTileHtml(x) {
  const photo = x.photo || placeholderAvatar(x.fullName);
  const career = x.currentPosition || x.occupation || batchLabel(x.batch);
  return `
    <button type="button" data-profile-id="${esc(x.id)}" class="yb-portrait-tile text-left w-full h-full group cursor-pointer">
      <div class="yb-photo-frame">
        <img src="${esc(photo)}" alt="${esc(x.fullName)}" decoding="async" onerror="this.src='${placeholderAvatar(x.fullName)}'">
        ${x.featured ? '<span class="absolute top-1.5 right-1.5 bg-amber-400 text-stone-950 text-[9px] font-bold px-1.5 py-0.5 rounded-full shadow">★</span>' : ''}
        ${x.isRoyalScholarship ? '<span class="absolute bottom-1.5 left-1.5 bg-stone-900/85 text-amber-300 text-[9px] font-semibold px-1.5 py-0.5 rounded-full">ทุนฯ</span>' : ''}
      </div>
      <div class="pt-1.5 px-0.5 min-w-0 shrink-0">
        <p class="font-display font-semibold text-stone-900 text-[11px] sm:text-xs leading-tight line-clamp-1 group-hover:text-amber-700 transition-colors">${esc(x.fullName || '-')}</p>
        <p class="text-[10px] text-stone-500 line-clamp-1 mt-0.5">${esc(career)}</p>
      </div>
    </button>
  `;
}

function renderSinglePageInner(page, sideClass = 'yb-page-single', showPrevCorner = false, showNextCorner = false) {
  if (!page) return `<div class="yb-page ${sideClass}"></div>`;
  const schoolName = currentLang === 'en'
    ? (schoolSettings?.info?.nameEn || 'Wat Nongwang Wittaya School')
    : (schoolSettings?.info?.nameTh || 'โรงเรียนวัดหนองแวงวิทยา');
  const logoUrl = schoolSettings?.branding?.logoUrl || '';
  const themeClass = ybCoverTheme === 'crimson' ? 'theme-crimson' : ybCoverTheme === 'ivory' ? 'theme-ivory' : '';
  const filterNote = $('#batch-filter').value
    ? `${currentLang === 'en' ? 'Selected' : 'ฉบับคัดสรร'} • ${$('#batch-filter').value}`
    : (directoryMode === 'scholarship'
      ? (currentLang === 'en' ? 'Royal Scholarship Edition' : 'ฉบับนักเรียนทุนเฉลิมราชกุมารี')
      : (currentLang === 'en' ? 'Complete Collection' : 'ฉบับรวมทุกรุ่น'));

  if (page.type === 'cover') {
    return `
      <div class="yb-hardcover ${themeClass} p-4 sm:p-6 flex flex-col cursor-pointer" onclick="flipNext()">
        <div class="yb-hardcover-spine"></div>
        <div class="yb-gold-frame rounded-2xl flex-1 min-h-0 ml-3.5 p-4 sm:p-6 flex flex-col items-center justify-between text-center overflow-hidden">
          <div class="space-y-0.5 shrink-0">
            <p class="yb-cover-muted font-num text-[10px] tracking-[0.26em] uppercase text-amber-300/85">ALUMNI YEARBOOK</p>
            <p class="yb-cover-muted text-[11px] text-amber-200/80">${esc(filterNote)}</p>
          </div>

          <div class="my-auto flex flex-col items-center py-2">
            <div class="w-[72px] h-[72px] sm:w-[82px] sm:h-[82px] rounded-full bg-white/10 border border-amber-300/45 p-2 flex items-center justify-center shadow-xl mb-3">
              ${logoUrl
                ? `<img src="${esc(logoUrl)}" alt="ตราโรงเรียน" class="w-full h-full object-contain">`
                : SVG_AWARD}
            </div>
            <h1 class="font-display text-2xl sm:text-3xl font-bold yb-gold-text leading-tight">${currentLang === 'en' ? 'Alumni Yearbook' : 'สมุดทำเนียบรุ่น'}</h1>
            <p class="yb-cover-muted font-display text-sm sm:text-base font-medium text-amber-100/95 mt-1">${esc(schoolName)}</p>
            <div class="w-16 h-px bg-gradient-to-r from-transparent via-amber-300/70 to-transparent my-3"></div>
            <p class="yb-cover-body text-[11px] sm:text-xs text-stone-300/90 max-w-[240px] leading-relaxed">
              ${currentLang === 'en' ? 'Memories, journeys, and fellowship across every graduating class.' : 'สายใยแห่งความทรงจำจากรั้วเหลือง–ฟ้า<br>รวบรวมรายนามศิษย์เก่าทุกรุ่น'}
            </p>
          </div>

          <div class="w-full space-y-2.5 shrink-0">
            <div class="grid grid-cols-2 gap-2 max-w-[236px] mx-auto">
              <div class="yb-cover-stat rounded-xl bg-white/5 border border-amber-300/20 py-1.5 px-2">
                <p class="yb-cover-stat-num font-num text-base sm:text-lg font-bold text-amber-300">${page.totalMembers.toLocaleString('th-TH')}</p>
                <p class="yb-cover-body text-[10px] text-stone-300">${esc(ALUMNI_I18N[currentLang].statAlumni)}</p>
              </div>
              <div class="yb-cover-stat rounded-xl bg-white/5 border border-amber-300/20 py-1.5 px-2">
                <p class="yb-cover-stat-num font-num text-base sm:text-lg font-bold text-amber-300">${page.totalBatches.toLocaleString('th-TH')}</p>
                <p class="yb-cover-body text-[10px] text-stone-300">${esc(ALUMNI_I18N[currentLang].statBatches)}</p>
              </div>
            </div>
            <span class="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white text-stone-950 font-display font-semibold text-xs shadow-lg">
              ${currentLang === 'en' ? 'Open Yearbook' : 'แตะเพื่อเปิดสมุดรุ่น'} ${SVG_ARROW_R}
            </span>
          </div>
        </div>
      </div>
    `;
  }

  if (page.type === 'backcover') {
    return `
      <div class="yb-hardcover ${themeClass} p-4 sm:p-6 flex flex-col">
        <div class="yb-hardcover-spine"></div>
        <div class="yb-gold-frame rounded-2xl flex-1 min-h-0 ml-3.5 p-4 sm:p-6 flex flex-col items-center justify-between text-center overflow-hidden">
          <p class="yb-cover-muted font-num text-[10px] tracking-[0.26em] uppercase text-amber-300/75">WNW ALUMNI • FIN</p>
          <div class="my-auto space-y-3.5 py-4">
            <div class="w-14 h-14 mx-auto rounded-2xl bg-amber-400/15 border border-amber-300/40 text-amber-300 flex items-center justify-center">${SVG_HEART}</div>
            <h2 class="font-display text-xl sm:text-2xl font-bold yb-gold-text">${currentLang === 'en' ? 'Join the Yearbook' : 'ร่วมบันทึกชื่อในสมุดรุ่น'}</h2>
            <p class="yb-cover-body text-xs text-stone-300 max-w-[230px] mx-auto leading-relaxed">${currentLang === 'en' ? 'Submit your profile and portrait to be featured in our alumni archive.' : 'ส่งข้อมูลและภาพถ่ายศิษย์เก่าเพื่อบันทึกไว้ในทำเนียบรุ่นออนไลน์ของโรงเรียน'}</p>
            <div class="flex flex-col gap-2 pt-2">
              <a href="./register/index.html" class="px-5 py-2.5 rounded-full bg-white text-stone-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5">${esc(ALUMNI_I18N[currentLang].btnRegister)} ${SVG_ARROW_R}</a>
              <a href="./pathways/index.html" class="px-5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-amber-300/30 text-amber-100 yb-cover-muted font-medium text-xs inline-flex items-center justify-center gap-1.5">${esc(ALUMNI_I18N[currentLang].btnPathways)}</a>
            </div>
          </div>
          <button type="button" onclick="jumpToPageIndex(0)" class="yb-cover-muted text-xs font-semibold text-amber-300 hover:underline inline-flex items-center gap-1.5">
            ${SVG_ROTATE} ${currentLang === 'en' ? 'Back to Cover' : 'กลับไปปกหน้า'}
          </button>
        </div>
      </div>
    `;
  }

  if (page.type === 'director') {
    const dirName = schoolSettings?.info?.directorName || 'พระครูสุธีกิตติวรญาณ';
    const dirImg = schoolSettings?.info?.directorImage || '';
    const dirMsg = schoolSettings?.info?.directorMsg || 'ขออนุโมทนาและชื่นชมความสำเร็จของศิษย์เก่าโรงเรียนวัดหนองแวงวิทยาทุกรุ่น ขอให้ยึดมั่นในหลักธรรมคู่ปัญญา และเป็นกำลังสำคัญแก่สังคมสืบไป';
    const pali = schoolSettings?.dhammaQuote?.pali || 'นตฺถิ ปญฺญาสมา อาภา';
    const thai = schoolSettings?.dhammaQuote?.thai || 'แสงสว่างเสมอด้วยปัญญา ไม่มี';
    return `
      <div class="yb-page ${sideClass}">
        <div class="flex-1 flex flex-col min-h-0">
          <div class="flex items-center justify-between text-[10px] font-semibold tracking-[0.14em] uppercase text-stone-400 pb-2 border-b border-stone-200/80">
            <span class="truncate">${esc(schoolName)}</span>
            <span class="shrink-0">${currentLang === 'en' ? 'PREFACE' : 'สารผู้อำนวยการ'}</span>
          </div>

          <div class="my-auto space-y-3.5 py-2">
            <div class="flex items-center gap-3.5 bg-white border border-stone-200/80 rounded-2xl p-3">
              <div class="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-stone-100 overflow-hidden shrink-0 flex items-center justify-center text-stone-400">
                ${dirImg ? `<img src="${esc(dirImg)}" alt="${esc(dirName)}" class="w-full h-full object-cover object-top" onerror="this.style.display='none'">` : SVG_USER}
              </div>
              <div class="min-w-0">
                <p class="text-[10px] font-semibold uppercase tracking-wider text-amber-700">${currentLang === 'en' ? 'Director Message' : 'สารจากผู้อำนวยการ'}</p>
                <h2 class="font-display text-sm sm:text-base font-bold text-stone-900 leading-snug truncate">${esc(dirName)}</h2>
                <p class="text-[10px] text-stone-500 truncate">${esc(schoolName)}</p>
              </div>
            </div>

            <p class="text-xs sm:text-[13px] text-stone-600 leading-relaxed italic bg-white/80 rounded-2xl p-3.5 border border-stone-200/60 line-clamp-6">
              "${esc(dirMsg)}"
            </p>

            <blockquote class="border-l-2 border-amber-600 pl-3 py-1 text-[11px] sm:text-xs text-stone-700 bg-amber-50/70 rounded-r-xl">
              <strong class="block font-display text-stone-900">${esc(pali)}</strong>
              <span>${esc(thai)}</span>
            </blockquote>
          </div>
        </div>

        <div class="pt-2 border-t border-stone-200/70 flex items-center justify-between text-[11px] text-stone-400 shrink-0">
          <span class="font-display font-medium text-stone-500">${currentLang === 'en' ? 'Page' : 'หน้า'} ${toThaiDigits(page.pageNo)}</span>
          <span>Digital Yearbook</span>
        </div>
        ${showPrevCorner ? '<button type="button" onclick="flipPrev()" class="yb-corner-peel yb-corner-prev" aria-label="Previous"></button>' : ''}
        ${showNextCorner ? '<button type="button" onclick="flipNext()" class="yb-corner-peel yb-corner-next" aria-label="Next"></button>' : ''}
      </div>
    `;
  }

  if (page.type === 'toc') {
    return `
      <div class="yb-page ${sideClass}">
        <div class="flex-1 flex flex-col min-h-0">
          <div class="flex items-center justify-between text-[10px] font-semibold tracking-[0.14em] uppercase text-stone-400 pb-2 border-b border-stone-200/80">
            <span>CONTENTS</span>
            <span>${currentLang === 'en' ? 'CLASSES' : 'สารบัญรุ่น'}</span>
          </div>
          <h3 class="font-display text-base sm:text-lg font-bold text-stone-900 mt-3 mb-0.5">${currentLang === 'en' ? 'Table of Contents' : 'สารบัญทำเนียบรุ่น'}</h3>
          <p class="text-[11px] text-stone-500 mb-3">${currentLang === 'en' ? 'Tap a class to open directly' : 'แตะชื่อรุ่นเพื่อเปิดไปยังหน้านั้นทันที'}</p>

          <div class="space-y-1.5 overflow-y-auto pr-1 flex-1 min-h-0">
            ${page.chapters.map((ch, idx) => `
              <button type="button" onclick="jumpToPageIndex(${ch.pageIndex})" class="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white hover:bg-stone-900 hover:text-white border border-stone-200/80 transition-colors group text-left">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="font-num w-6 h-6 rounded-lg bg-stone-100 group-hover:bg-white/15 text-stone-700 group-hover:text-amber-300 text-[11px] font-bold flex items-center justify-center shrink-0">${idx + 1}</span>
                  <div class="min-w-0">
                    <p class="font-display font-semibold text-xs text-stone-800 group-hover:text-white truncate">${esc(ch.batch)}</p>
                    <p class="text-[10px] text-stone-400 group-hover:text-stone-300">${ch.count.toLocaleString('th-TH')} ${currentLang === 'en' ? 'members' : 'ท่าน'}</p>
                  </div>
                </div>
                <span class="font-num text-[11px] font-semibold text-amber-700 group-hover:text-amber-300 shrink-0">${toThaiDigits(ch.pageNo)} →</span>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="pt-2 border-t border-stone-200/70 flex items-center justify-between text-[11px] text-stone-400 shrink-0">
          <span>${currentLang === 'en' ? 'Swipe or tap corner' : 'ปัดหรือแตะมุมหน้า'}</span>
          <span class="font-display font-medium text-stone-500">${currentLang === 'en' ? 'Page' : 'หน้า'} ${toThaiDigits(page.pageNo)}</span>
        </div>
        ${showPrevCorner ? '<button type="button" onclick="flipPrev()" class="yb-corner-peel yb-corner-prev" aria-label="Previous"></button>' : ''}
        ${showNextCorner ? '<button type="button" onclick="flipNext()" class="yb-corner-peel yb-corner-next" aria-label="Next"></button>' : ''}
      </div>
    `;
  }

  if (page.type === 'closing_note') {
    return `
      <div class="yb-page ${sideClass}">
        <div class="flex-1 flex flex-col items-center justify-center text-center p-4 space-y-3">
          <div class="w-12 h-12 rounded-2xl bg-stone-100 text-amber-700 flex items-center justify-center">${SVG_FEATHER}</div>
          <h3 class="font-display text-base font-bold text-stone-900">${currentLang === 'en' ? 'End of Directory' : 'บันทึกท้ายเล่มทำเนียบรุ่น'}</h3>
          <p class="text-xs text-stone-500 max-w-[230px] leading-relaxed">${currentLang === 'en' ? 'Are you an alumnus not yet listed? Add your profile to our yearbook anytime.' : 'ศิษย์เก่าท่านใดที่ยังไม่มีรายชื่อ สามารถส่งข้อมูลเพิ่มเติมเข้าสู่สมุดรุ่นได้ตลอดเวลา'}</p>
          <a href="./register/index.html" class="px-4 py-2 rounded-full bg-stone-900 hover:bg-amber-600 text-white text-xs font-semibold transition-colors">${esc(ALUMNI_I18N[currentLang].btnRegister)}</a>
        </div>
        <div class="pt-2 border-t border-stone-200/70 flex items-center justify-between text-[11px] text-stone-400 shrink-0">
          <span>WNW Yearbook</span>
          <span class="font-display font-medium text-stone-500">${currentLang === 'en' ? 'Page' : 'หน้า'} ${toThaiDigits(page.pageNo)}</span>
        </div>
        ${showPrevCorner ? '<button type="button" onclick="flipPrev()" class="yb-corner-peel yb-corner-prev" aria-label="Previous"></button>' : ''}
        ${showNextCorner ? '<button type="button" onclick="flipNext()" class="yb-corner-peel yb-corner-next" aria-label="Next"></button>' : ''}
      </div>
    `;
  }

  // Standard 2x2 Portraits Page
  return `
    <div class="yb-page ${sideClass}">
      <div class="flex items-center justify-between text-[10px] font-semibold tracking-[0.12em] uppercase text-stone-400 pb-2 border-b border-stone-200/80 mb-2.5 shrink-0">
        <span class="truncate text-amber-800 font-bold">${esc(page.batch)}</span>
        <span class="shrink-0">${page.isChapterStart ? `${page.totalInBatch} ${currentLang === 'en' ? 'alumni' : 'ท่าน'}` : 'YEARBOOK'}</span>
      </div>

      <div class="yb-portrait-grid">
        ${page.items.map(portraitTileHtml).join('')}
      </div>

      <div class="pt-2 mt-2 border-t border-stone-200/70 flex items-center justify-between text-[11px] text-stone-400 shrink-0">
        <span class="font-display font-medium text-stone-500">${currentLang === 'en' ? 'Page' : 'หน้า'} ${toThaiDigits(page.pageNo)}</span>
        <span class="text-[10px]">${currentLang === 'en' ? 'Tap portrait for profile' : 'แตะรูปเพื่อดูประวัติ'}</span>
      </div>
      ${showPrevCorner ? '<button type="button" onclick="flipPrev()" class="yb-corner-peel yb-corner-prev" aria-label="Previous"></button>' : ''}
      ${showNextCorner ? '<button type="button" onclick="flipNext()" class="yb-corner-peel yb-corner-next" aria-label="Next"></button>' : ''}
    </div>
  `;
}

function getViewLabel(view) {
  if (!view) return '';
  const first = ybPages[view.indices[0]];
  if (!first) return '';
  if (first.type === 'cover') return currentLang === 'en' ? 'Front Cover' : 'ปกหน้า';
  if (first.type === 'backcover') return currentLang === 'en' ? 'Back Cover' : 'ปกหลัง';
  if (view.kind === 'spread') {
    const second = ybPages[view.indices[1]];
    const p1 = toThaiDigits(first.pageNo || '');
    const p2 = toThaiDigits(second?.pageNo || '');
    const b = first.batch || second?.batch || (currentLang === 'en' ? 'Preface & Contents' : 'สาร ผอ. & สารบัญ');
    return `${currentLang === 'en' ? 'P.' : 'หน้า'} ${p1}–${p2} • ${b}`;
  }
  const b = first.batch || (first.type === 'director' ? (currentLang === 'en' ? 'Director' : 'สาร ผอ.') : (currentLang === 'en' ? 'Contents' : 'สารบัญ'));
  return `${currentLang === 'en' ? 'Page' : 'หน้า'} ${toThaiDigits(first.pageNo || '')} • ${b}`;
}

/* ==========================================================================
   PERSISTENT GPU-COMPOSITED BOOK SHELL + ZERO-HITCH 60FPS PAGE TURN ENGINE
   ========================================================================== */
function ensureBookShell() {
  const stage = $('#yearbook-stage');
  if (!stage) return null;
  if (!$('#yb-shell')) {
    stage.innerHTML = `
      <div id="yb-shell" class="yb-book-shell mode-cover">
        <div class="yb-binding-frame">
          <div id="yb-pages-grid" class="yb-pages-grid">
            <div id="yb-slot-a" class="w-full h-full"></div>
            <div id="yb-slot-b" class="w-full h-full hidden"></div>
            <div id="yb-spine-crease" class="yb-spine-crease hidden"></div>
            <div id="yb-cast-shadow" class="yb-cast-shadow"></div>
            <div id="yb-turn-leaf" class="yb-turn-leaf is-hidden">
              <div id="yb-leaf-front" class="yb-leaf-face"></div>
              <div id="yb-leaf-back" class="yb-leaf-face yb-leaf-back"></div>
              <div class="yb-leaf-gloss"></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }
  return {
    shell: $('#yb-shell'),
    slotA: $('#yb-slot-a'),
    slotB: $('#yb-slot-b'),
    spine: $('#yb-spine-crease'),
    shadow: $('#yb-cast-shadow'),
    leaf: $('#yb-turn-leaf'),
    leafFront: $('#yb-leaf-front'),
    leafBack: $('#yb-leaf-back')
  };
}

function bindStageProfiles(rootEl) {
  rootEl.querySelectorAll('[data-profile-id]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      openProfile(btn.dataset.profileId);
    });
  });
}

function updateBookChrome() {
  const viewIdx = getCurrentViewIdx();
  const view = ybViews[viewIdx];
  $('#yb-spread-indicator').textContent = getViewLabel(view);
  $('#yb-page-fraction').textContent = `${viewIdx + 1} / ${Math.max(1, ybViews.length)}`;
  const scrubber = $('#yb-scrubber');
  if (scrubber) {
    scrubber.max = Math.max(0, ybViews.length - 1);
    scrubber.value = viewIdx;
  }
  $('#yb-prev-btn').disabled = viewIdx <= 0;
  $('#yb-next-btn').disabled = viewIdx >= ybViews.length - 1;
}

function renderCurrentBookView() {
  if (!ybViews.length) return;
  const dom = ensureBookShell();
  if (!dom) return;

  const viewIdx = getCurrentViewIdx();
  const view = ybViews[viewIdx];
  const hasPrev = viewIdx > 0;
  const hasNext = viewIdx < ybViews.length - 1;

  // Hide any active leaf cleanly
  dom.leaf.className = 'yb-turn-leaf is-hidden';
  dom.leaf.style.transform = '';
  dom.leaf.style.opacity = '';
  dom.shadow.classList.remove('is-active');

  if (view.kind === 'cover') {
    dom.shell.className = 'yb-book-shell mode-cover';
    dom.slotA.innerHTML = renderSinglePageInner(ybPages[view.indices[0]], 'yb-page-single', false, false);
    dom.slotB.classList.add('hidden');
    dom.spine.classList.add('hidden');
  } else if (view.kind === 'single') {
    dom.shell.className = 'yb-book-shell mode-single';
    dom.slotA.innerHTML = renderSinglePageInner(ybPages[view.indices[0]], 'yb-page-single', hasPrev, hasNext);
    dom.slotB.classList.add('hidden');
    dom.spine.classList.add('hidden');
  } else {
    dom.shell.className = 'yb-book-shell mode-spread';
    dom.slotA.innerHTML = renderSinglePageInner(ybPages[view.indices[0]], 'yb-page-left', hasPrev, false);
    dom.slotB.innerHTML = renderSinglePageInner(ybPages[view.indices[1]], 'yb-page-right', false, hasNext);
    dom.slotB.classList.remove('hidden');
    dom.spine.classList.remove('hidden');
  }

  bindStageProfiles(dom.shell);
  updateBookChrome();
  preloadAdjacentPages(viewIdx);
}

// Butter-Smooth 60fps Hardware-Accelerated Slow 3D Page Turn (ZERO lucide scan, ZERO flash!)
function animateBookTurn(fromViewIdx, toViewIdx) {
  if (fromViewIdx === toViewIdx) return;
  const dom = ensureBookShell();
  const fromView = ybViews[fromViewIdx];
  const toView = ybViews[toViewIdx];
  if (!dom || !fromView || !toView) return;

  // If user clicks quickly mid-turn, cancel previous turn cleanly so it feels responsive!
  if (ybFlipTimer) {
    clearTimeout(ybFlipTimer);
    ybFlipTimer = null;
    ybIsAnimating = false;
  }

  const isNext = toViewIdx > fromViewIdx;
  const hasPrevAfter = toViewIdx > 0;
  const hasNextAfter = toViewIdx < ybViews.length - 1;
  ybIsAnimating = true;
  ybCurrentPageIdx = toView.indices[0];
  playPageTurnSound();
  updateBookChrome();
  preloadAdjacentPages(toViewIdx);

  let activeEndHandler = null;
  const finishTurn = (finalSlotUpdate) => {
    clearTimeout(ybFlipTimer);
    ybFlipTimer = null;
    if (activeEndHandler) {
      dom.leaf.removeEventListener('transitionend', activeEndHandler);
      activeEndHandler = null;
    }
    if (finalSlotUpdate) finalSlotUpdate();
    dom.leaf.className = 'yb-turn-leaf is-hidden';
    dom.leaf.style.transform = '';
    dom.leaf.style.opacity = '';
    dom.shadow.classList.remove('is-active');
    ybIsAnimating = false;
    bindStageProfiles(dom.shell);
  };

  // CASE A: 2-Page Spread -> 2-Page Spread (Double-Sided GPU Turning Leaf Around Center Spine!)
  if (fromView.kind === 'spread' && toView.kind === 'spread') {
    const fromL = ybPages[fromView.indices[0]];
    const fromR = ybPages[fromView.indices[1]];
    const toL = ybPages[toView.indices[0]];
    const toR = ybPages[toView.indices[1]];

    dom.shell.className = 'yb-book-shell mode-spread';
    dom.slotB.classList.remove('hidden');
    dom.spine.classList.remove('hidden');

    // Only update the revealed side underneath BEFORE flipping (other side stays untouched -> zero flicker!)
    if (isNext) {
      dom.slotB.innerHTML = renderSinglePageInner(toR, 'yb-page-right', false, hasNextAfter);
      dom.leafFront.innerHTML = renderSinglePageInner(fromR, 'yb-page-right', false, false);
      dom.leafBack.innerHTML = renderSinglePageInner(toL, 'yb-page-left', hasPrevAfter, false);
      dom.leaf.className = 'yb-turn-leaf pos-right';
      dom.leaf.style.transform = 'rotateY(0deg)';
      dom.leaf.style.opacity = '1';
    } else {
      dom.slotA.innerHTML = renderSinglePageInner(toL, 'yb-page-left', hasPrevAfter, false);
      dom.leafFront.innerHTML = renderSinglePageInner(fromL, 'yb-page-left', false, false);
      dom.leafBack.innerHTML = renderSinglePageInner(toR, 'yb-page-right', false, hasNextAfter);
      dom.leaf.className = 'yb-turn-leaf pos-left';
      dom.leaf.style.transform = 'rotateY(0deg)';
      dom.leaf.style.opacity = '1';
    }

    // Double-rAF guarantees frame 0 is painted before GPU transition starts -> SILKY 60FPS!
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        dom.shadow.classList.add('is-active');
        dom.leaf.classList.add('is-turning');
        dom.leaf.style.transform = isNext ? 'rotateY(-180deg)' : 'rotateY(180deg)';
      });
    });

    const completeA = () => {
      finishTurn(() => {
        if (isNext) dom.slotA.innerHTML = renderSinglePageInner(toL, 'yb-page-left', hasPrevAfter, false);
        else dom.slotB.innerHTML = renderSinglePageInner(toR, 'yb-page-right', false, hasNextAfter);
      });
    };
    activeEndHandler = e => {
      if (e.target !== dom.leaf || e.propertyName !== 'transform') return;
      completeA();
    };
    dom.leaf.addEventListener('transitionend', activeEndHandler);
    ybFlipTimer = setTimeout(completeA, FLIP_DURATION_MS + 80);
    return;
  }

  // CASE B: Single-Page Mode OR Cover <-> Open Book (Silky Left-Spine Single Leaf Swing!)
  const fromPage = ybPages[fromView.indices[0]];
  const toPage = ybPages[toView.indices[0]];
  const isFinalSpread = toView.kind === 'spread';
  const isFinalCover = toView.kind === 'cover';

  dom.shell.className = `yb-book-shell ${fromView.kind === 'cover' && isFinalCover ? 'mode-cover' : 'mode-single'}`;
  dom.slotB.classList.add('hidden');
  dom.spine.classList.add('hidden');

  if (isNext) {
    // Target sits underneath while outgoing page smoothly swings open to the left
    dom.slotA.innerHTML = renderSinglePageInner(toPage, 'yb-page-single', hasPrevAfter, hasNextAfter);
    dom.leafFront.innerHTML = renderSinglePageInner(fromPage, 'yb-page-single', false, false);
    dom.leafBack.innerHTML = '<div class="w-full h-full" style="background:linear-gradient(90deg,#efe7d6 0%,#fffdf8 100%)"></div>';
    dom.leaf.className = 'yb-turn-leaf pos-full';
    dom.leaf.style.transform = 'rotateY(0deg)';
    dom.leaf.style.opacity = '1';

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        dom.shadow.classList.add('is-active');
        dom.leaf.classList.add('is-turning');
        dom.leaf.style.transform = 'rotateY(-155deg)';
        dom.leaf.style.opacity = '0.08';
      });
    });
  } else {
    // Incoming page swings smoothly back from left into place over outgoing page
    dom.slotA.innerHTML = renderSinglePageInner(fromPage, 'yb-page-single', false, false);
    dom.leafFront.innerHTML = renderSinglePageInner(toPage, 'yb-page-single', hasPrevAfter, hasNextAfter);
    dom.leafBack.innerHTML = '<div class="w-full h-full" style="background:linear-gradient(90deg,#efe7d6 0%,#fffdf8 100%)"></div>';
    dom.leaf.className = 'yb-turn-leaf pos-full';
    dom.leaf.style.transform = 'rotateY(-145deg)';
    dom.leaf.style.opacity = '0.2';

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        dom.shadow.classList.add('is-active');
        dom.leaf.classList.add('is-turning');
        dom.leaf.style.transform = 'rotateY(0deg)';
        dom.leaf.style.opacity = '1';
      });
    });
  }

  const completeB = () => {
    finishTurn(() => {
      if (isFinalSpread || isFinalCover) {
        renderCurrentBookView();
      } else if (!isNext) {
        dom.slotA.innerHTML = renderSinglePageInner(toPage, 'yb-page-single', hasPrevAfter, hasNextAfter);
      }
    });
  };
  activeEndHandler = e => {
    if (e.target !== dom.leaf || e.propertyName !== 'transform') return;
    completeB();
  };
  dom.leaf.addEventListener('transitionend', activeEndHandler);
  ybFlipTimer = setTimeout(completeB, FLIP_DURATION_MS + 80);
}

window.flipNext = () => {
  const cur = getCurrentViewIdx();
  if (cur < ybViews.length - 1) animateBookTurn(cur, cur + 1);
};
window.flipPrev = () => {
  const cur = getCurrentViewIdx();
  if (cur > 0) animateBookTurn(cur, cur - 1);
};
window.jumpToPageIndex = pageIdx => {
  const targetPage = Math.max(0, Math.min(ybPages.length - 1, Number(pageIdx) || 0));
  const curView = getCurrentViewIdx();
  const targetView = ybViews.findIndex(v => v.indices.includes(targetPage));
  if (targetView >= 0 && targetView !== curView) {
    animateBookTurn(curView, targetView);
  } else {
    ybCurrentPageIdx = targetPage;
    renderCurrentBookView();
  }
};

function syncBookLayoutButtons() {
  document.querySelectorAll('[data-book-layout]').forEach(btn => {
    const active = btn.dataset.bookLayout === ybBookLayout;
    const extraHide = btn.dataset.bookLayout === 'spread' ? 'hidden md:inline-flex' : 'inline-flex';
    btn.className = active
      ? `book-layout-btn ${extraHide} items-center gap-1 px-2.5 py-1 rounded-full bg-stone-900 text-white transition-all`
      : `book-layout-btn ${extraHide} items-center gap-1 px-2.5 py-1 rounded-full text-stone-600 hover:text-stone-900 transition-all`;
  });
}

function setBookLayout(mode) {
  const next = mode === 'single' || window.innerWidth < 768 ? 'single' : 'spread';
  ybBookLayout = next;
  ybViews = computeViews();
  syncBookLayoutButtons();
  if (viewMode === 'book') renderCurrentBookView();
}

/* ==========================================================================
   GRID VIEW RENDERER + MAIN RENDER PIPELINE
   ========================================================================== */
function cardHtml(x) {
  const photo = x.photo || placeholderAvatar(x.fullName);
  const career = x.currentPosition || x.occupation || '';
  const org = x.organization || '';
  return `<button type="button" data-profile-id="${esc(x.id)}" class="alumni-card bento p-3.5 text-left w-full group hover:-translate-y-0.5 transition-all">
    <div class="relative aspect-square rounded-2xl overflow-hidden bg-stone-100">
      <img src="${esc(photo)}" onerror="this.src='${placeholderAvatar(x.fullName)}'" class="w-full h-full object-cover object-top" alt="${esc(x.fullName)}" loading="lazy">
      ${x.featured ? '<span class="absolute top-2 right-2 bg-amber-400 text-stone-950 text-[10px] font-bold px-2 py-0.5 rounded-full">★</span>' : ''}
      ${x.isRoyalScholarship ? '<span class="absolute bottom-2 left-2 bg-stone-900/85 text-amber-300 text-[10px] font-semibold px-2 py-0.5 rounded-full">ทุนเฉลิมราชกุมารี</span>' : ''}
    </div>
    <div class="mt-3">
      <span class="inline-flex text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/70 px-2 py-0.5 rounded-full">${esc(batchLabel(x.batch))}</span>
      <h3 class="font-display font-semibold text-stone-900 mt-1.5 group-hover:text-amber-700 transition-colors line-clamp-2 text-sm">${esc(x.fullName || '-')}</h3>
      ${career ? `<p class="text-xs text-stone-600 mt-0.5 line-clamp-1">${esc(career)}</p>` : ''}
      ${org ? `<p class="text-[11px] text-stone-400 mt-0.5 line-clamp-1">${esc(org)}</p>` : ''}
    </div>
  </button>`;
}

function render(jumpToContent = true) {
  const list = getFiltered();
  $('#stat-visible').textContent = list.length.toLocaleString('th-TH');
  const dir = $('#directory');
  const empty = $('#empty-state');
  const ybSection = $('#yearbook-section');
  const gridSection = $('#grid-view-section');

  if (!list.length) {
    dir.innerHTML = '';
    ybSection.classList.add('hidden');
    gridSection.classList.add('hidden');
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  // 1. Render Bento Grid / Print container
  const selected = $('#batch-filter').value;
  const groups = new Map();
  list.forEach(x => {
    const b = batchLabel(x.batch);
    if (!groups.has(b)) groups.set(b, []);
    groups.get(b).push(x);
  });
  const keys = [...groups.keys()].sort((a, b) => collator.compare(b, a));
  dir.innerHTML = keys.map(batch => {
    const members = groups.get(batch);
    return `<section data-batch="${esc(batch)}">
      <div class="flex items-end justify-between gap-3 mb-4">
        <div><p class="font-num text-[10px] font-semibold text-stone-400 uppercase tracking-[0.18em]">CLASS DIRECTORY</p><h2 class="font-display text-xl sm:text-2xl font-semibold text-stone-900 mt-0.5">${esc(batch)}</h2></div>
        <span class="text-xs font-semibold bg-white text-stone-700 border border-stone-200 px-3 py-1 rounded-full">${members.length.toLocaleString('th-TH')}</span>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">${members.map(cardHtml).join('')}</div>
    </section>`;
  }).join('');
  dir.querySelectorAll('[data-profile-id]').forEach(btn => btn.addEventListener('click', () => openProfile(btn.dataset.profileId)));
  $('#print-filter-label').textContent = selected ? `รุ่น: ${selected}` : 'ทุกรุ่น';

  // 2. Build Pages & Views
  const built = buildBookPages(list);
  ybPages = built.pages;
  ybChapterMap = built.chapters;
  ybViews = computeViews();

  const chapterSelect = $('#yb-chapter-jump');
  if (chapterSelect) {
    chapterSelect.innerHTML = `<option value="">${esc(ALUMNI_I18N[currentLang].jumpChapter)}</option>` +
      ybChapterMap.map(ch => `<option value="${ch.pageIndex}">${esc(ch.batch)} (${ch.count})</option>`).join('');
  }

  const hasFilter = Boolean($('#search-input').value.trim() || selected || directoryMode === 'scholarship');
  if (jumpToContent && hasFilter && ybPages.length > 3) {
    ybCurrentPageIdx = 3;
  } else {
    ybCurrentPageIdx = Math.min(ybCurrentPageIdx, Math.max(0, ybPages.length - 1));
  }

  ybSection.classList.toggle('hidden', viewMode !== 'book');
  gridSection.classList.toggle('hidden', viewMode !== 'grid');

  if (viewMode === 'book') renderCurrentBookView();
  if (window.lucide) lucide.createIcons();
}

/* ==========================================================================
   PROFILE MODAL + SHAREABLE PNG CARD GENERATOR (1080x1350)
   ========================================================================== */
function openProfile(id) {
  const x = combined.find(r => String(r.id) === String(id));
  if (!x) return;
  activeProfileRecord = x;
  const photoEl = $('#profile-photo');
  photoEl.src = x.photo || placeholderAvatar(x.fullName);
  photoEl.onerror = () => { photoEl.src = placeholderAvatar(x.fullName); };
  $('#profile-name').textContent = x.fullName || '-';
  $('#profile-career').textContent = x.currentPosition || x.occupation || '';
  $('#profile-org').textContent = x.organization || '';

  const badges = [`<span class="text-[11px] font-semibold bg-stone-900 text-white px-2.5 py-0.5 rounded-full">${esc(batchLabel(x.batch))}</span>`];
  if (x.graduationYear) badges.push(`<span class="text-[11px] font-semibold bg-stone-100 text-stone-700 px-2.5 py-0.5 rounded-full">จบปี ${esc(x.graduationYear)}</span>`);
  if (x.graduationLevel) badges.push(`<span class="text-[11px] font-semibold bg-stone-100 text-stone-700 px-2.5 py-0.5 rounded-full">${esc(x.graduationLevel)}</span>`);
  if (x.nakthamLevel) badges.push(`<span class="text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-full">นักธรรม ${esc(x.nakthamLevel)}</span>`);
  if (x.paliLevel) badges.push(`<span class="text-[11px] font-semibold bg-stone-100 text-stone-700 px-2.5 py-0.5 rounded-full">${esc(x.paliLevel)}</span>`);
  if (x.isRoyalScholarship) badges.push(`<span class="text-[11px] font-semibold bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full">ทุนเฉลิมราชกุมารี</span>`);
  $('#profile-badges').innerHTML = badges.join('');

  setBioAccordion(x.bio);
  setBlock('#profile-education-wrap', '#profile-education', x.education);

  const pathWrap = $('#profile-pathway-wrap'), pathBox = $('#profile-pathway');
  const pathBits = [];
  if (x.furtherStudyInstitution) pathBits.push(`<div><strong>สถาบัน:</strong> ${esc(x.furtherStudyInstitution)}</div>`);
  if (x.faculty || x.major) pathBits.push(`<div><strong>คณะ/สาขา:</strong> ${esc([x.faculty, x.major].filter(Boolean).join(' • '))}</div>`);
  if (x.degreeLevel || x.studyStartYear || x.studyEndYear) pathBits.push(`<div><strong>ระดับ/ช่วงเวลา:</strong> ${esc([x.degreeLevel, (x.studyStartYear || x.studyEndYear) ? `พ.ศ. ${x.studyStartYear || '?'}–${x.studyEndYear || '?'}` : ''].filter(Boolean).join(' • '))}</div>`);
  if (x.careerGroup) pathBits.push(`<div><strong>กลุ่มอาชีพ:</strong> ${esc(x.careerGroup)}</div>`);
  if (pathBits.length) { pathBox.innerHTML = pathBits.join(''); pathWrap.classList.remove('hidden'); } else pathWrap.classList.add('hidden');

  const contact = $('#profile-contact-wrap');
  contact.innerHTML = '';
  if (x.showContact) {
    if (x.phone) contact.innerHTML += `<a href="tel:${esc(String(x.phone).replace(/[^0-9+]/g, ''))}" class="inline-flex items-center gap-1.5 bg-stone-100 text-stone-800 px-3.5 py-1.5 rounded-full text-xs font-semibold"><i data-lucide="phone" class="w-3.5 h-3.5"></i>${esc(x.phone)}</a>`;
    if (x.email) contact.innerHTML += `<a href="mailto:${esc(x.email)}" class="inline-flex items-center gap-1.5 bg-stone-100 text-stone-800 px-3.5 py-1.5 rounded-full text-xs font-semibold"><i data-lucide="mail" class="w-3.5 h-3.5"></i>${esc(x.email)}</a>`;
    if (x.facebookUrl) contact.innerHTML += `<a href="${esc(x.facebookUrl)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 bg-stone-100 text-stone-800 px-3.5 py-1.5 rounded-full text-xs font-semibold"><i data-lucide="external-link" class="w-3.5 h-3.5"></i>Facebook</a>`;
  }
  contact.classList.toggle('hidden', !contact.children.length);

  const modal = $('#profile-modal');
  modal.classList.remove('hidden'); modal.classList.add('flex');
  document.body.style.overflow = 'hidden';
  if (window.lucide) lucide.createIcons();
}

function setBioAccordion(value) {
  const wrap = $('#profile-bio-wrap'), el = $('#profile-bio'), toggle = $('#profile-bio-toggle-text');
  const text = String(value || '').trim();
  if (!text) { wrap.classList.add('hidden'); wrap.open = false; return; }
  el.textContent = text;
  wrap.classList.remove('hidden');
  wrap.open = text.length <= 220;
  const sync = () => { if (toggle) toggle.textContent = wrap.open ? 'ซ่อนรายละเอียด' : 'ดูรายละเอียด'; };
  sync();
  if (!wrap.dataset.toggleBound) { wrap.addEventListener('toggle', sync); wrap.dataset.toggleBound = '1'; }
}

function setBlock(wrapSel, textSel, value) {
  const wrap = $(wrapSel), el = $(textSel);
  if (String(value || '').trim()) { el.textContent = value; wrap.classList.remove('hidden'); }
  else wrap.classList.add('hidden');
}

function closeProfile() {
  const m = $('#profile-modal');
  m.classList.add('hidden'); m.classList.remove('flex');
  document.body.style.overflow = ybFullscreen ? 'hidden' : '';
}

function renderError(msg) {
  $('#yearbook-stage').innerHTML = `<div class="bento p-10 text-center text-red-600 text-sm font-semibold">${esc(msg)}</div>`;
  $('#directory').innerHTML = `<div class="bento p-10 text-center text-red-600 text-sm font-semibold">${esc(msg)}</div>`;
}

// PNG Card Export
function loadCorsImage(url) {
  return new Promise(resolve => {
    if (!url) return resolve(null);
    const img = new Image(); img.crossOrigin = 'anonymous'; img.referrerPolicy = 'no-referrer';
    const t = setTimeout(() => resolve(null), 3500);
    img.onload = () => { clearTimeout(t); resolve(img); };
    img.onerror = () => { clearTimeout(t); resolve(null); };
    img.src = url;
  });
}
function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
  const words = String(text || '').split(/\s+/);
  let line = '', lines = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      line = words[i]; lines++;
      if (lines >= maxLines - 1) break;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}
async function generateAlumniCardPng(x) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
  if (ybCoverTheme === 'crimson') { bg.addColorStop(0, '#4b1518'); bg.addColorStop(1, '#1a080a'); }
  else if (ybCoverTheme === 'ivory') { bg.addColorStop(0, '#fffdf8'); bg.addColorStop(1, '#e8dcc6'); }
  else { bg.addColorStop(0, '#16243a'); bg.addColorStop(1, '#0e1420'); }
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1350);

  const isLight = ybCoverTheme === 'ivory';
  const gold = isLight ? '#9a5b13' : '#e7c06f';
  const textMain = isLight ? '#181410' : '#ffffff';
  const textSub = isLight ? '#5a4630' : '#d6d3d1';

  ctx.strokeStyle = gold; ctx.lineWidth = 4; ctx.strokeRect(48, 48, 984, 1254);
  ctx.lineWidth = 1.5; ctx.globalAlpha = 0.45; ctx.strokeRect(66, 66, 948, 1218); ctx.globalAlpha = 1;

  ctx.textAlign = 'center';
  ctx.fillStyle = gold; ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('WNW DIGITAL ALUMNI YEARBOOK', 540, 138);
  ctx.fillStyle = textMain; ctx.font = '700 40px "Prompt", "Noto Sans Thai", sans-serif';
  ctx.fillText(schoolSettings?.info?.nameTh || 'โรงเรียนวัดหนองแวงวิทยา', 540, 198);

  const cx = 540, cy = 445, r = 178;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r + 9, 0, Math.PI * 2); ctx.strokeStyle = gold; ctx.lineWidth = 5; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  const img = await loadCorsImage(x.photo);
  if (img) {
    const sc = Math.max((r * 2) / img.width, (r * 2) / img.height);
    ctx.drawImage(img, cx - (img.width * sc) / 2, cy - r, img.width * sc, img.height * sc);
  } else {
    ctx.fillStyle = isLight ? '#e8dbc4' : '#253247'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = gold; ctx.font = '700 108px "Prompt", sans-serif';
    ctx.fillText(String(x.fullName || 'ศ').trim().slice(0, 2), cx, cy + 36);
  }
  ctx.restore();

  const bTxt = batchLabel(x.batch);
  ctx.font = '700 28px "Prompt", "Noto Sans Thai", sans-serif';
  const pw = Math.min(700, Math.max(220, ctx.measureText(bTxt).width + 68));
  ctx.fillStyle = '#c68d2e'; ctx.beginPath(); ctx.roundRect(540 - pw / 2, 668, pw, 58, 29); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillText(bTxt, 540, 707);

  ctx.fillStyle = textMain; ctx.font = '700 50px "Prompt", "Noto Sans Thai", sans-serif';
  wrapCanvasText(ctx, x.fullName || '-', 540, 810, 860, 62, 2);
  ctx.fillStyle = gold; ctx.font = '600 32px "Noto Sans Thai", sans-serif';
  wrapCanvasText(ctx, x.currentPosition || x.occupation || 'ศิษย์เก่าโรงเรียนวัดหนองแวงวิทยา', 540, 915, 840, 44, 2);
  if (x.organization || x.furtherStudyInstitution) {
    ctx.fillStyle = textSub; ctx.font = '500 26px "Noto Sans Thai", sans-serif';
    wrapCanvasText(ctx, x.organization || x.furtherStudyInstitution, 540, 1005, 820, 38, 2);
  }
  ctx.fillStyle = textSub; ctx.font = '500 24px "Noto Sans Thai", sans-serif';
  ctx.fillText('สมุดทำเนียบรุ่นออนไลน์ • wnw-vit.site', 540, 1244);
  return canvas;
}

/* ==========================================================================
   EVENT LISTENERS & RESPONSIVE MOBILE AUTO-FIT
   ========================================================================== */
$('#toggle-filter-btn')?.addEventListener('click', () => {
  $('#filter-drawer')?.classList.toggle('hidden');
});
$('#search-input')?.addEventListener('input', () => render(true));
$('#batch-filter')?.addEventListener('change', () => render(true));
$('#print-btn')?.addEventListener('click', () => window.print());

document.querySelectorAll('[data-view-mode]').forEach(btn => btn.addEventListener('click', () => {
  viewMode = btn.dataset.viewMode || 'book';
  document.querySelectorAll('[data-view-mode]').forEach(b => {
    const active = b.dataset.viewMode === viewMode;
    b.className = active
      ? 'inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full font-semibold bg-stone-900 text-white transition-all'
      : 'inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full font-semibold text-stone-600 hover:text-stone-900 transition-all';
  });
  render(false);
}));

document.querySelectorAll('[data-directory-mode]').forEach(btn => btn.addEventListener('click', () => {
  directoryMode = btn.dataset.directoryMode || 'all';
  document.querySelectorAll('.directory-mode-btn').forEach(x => {
    const active = x.dataset.directoryMode === directoryMode;
    x.className = active
      ? 'directory-mode-btn px-3.5 py-1.5 rounded-full bg-stone-900 text-white text-xs font-semibold inline-flex items-center gap-1.5'
      : 'directory-mode-btn px-3.5 py-1.5 rounded-full bg-stone-100 text-stone-700 text-xs font-semibold inline-flex items-center gap-1.5';
  });
  render(true);
}));

document.querySelectorAll('[data-book-layout]').forEach(btn => btn.addEventListener('click', () => {
  setBookLayout(btn.dataset.bookLayout);
}));

// Auto-switch to single-page mode on narrow mobile viewports so book ratio stays authentic!
window.addEventListener('resize', () => {
  if (window.innerWidth < 768 && ybBookLayout !== 'single') setBookLayout('single');
});

// Cover Theme Picker
function syncCoverThemeButtons() {
  document.querySelectorAll('[data-cover-theme]').forEach(btn => {
    const active = btn.dataset.coverTheme === ybCoverTheme;
    btn.classList.toggle('ring-2', active);
    btn.classList.toggle('ring-amber-500', active);
    btn.classList.toggle('ring-offset-1', active);
  });
}
document.querySelectorAll('[data-cover-theme]').forEach(btn => btn.addEventListener('click', () => {
  ybCoverTheme = btn.dataset.coverTheme || 'navy';
  try { localStorage.setItem('wnw_yb_cover_theme', ybCoverTheme); } catch (_) {}
  syncCoverThemeButtons();
  if (viewMode === 'book') renderCurrentBookView();
}));
syncCoverThemeButtons();

// Book Navigation Controls
$('#yb-prev-btn')?.addEventListener('click', () => window.flipPrev());
$('#yb-next-btn')?.addEventListener('click', () => window.flipNext());
$('#yb-btn-cover')?.addEventListener('click', () => window.jumpToPageIndex(0));
$('#yb-btn-toc')?.addEventListener('click', () => window.jumpToPageIndex(ybBookLayout === 'single' ? 2 : 1));
$('#yb-chapter-jump')?.addEventListener('change', e => {
  if (e.target.value !== '') { window.jumpToPageIndex(Number(e.target.value)); e.target.value = ''; }
});
$('#yb-scrubber')?.addEventListener('input', e => {
  const vIdx = Number(e.target.value) || 0;
  if (ybViews[vIdx]) {
    ybCurrentPageIdx = ybViews[vIdx].indices[0];
    renderCurrentBookView();
  }
});
$('#yb-sound-btn')?.addEventListener('click', () => {
  ybSoundEnabled = !ybSoundEnabled;
  $('#yb-sound-icon')?.setAttribute('data-lucide', ybSoundEnabled ? 'volume-2' : 'volume-x');
  if (window.lucide) lucide.createIcons();
});
$('#yb-fullscreen-btn')?.addEventListener('click', () => {
  ybFullscreen = !ybFullscreen;
  $('#yearbook-section').classList.toggle('is-immersive', ybFullscreen);
  $('#yb-fullscreen-label').textContent = ybFullscreen ? ALUMNI_I18N[currentLang].btnExitFullscreen : ALUMNI_I18N[currentLang].btnFullscreen;
  $('#yb-fullscreen-icon')?.setAttribute('data-lucide', ybFullscreen ? 'minimize-2' : 'maximize-2');
  document.body.style.overflow = ybFullscreen ? 'hidden' : '';
  if (window.lucide) lucide.createIcons();
});

// Touch Swipe Left/Right to Slowly Turn Pages on Mobile!
const stageEl = $('#yearbook-stage');
stageEl?.addEventListener('touchstart', e => {
  ybTouchStartX = e.changedTouches[0].screenX;
  ybTouchStartY = e.changedTouches[0].screenY;
}, { passive: true });
stageEl?.addEventListener('touchend', e => {
  const dx = e.changedTouches[0].screenX - ybTouchStartX;
  const dy = e.changedTouches[0].screenY - ybTouchStartY;
  if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.2) {
    if (dx < 0) window.flipNext();
    else window.flipPrev();
  }
}, { passive: true });

// PNG Card & Copy Link
$('#download-alumni-card-btn')?.addEventListener('click', async () => {
  if (!activeProfileRecord) return;
  const btn = $('#download-alumni-card-btn');
  const prev = btn.innerHTML;
  btn.disabled = true; btn.textContent = '...';
  try {
    const canvas = await generateAlumniCardPng(activeProfileRecord);
    const safe = String(activeProfileRecord.fullName || 'alumni').replace(/[^a-zA-Z0-9ก-๙_-]+/g, '-').slice(0, 40);
    const fname = `wnw-alumni-${safe}.png`;
    canvas.toBlob(async blob => {
      if (!blob) return;
      try {
        const file = new File([blob], fname, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] }) && window.innerWidth < 768) {
          await navigator.share({ files: [file], title: `${activeProfileRecord.fullName} — WNW Yearbook` });
          return;
        }
      } catch (_) {}
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = fname;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }, 'image/png');
  } finally {
    btn.disabled = false; btn.innerHTML = prev;
    if (window.lucide) lucide.createIcons();
  }
});
$('#copy-alumni-link-btn')?.addEventListener('click', async () => {
  if (!activeProfileRecord) return;
  const url = `${window.location.origin}${window.location.pathname}?profile=${encodeURIComponent(activeProfileRecord.id)}`;
  try {
    await navigator.clipboard.writeText(url);
    const btn = $('#copy-alumni-link-btn');
    const prev = btn.innerHTML;
    btn.textContent = currentLang === 'en' ? 'Copied!' : 'คัดลอกแล้ว!';
    setTimeout(() => { btn.innerHTML = prev; if (window.lucide) lucide.createIcons(); }, 1600);
  } catch (_) {}
});

document.querySelectorAll('[data-close-profile]').forEach(x => x.addEventListener('click', closeProfile));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeProfile();
    if (ybFullscreen) $('#yb-fullscreen-btn').click();
  }
  const modalOpen = !$('#profile-modal').classList.contains('hidden');
  const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  if (!modalOpen && !typing && viewMode === 'book') {
    if (e.key === 'ArrowRight') window.flipNext();
    else if (e.key === 'ArrowLeft') window.flipPrev();
  }
});

// Boot
syncBookLayoutButtons();
window.setAlumniLang(currentLang);
if (window.lucide) lucide.createIcons();
loadData();
