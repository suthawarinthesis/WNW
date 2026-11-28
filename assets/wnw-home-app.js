/* ==========================================================================
   WNW Focused Homepage Engine (v2 — Clean Subweb Architecture + Bug-Fixed)
   ========================================================================== */

let HOME_ALUMNI = [];
let homeAlumniAnimationFrame = null;
let homeAlumniPaused = false;
let totalStaffCount = 0;

// Hero Slideshow State
let heroSlideUrls = [];
let heroCurrentIdx = 0;
let heroInterval = null;
let heroPaused = false;
let heroCleanMode = false;
let heroInitToken = 0;

// Promo Slider State
let currentPromoIdx = 0;
let promoInterval = null;
let activePromoUrls = [];
let promoInitToken = 0;
window.prevPromo = () => {};
window.nextPromo = () => {};

// Interactive Wisdom Deck (2-in-1 Pali + Dhamma)
const EXTRA_PALI_WORDS = [
  { word: 'ปญฺญา', reading: 'ปัน-ยา', meaning: 'ความรอบรู้, ความเข้าใจแจ่มแจ้ง' },
  { word: 'สติ', reading: 'สะ-ติ', meaning: 'ความระลึกได้, ความไม่ประมาท' },
  { word: 'เมตฺตา', reading: 'เมด-ตา', meaning: 'ความรักใคร่ปรารถนาดีต่อผู้อื่น' },
  { word: 'ขนฺติ', reading: 'ขัน-ติ', meaning: 'ความอดทนอดกลั้น' },
  { word: 'กตญฺญู', reading: 'กะ-ตัน-ยู', meaning: 'ความรู้อุปการคุณที่ผู้อื่นทำไว้' },
  { word: 'สามคฺคี', reading: 'สา-มัก-คี', meaning: 'ความพร้อมเพรียง, ความปรองดอง' }
];

const EXTRA_DHAMMA_QUOTES = [
  { pali: 'วิริเยน ทุกฺขมจฺเจติ', thai: 'บุคคลจะล่วงทุกข์ได้เพราะความเพียร' },
  { pali: 'สุโข ปุญฺญสฺส อุจฺจโย', thai: 'การสั่งสมบุญ นำความสุขมาให้' },
  { pali: 'อตฺตา หิ อตฺตโน นาโถ', thai: 'ตนแล เป็นที่พึ่งแห่งตน' },
  { pali: 'สพฺพทานํ ธมฺมทานํ ชินาติ', thai: 'การให้ธรรมะเป็นทาน ย่อมชนะการให้ทั้งปวง' }
];

let paliDeck = [];
let paliIdx = 0;
let dhammaDeck = [];
let dhammaIdx = 0;
let activeWisdomTab = 'pali';
let toastTimer = null;

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function showToast(message) {
  const toast = document.getElementById('wnw-toast');
  const text = document.getElementById('wnw-toast-text');
  if (!toast || !text) return;
  text.textContent = message;
  toast.classList.remove('opacity-0', 'pointer-events-none', 'translate-y-4');
  toast.classList.add('opacity-100', 'translate-y-0');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('opacity-0', 'pointer-events-none', 'translate-y-4');
    toast.classList.remove('opacity-100', 'translate-y-0');
  }, 2400);
}

async function copyTextToClipboard(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg || 'คัดลอกเรียบร้อยแล้ว');
  } catch (_) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast(successMsg || 'คัดลอกเรียบร้อยแล้ว'); } catch (__) {}
    ta.remove();
  }
}

function normalizeImageUrl(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!url) return '';
  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
  if (driveMatch) return `https://drive.google.com/uc?export=view&id=${driveMatch[1]}`;
  try {
    const parsed = new URL(url);
    const id = parsed.searchParams.get('id');
    if (/drive\.google\.com$/i.test(parsed.hostname) && id) return `https://drive.google.com/uc?export=view&id=${id}`;
  } catch (_) {}
  return url;
}

function canLoadImage(url, timeoutMs = 3500) {
  return new Promise(resolve => {
    if (!url) return resolve(false);
    const img = new Image();
    let settled = false;
    const finish = ok => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(ok);
    };
    const timer = setTimeout(() => finish(false), timeoutMs);
    img.onload = () => finish(img.naturalWidth > 0 && img.naturalHeight > 0);
    img.onerror = () => finish(false);
    img.src = url;
  });
}

// --- Boot ---
window.addEventListener('pageshow', () => {
  const visibleModal = document.querySelector('.fixed.inset-0.flex:not(#intro-splash)');
  if (!visibleModal && !document.documentElement.classList.contains('intro-boot')) {
    document.body.style.overflow = '';
  }
});

document.addEventListener('DOMContentLoaded', async () => {
  const safeRun = (label, fn) => {
    try { return fn(); }
    catch (err) { console.error(`[Home] ${label}:`, err); return null; }
  };

  safeRun('scroll', initScrollEffects);
  safeRun('spotlight', initBentoSpotlight);
  safeRun('reveal', initRevealObserver);
  safeRun('mobile', initMobileMenu);
  safeRun('shortcuts', initKeyboardShortcuts);
  safeRun('clock', () => { updateDateTime(); setInterval(updateDateTime, 30000); });
  safeRun('year', () => { const y = document.getElementById('current-year'); if (y) y.textContent = new Date().getFullYear(); });

  renderAllSections(safeRun);
  await loadRemoteData();
  renderAllSections(safeRun);

  Promise.resolve().then(() => initHeroSlideshow()).catch(() => {});
  Promise.resolve().then(() => initPromoSlider()).catch(() => showPromoFallbackMessage('ไม่สามารถโหลดภาพประชาสัมพันธ์ได้', 'ส่วนอื่นยังใช้งานได้ตามปกติ'));
});

function renderAllSections(safeRun) {
  safeRun('intro', initIntroPage);
  safeRun('announcement', initAnnouncement);
  safeRun('basic', renderBasicInfo);
  safeRun('stats', renderStatsAndLinks);
  safeRun('news', renderNews);
  safeRun('alumni', renderHomeAlumni);
  safeRun('env', renderEnvironment);
  safeRun('wisdom', initWisdomDecks);
  safeRun('countdown', initCountdown);
  safeRun('links', bindExternalLinks);
  safeRun('icons', () => { if (window.lucide) lucide.createIcons(); });
}

// --- Supabase Data Layer ---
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

function applyRemoteResults(settingsRes, newsRes, personnelRes, alumniRes) {
  if (settingsRes?.data?.data) deepMerge(SCHOOL_DATA, settingsRes.data.data);
  if (!newsRes?.error && Array.isArray(newsRes?.data)) {
    SCHOOL_DATA.news = newsRes.data.map(item => ({
      id: item.id, title: item.title || '', summary: item.summary || '', image: item.image_url || '',
      type: item.category || 'ข่าวสาร', typeColor: item.category_color || 'bg-orange-100 text-orange-700',
      date: item.date_text || '', monthYear: item.month_year || '', url: item.url || '', published: true
    }));
  }

  const personnelRows = !personnelRes?.error && Array.isArray(personnelRes?.data) ? personnelRes.data : [];
  totalStaffCount = personnelRows.length;

  const alumniFromDirectory = (!alumniRes?.error && Array.isArray(alumniRes?.data) ? alumniRes.data : []).map(row => ({
    id: row.id, source: 'alumni', name: row.full_name || '', photo: row.photo_url || '',
    batch: row.batch || '', career: row.current_position || row.occupation || '', organization: row.organization || '',
    featured: !!row.featured, isRoyalScholarship: !!row.is_royal_scholarship,
    scholarshipBatch: row.royal_scholarship_batch || '', scholarshipPhase: row.royal_scholarship_phase || ''
  }));
  const alumniFromPersonnel = personnelRows.filter(r => !!r.is_alumni).map(row => ({
    id: `staff-${row.id}`, source: 'staff', name: row.full_name || '', photo: row.image_url || '',
    batch: row.alumni_batch || '', career: row.position || '', organization: row.department || '',
    featured: false, isRoyalScholarship: !!row.is_royal_scholarship,
    scholarshipBatch: row.royal_scholarship_batch || '', scholarshipPhase: row.royal_scholarship_phase || ''
  }));

  const seen = new Set();
  HOME_ALUMNI = [...alumniFromDirectory, ...alumniFromPersonnel].filter(item => {
    const key = `${String(item.name).trim().toLowerCase()}|${String(item.batch).trim().toLowerCase()}`;
    if (!item.name || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => Number(b.featured) - Number(a.featured)).slice(0, 16);
}

async function loadRemoteData() {
  const db = window.SCHOOL_SUPABASE;
  if (!db) return;
  const query = Promise.all([
    db.from('site_settings').select('data').eq('id', 1).maybeSingle(),
    db.from('news').select('id,title,summary,image_url,category,category_color,date_text,month_year,url,sort_order,created_at').eq('published', true).order('sort_order', { ascending: true }).order('created_at', { ascending: false }).limit(6),
    db.from('personnel').select('id,full_name,position,department,image_url,is_alumni,alumni_batch,is_royal_scholarship,royal_scholarship_batch,royal_scholarship_phase').eq('published', true),
    db.from('alumni').select('*').eq('published', true).order('featured', { ascending: false }).order('sort_order', { ascending: true }).order('created_at', { ascending: false }).limit(16)
  ]);

  let timedOut = false;
  try {
    const res = await Promise.race([
      query,
      new Promise((_, reject) => setTimeout(() => { timedOut = true; reject(new Error('timeout')); }, 4200))
    ]);
    applyRemoteResults(...res);
  } catch (_) {
    if (timedOut) {
      query.then(res => {
        applyRemoteResults(...res);
        renderAllSections((l, fn) => { try { fn(); } catch (e) {} });
        Promise.resolve().then(() => initHeroSlideshow()).catch(() => {});
        Promise.resolve().then(() => initPromoSlider()).catch(() => {});
      }).catch(() => {});
    }
  }
}

// --- Intro Splash (Strictly opt-in via ?intro=1 so late Supabase loads NEVER turn screen dark during scroll) ---
let introDismissed = true;
function unlockPageScroll() {
  document.documentElement.classList.remove('intro-boot');
  document.body.classList.remove('intro-boot');
  document.body.style.overflow = '';
}
function hideIntroImmediately() {
  const intro = document.getElementById('intro-splash');
  if (!intro) return;
  intro.classList.add('intro-off');
  intro.style.display = 'none';
  unlockPageScroll();
}
function initIntroPage() {
  const forceIntro = new URLSearchParams(window.location.search).get('intro') === '1';
  if (!forceIntro || (window.scrollY || 0) > 20) {
    hideIntroImmediately();
    return;
  }
  const intro = document.getElementById('intro-splash');
  const data = SCHOOL_DATA.introPage;
  if (!intro || !data || !data.show) { hideIntroImmediately(); return; }
  const img = document.getElementById('intro-img');
  const title = document.getElementById('intro-title');
  const subtitle = document.getElementById('intro-subtitle');
  if (data.image && img.src !== data.image) img.src = data.image;
  title.textContent = data.title || '';
  subtitle.textContent = String(data.subtitle || '').replace(/<br\s*\/?>/gi, '\n');
  intro.classList.remove('intro-off');
  intro.style.background = data.type === 'mourning' ? '#0a0a0a' : 'rgba(251,249,245,.97)';
  img.classList.toggle('grayscale', data.type === 'mourning');
  intro.style.display = 'flex';
  intro.style.opacity = '1';
  intro.style.visibility = 'visible';
  document.documentElement.classList.add('intro-boot');
  document.body.classList.add('intro-boot');
  document.body.style.overflow = 'hidden';
}
function closeIntro() { introDismissed = true; hideIntroImmediately(); }

// --- Hero Slideshow ---
async function initHeroSlideshow() {
  const token = ++heroInitToken;
  clearInterval(heroInterval);
  const container = document.getElementById('hero-slides-container');
  const dotsWrap = document.getElementById('hero-slide-dots');
  if (!container) return;

  const candidates = [...new Set([SCHOOL_DATA.welcomeImage, ...(SCHOOL_DATA.promoBanners || [])].map(normalizeImageUrl).filter(Boolean))];
  if (!candidates.length) return;

  const first = document.getElementById('hero-slide-initial');
  if (first) first.style.backgroundImage = `url('${candidates[0].replace(/'/g, "\\'")}')`;

  const settled = await Promise.allSettled(candidates.map(async url => ({ url, ok: await canLoadImage(url, 3500) })));
  if (token !== heroInitToken) return;
  const valid = settled.map((r, i) => r.status === 'fulfilled' ? r.value : { url: candidates[i], ok: false }).filter(x => x.ok).map(x => x.url);

  heroSlideUrls = valid.length ? valid : [candidates[0]];
  heroCurrentIdx = 0;

  container.innerHTML = heroSlideUrls.map((url, idx) =>
    `<div class="hero-slide-layer ${idx === 0 ? 'is-active' : ''}" data-hero-slide="${idx}" style="background-image:url('${url.replace(/'/g, "\\'")}')"></div>`
  ).join('');

  if (dotsWrap) {
    dotsWrap.innerHTML = heroSlideUrls.map((_, idx) =>
      `<button type="button" onclick="goHeroSlide(${idx})" aria-label="ภาพที่ ${idx + 1}" class="h-1.5 rounded-full transition-all duration-300 ${idx === 0 ? 'w-6 bg-amber-300' : 'w-1.5 bg-white/40'}"></button>`
    ).join('');
  }
  updateHeroMeta();
  startHeroTimer();
}

function updateHeroMeta() {
  const counter = document.getElementById('hero-slide-counter');
  if (counter) counter.textContent = `${String(heroCurrentIdx + 1).padStart(2, '0')} / ${String(Math.max(1, heroSlideUrls.length)).padStart(2, '0')}`;
  const dotsWrap = document.getElementById('hero-slide-dots');
  if (dotsWrap) {
    Array.from(dotsWrap.children).forEach((d, i) => {
      d.className = `h-1.5 rounded-full transition-all duration-300 ${i === heroCurrentIdx ? 'w-6 bg-amber-300' : 'w-1.5 bg-white/40'}`;
    });
  }
}
function goHeroSlide(idx) {
  if (!heroSlideUrls.length) return;
  heroCurrentIdx = (idx + heroSlideUrls.length) % heroSlideUrls.length;
  document.querySelectorAll('[data-hero-slide]').forEach((el, i) => el.classList.toggle('is-active', i === heroCurrentIdx));
  updateHeroMeta();
  startHeroTimer();
}
function nextHeroSlide() { goHeroSlide(heroCurrentIdx + 1); }
function prevHeroSlide() { goHeroSlide(heroCurrentIdx - 1); }
function startHeroTimer() {
  clearInterval(heroInterval);
  if (!heroPaused && heroSlideUrls.length > 1) heroInterval = setInterval(() => goHeroSlide(heroCurrentIdx + 1), 7000);
}
function toggleHeroSlideshow() {
  heroPaused = !heroPaused;
  const icon = document.getElementById('hero-play-icon');
  if (icon) icon.setAttribute('data-lucide', heroPaused ? 'play' : 'pause');
  if (window.lucide) lucide.createIcons();
  startHeroTimer();
}
function toggleHeroCleanMode() {
  heroCleanMode = !heroCleanMode;
  document.getElementById('welcome-hero')?.classList.toggle('hero-clean-mode', heroCleanMode);
  const label = document.getElementById('hero-clean-label');
  const icon = document.getElementById('hero-clean-icon');
  if (label) label.textContent = heroCleanMode ? 'แสดงข้อความ' : 'ชมภาพเต็ม';
  if (icon) icon.setAttribute('data-lucide', heroCleanMode ? 'eye-off' : 'eye');
  if (window.lucide) lucide.createIcons();
}
function openCurrentHeroLightbox() {
  const url = heroSlideUrls[heroCurrentIdx] || SCHOOL_DATA.welcomeImage;
  if (url) openLightbox(url, `${SCHOOL_DATA.info?.nameTh || 'โรงเรียนวัดหนองแวงวิทยา'}`);
}

// --- Scroll & Spotlight ---
function initScrollEffects() {
  const nav = document.getElementById('main-nav');
  const bar = document.getElementById('scroll-progress-bar');
  const topBtn = document.getElementById('back-to-top-btn');
  const onScroll = () => {
    const y = window.scrollY || 0;
    const h = document.documentElement.scrollHeight - window.innerHeight;
    if (bar && h > 0) bar.style.width = `${Math.min(100, (y / h) * 100)}%`;
    const overHero = y < 120;
    nav?.classList.toggle('wnw-nav-over-hero', overHero);
    nav?.classList.toggle('wnw-nav-scrolled', !overHero);
    if (topBtn) {
      const show = y > 500;
      topBtn.classList.toggle('opacity-0', !show);
      topBtn.classList.toggle('pointer-events-none', !show);
      topBtn.classList.toggle('translate-y-4', !show);
      topBtn.classList.toggle('opacity-100', show);
      topBtn.classList.toggle('translate-y-0', show);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function initBentoSpotlight() {
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;
  document.addEventListener('mousemove', e => {
    const card = e.target.closest('.bento-card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });
}

function initRevealObserver() {
  const els = document.querySelectorAll('.reveal-up');
  if (!('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('is-visible')); return; }
  const obs = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-visible'); obs.unobserve(en.target); } });
  }, { threshold: 0.06 });
  els.forEach(e => obs.observe(e));
}

// --- Announcement & Basic Info ---
function initAnnouncement() {
  const bar = document.getElementById('urgent-announcement');
  const wrap = document.getElementById('nav-wrapper');
  if (SCHOOL_DATA.announcement?.show && SCHOOL_DATA.announcement?.text) {
    document.getElementById('urgent-text').textContent = SCHOOL_DATA.announcement.text;
    bar?.classList.remove('hidden');
    wrap?.classList.remove('top-3'); wrap?.classList.add('top-12');
  } else {
    bar?.classList.add('hidden');
    wrap?.classList.remove('top-12'); wrap?.classList.add('top-3');
  }
}
function closeAnnouncement() {
  document.getElementById('urgent-announcement')?.classList.add('hidden');
  const wrap = document.getElementById('nav-wrapper');
  wrap?.classList.remove('top-12'); wrap?.classList.add('top-3');
}

function getNextHolyDay() {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const refNewMoon = new Date('2024-01-11T12:00:00').getTime();
  const lunarCycle = 29.530588 * 86400000;
  const names = ['แรม ๑๔/๑๕ ค่ำ (วันดับ)', 'ขึ้น ๘ ค่ำ', 'ขึ้น ๑๕ ค่ำ (วันเพ็ญ)', 'แรม ๘ ค่ำ'];
  for (let i = 0; i <= 30; i++) {
    const d = new Date(today.getTime() + i * 86400000); d.setHours(12, 0, 0, 0);
    let phase = ((d.getTime() - refNewMoon) % lunarCycle) / lunarCycle; if (phase < 0) phase += 1;
    const q = Math.round(phase * 4) % 4;
    let diff = Math.abs(phase - q / 4); if (diff > 0.5) diff = 1 - diff;
    if (diff * 29.53 < 0.6) {
      const th = d.toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' });
      return i === 0 ? `วันนี้วันพระ: ${names[q]}` : `วันพระถัดไป: ${names[q]} • ${th}`;
    }
  }
  return 'กำลังคำนวณวันพระ...';
}

function renderBasicInfo() {
  const info = SCHOOL_DATA.info || {};
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v || ''; };
  set('nav-school-name-th', info.nameTh);
  set('nav-school-name-en', info.nameEn);
  set('footer-school-name-th', info.nameTh);
  set('footer-school-name-en', info.nameEn);
  set('copyright-name', info.nameTh);
  set('director-name', info.directorName);
  set('director-msg', `"${info.directorMsg || ''}"`);
  set('contact-phone', info.phone);
  set('contact-email', info.email);
  set('footer-address', info.address);
  set('holy-day-display', getNextHolyDay());

  const phoneLink = document.getElementById('contact-phone-link');
  if (phoneLink && info.phone) phoneLink.href = `tel:${String(info.phone).replace(/[^0-9+]/g, '')}`;

  const dImg = document.getElementById('director-img');
  const dIcon = document.getElementById('director-icon');
  if (info.directorImage && dImg && dIcon) {
    dImg.src = info.directorImage;
    dImg.classList.remove('hidden');
    dIcon.classList.add('hidden');
  }

  const logoUrl = SCHOOL_DATA.branding?.logoUrl;
  ['nav', 'footer'].forEach(prefix => {
    const img = document.getElementById(`${prefix}-logo-img`);
    const icon = document.getElementById(`${prefix}-logo-icon`);
    const frame = document.getElementById(`${prefix}-logo-frame`);
    if (logoUrl && img && icon) {
      img.src = logoUrl;
      img.classList.remove('hidden');
      icon.classList.add('hidden');
      if (frame) {
        frame.classList.remove('bg-gradient-to-br', 'from-orange-500', 'to-amber-500');
        frame.classList.add('bg-white', 'p-1');
      }
    }
  });
}

let directorExpanded = false;
function toggleDirectorMessage() {
  directorExpanded = !directorExpanded;
  document.getElementById('director-msg')?.classList.toggle('line-clamp-4', !directorExpanded);
  const btn = document.getElementById('director-toggle-btn');
  if (btn) {
    btn.innerHTML = directorExpanded
      ? '<span>ย่อ</span> <i data-lucide="chevron-up" class="w-3.5 h-3.5"></i>'
      : '<span>อ่านเต็ม</span> <i data-lucide="chevron-down" class="w-3.5 h-3.5"></i>';
    if (window.lucide) lucide.createIcons();
  }
}

function copyContactEmail() {
  if (SCHOOL_DATA.info?.email) copyTextToClipboard(SCHOOL_DATA.info.email, `คัดลอกอีเมล ${SCHOOL_DATA.info.email} แล้ว`);
}

// --- Stats & Quick Links ---
function renderStatsAndLinks() {
  const sc = document.getElementById('stats-container');
  if (sc) {
    sc.innerHTML = (SCHOOL_DATA.info?.stats || []).map(s => `
      <div class="bg-white/15 rounded-2xl p-3 border border-white/15">
        <span class="text-orange-100 text-[11px] font-medium flex items-center gap-1 mb-1"><i data-lucide="${escapeHtml(s.icon || 'users')}" class="w-3.5 h-3.5"></i> ${escapeHtml(s.label)}</span>
        <span class="font-num text-2xl font-extrabold text-white">${escapeHtml(s.value)}</span>
      </div>`).join('');
  }
  const ql = document.getElementById('quicklinks-container');
  if (ql) {
    const links = (SCHOOL_DATA.quickLinks || []).filter(l => l.published !== false).slice(0, 6);
    ql.innerHTML = links.map(l => {
      const ext = l.url && /^https?:\/\//i.test(l.url);
      return `<a href="${escapeHtml(l.url || '#')}" ${ext ? 'target="_blank" rel="noopener"' : ''} class="${escapeHtml(l.bg || 'bg-orange-50')} ${escapeHtml(l.text || 'text-orange-700')} rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1.5 hover:-translate-y-0.5 hover:shadow-sm transition-all border border-black/5">
        <i data-lucide="${escapeHtml(l.icon || 'link')}" class="w-4 h-4"></i>
        <span class="text-[11px] font-semibold text-center leading-tight line-clamp-1">${escapeHtml(l.label)}</span>
      </a>`;
    }).join('');
  }
}

// --- Promo Slider ---
function showPromoFallbackMessage(title, msg) {
  const fb = document.getElementById('promo-fallback');
  const main = document.getElementById('promo-main-img');
  const blur = document.getElementById('promo-bg-blur');
  if (main) main.style.opacity = '0';
  if (blur) blur.style.opacity = '0';
  if (fb) { fb.classList.remove('hidden'); fb.classList.add('flex'); }
  const t = document.getElementById('promo-fallback-title'); if (t) t.textContent = title;
  const m = document.getElementById('promo-fallback-text'); if (m) m.textContent = msg;
}

async function initPromoSlider() {
  const token = ++promoInitToken;
  clearInterval(promoInterval);
  const bgBlur = document.getElementById('promo-bg-blur');
  const mainImg = document.getElementById('promo-main-img');
  const indicators = document.getElementById('promo-indicators');
  const fb = document.getElementById('promo-fallback');
  const prevBtn = document.getElementById('promo-prev-btn');
  const nextBtn = document.getElementById('promo-next-btn');
  if (!mainImg || !bgBlur || !indicators) return;

  const candidates = [...new Set((SCHOOL_DATA.promoBanners || []).map(normalizeImageUrl).filter(Boolean))];
  indicators.innerHTML = '';
  if (!candidates.length) { showPromoFallbackMessage('ยังไม่มีภาพประชาสัมพันธ์', 'เพิ่มภาพได้ใน Website Manager'); return; }

  const settled = await Promise.allSettled(candidates.map(async url => ({ url, ok: await canLoadImage(url, 3200) })));
  if (token !== promoInitToken) return;
  activePromoUrls = settled.map((r, i) => r.status === 'fulfilled' ? r.value : { url: candidates[i], ok: false }).filter(x => x.ok).map(x => x.url);

  if (!activePromoUrls.length) {
    showPromoFallbackMessage('ไม่สามารถโหลดภาพประชาสัมพันธ์ได้', 'ตรวจสอบลิงก์ภาพใน Website Manager');
    prevBtn?.classList.add('hidden'); nextBtn?.classList.add('hidden');
    return;
  }

  fb?.classList.add('hidden'); fb?.classList.remove('flex');
  const multi = activePromoUrls.length > 1;
  prevBtn?.classList.toggle('hidden', !multi);
  nextBtn?.classList.toggle('hidden', !multi);

  activePromoUrls.forEach((_, idx) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', `แบนเนอร์ ${idx + 1}`);
    dot.className = `h-2 rounded-full transition-all duration-300 ${idx === 0 ? 'bg-orange-500 w-7' : 'bg-white/60 w-2'}`;
    dot.onclick = () => { showPromo(idx); resetTimer(); };
    indicators.appendChild(dot);
  });

  function showPromo(idx) {
    currentPromoIdx = (idx + activePromoUrls.length) % activePromoUrls.length;
    const url = activePromoUrls[currentPromoIdx];
    mainImg.style.opacity = '0'; bgBlur.style.opacity = '0';
    requestAnimationFrame(() => {
      mainImg.src = url; bgBlur.src = url;
      mainImg.style.opacity = '1'; bgBlur.style.opacity = '0.35';
    });
    Array.from(indicators.children).forEach((d, i) => {
      d.className = `h-2 rounded-full transition-all duration-300 ${i === currentPromoIdx ? 'bg-orange-500 w-7' : 'bg-white/60 w-2'}`;
    });
  }
  function resetTimer() { clearInterval(promoInterval); if (multi) promoInterval = setInterval(() => showPromo(currentPromoIdx + 1), 6000); }
  window.prevPromo = () => { showPromo(currentPromoIdx - 1); resetTimer(); };
  window.nextPromo = () => { showPromo(currentPromoIdx + 1); resetTimer(); };
  showPromo(0); resetTimer();
}

function openCurrentPromoLightbox() {
  if (activePromoUrls[currentPromoIdx]) openLightbox(activePromoUrls[currentPromoIdx], 'ประชาสัมพันธ์เด่น');
}

// --- 2-in-1 Wisdom (Pali + Dhamma) ---
function initWisdomDecks() {
  const p = SCHOOL_DATA.paliWord || { word: 'วิริยะ', reading: 'วิ-ริ-ยะ', meaning: 'ความเพียร, ความพยายาม' };
  const d = SCHOOL_DATA.dhammaQuote || { pali: 'นตฺถิ ปญฺญาสมา อาภา', thai: 'แสงสว่างเสมอด้วยปัญญา ไม่มี' };
  paliDeck = [p, ...EXTRA_PALI_WORDS.filter(x => x.word !== p.word)];
  dhammaDeck = [d, ...EXTRA_DHAMMA_QUOTES.filter(x => x.pali !== d.pali)];
  paintWisdom();
}

function paintWisdom() {
  const p = paliDeck[paliIdx] || SCHOOL_DATA.paliWord;
  const d = dhammaDeck[dhammaIdx] || SCHOOL_DATA.dhammaQuote;
  if (p) {
    document.getElementById('pali-word').textContent = p.word || '';
    document.getElementById('pali-reading').textContent = `คำอ่าน: ${p.reading || ''}`;
    document.getElementById('pali-meaning').textContent = `แปลว่า: ${p.meaning || ''}`;
  }
  if (d) {
    document.getElementById('dhamma-pali').textContent = d.pali || '';
    document.getElementById('dhamma-thai').textContent = d.thai || '';
  }
}

function switchWisdomTab(tab) {
  activeWisdomTab = tab;
  const isPali = tab === 'pali';
  document.getElementById('wisdom-panel-pali')?.classList.toggle('hidden', !isPali);
  document.getElementById('wisdom-panel-dhamma')?.classList.toggle('hidden', isPali);
  const tP = document.getElementById('wisdom-tab-pali');
  const tD = document.getElementById('wisdom-tab-dhamma');
  if (tP && tD) {
    tP.className = isPali ? 'px-3 py-1 rounded-full text-xs font-bold bg-stone-900 text-white transition-all' : 'px-3 py-1 rounded-full text-xs font-bold text-stone-600 hover:text-stone-900 transition-all';
    tD.className = !isPali ? 'px-3 py-1 rounded-full text-xs font-bold bg-stone-900 text-white transition-all' : 'px-3 py-1 rounded-full text-xs font-bold text-stone-600 hover:text-stone-900 transition-all';
  }
}

function nextCurrentWisdom() {
  if (activeWisdomTab === 'pali') paliIdx = (paliIdx + 1) % Math.max(1, paliDeck.length);
  else dhammaIdx = (dhammaIdx + 1) % Math.max(1, dhammaDeck.length);
  paintWisdom();
}

function copyCurrentWisdom() {
  if (activeWisdomTab === 'pali') {
    const p = paliDeck[paliIdx];
    if (p) copyTextToClipboard(`${p.word} (${p.reading}) — ${p.meaning}`, 'คัดลอกคำบาลีแล้ว');
  } else {
    const d = dhammaDeck[dhammaIdx];
    if (d) copyTextToClipboard(`"${d.pali}" — ${d.thai}`, 'คัดลอกพุทธสุภาษิตแล้ว');
  }
}

// --- Tripitaka ---
function searchTripitaka() {
  const q = document.getElementById('tripitaka-search')?.value || '';
  if (q.trim()) window.open(`https://84000.org/tipitaka/pitaka_item/tipitaka_seek.php?text=${encodeURIComponent(q.trim())}`, '_blank', 'noopener');
}
function quickTripitaka(word) {
  const el = document.getElementById('tripitaka-search');
  if (el) el.value = word;
  searchTripitaka();
}

// --- Smart Environment ---
function renderEnvironment() {
  const env = SCHOOL_DATA.environment || {};
  const aqi = Number(env.aqi ?? 24);
  const statusText = env.status || 'อากาศดีมาก';
  const tempText = env.temp != null ? `${env.temp}°C` : '-';
  document.getElementById('aqi-value').textContent = env.aqi ?? '-';
  document.getElementById('aqi-status').textContent = statusText;
  document.getElementById('env-temp').textContent = tempText;
  const heroPill = document.getElementById('hero-env-pill');
  if (heroPill) heroPill.textContent = `AQI ${env.aqi ?? '-'} • ${tempText}`;

  const box = document.getElementById('aqi-badge-box');
  const st = document.getElementById('aqi-status');
  const adv = document.getElementById('aqi-advice');
  if (!box || !st || !adv) return;
  if (aqi <= 25) {
    box.className = 'wnw-aqi-box rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white flex flex-col items-center justify-center shadow-md';
    st.className = 'font-display text-base sm:text-lg font-bold text-emerald-600 leading-tight';
    adv.textContent = 'อากาศบริสุทธิ์ เหมาะสำหรับกิจกรรมกลางแจ้ง';
  } else if (aqi <= 50) {
    box.className = 'wnw-aqi-box rounded-2xl bg-gradient-to-br from-lime-500 to-emerald-500 text-white flex flex-col items-center justify-center shadow-md';
    st.className = 'font-display text-base sm:text-lg font-bold text-lime-700 leading-tight';
    adv.textContent = 'คุณภาพอากาศดี ทำกิจกรรมได้ตามปกติ';
  } else if (aqi <= 100) {
    box.className = 'wnw-aqi-box rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex flex-col items-center justify-center shadow-md';
    st.className = 'font-display text-base sm:text-lg font-bold text-amber-700 leading-tight';
    adv.textContent = 'อากาศปานกลาง ควรระวังฝุ่นละออง';
  } else {
    box.className = 'wnw-aqi-box rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white flex flex-col items-center justify-center shadow-md';
    st.className = 'font-display text-base sm:text-lg font-bold text-rose-600 leading-tight';
    adv.textContent = 'ค่าฝุ่นสูง แนะนำสวมหน้ากากอนามัย';
  }
}

// --- Countdown ---
let countdownInterval = null;
function initCountdown() {
  clearInterval(countdownInterval);
  const target = new Date(SCHOOL_DATA.examDate);
  const targetMs = target.getTime();
  const label = document.getElementById('exam-date-label');
  if (label && !Number.isNaN(targetMs)) label.textContent = target.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
  const tick = () => {
    const dist = targetMs - Date.now();
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    if (Number.isNaN(dist) || dist < 0) { set('cd-days', '00'); set('cd-hours', '00'); set('cd-mins', '00'); set('cd-secs', '00'); return; }
    set('cd-days', String(Math.floor(dist / 86400000)).padStart(2, '0'));
    set('cd-hours', String(Math.floor((dist % 86400000) / 3600000)).padStart(2, '0'));
    set('cd-mins', String(Math.floor((dist % 3600000) / 60000)).padStart(2, '0'));
    set('cd-secs', String(Math.floor((dist % 60000) / 1000)).padStart(2, '0'));
  };
  tick();
  countdownInterval = setInterval(tick, 1000);
}

// --- Top 3 News Preview ---
function renderNews() {
  const items = (SCHOOL_DATA.news || []).filter(i => i.published !== false);
  const container = document.getElementById('news-section-container');
  const empty = document.getElementById('news-section-empty');
  if (!container) return;
  container.innerHTML = '';
  if (!items.length) { empty?.classList.remove('hidden'); return; }
  empty?.classList.add('hidden');

  items.slice(0, 3).forEach((item, idx) => {
    const imgHtml = item.image
      ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy">`
      : `<div class="w-full h-full bg-orange-50 flex items-center justify-center text-orange-300"><i data-lucide="newspaper" class="w-10 h-10"></i></div>`;

    container.innerHTML += `
      <article onclick="openNewsReaderModal(${idx})" class="bento-card group cursor-pointer flex flex-col">
        <div class="aspect-[16/10] bg-stone-100 overflow-hidden relative">
          ${imgHtml}
          <span class="absolute top-3 left-3 text-[11px] font-bold px-2.5 py-1 rounded-full ${escapeHtml(item.typeColor || 'bg-orange-100 text-orange-700')}">${escapeHtml(item.type || 'ข่าวสาร')}</span>
        </div>
        <div class="p-5 flex-1 flex flex-col justify-between">
          <div>
            <p class="text-[11px] text-stone-400 font-semibold mb-1.5">${escapeHtml(item.date || '')} ${escapeHtml(item.monthYear || '')}</p>
            <h3 class="font-display font-bold text-stone-900 text-base leading-snug line-clamp-2 group-hover:text-orange-600 transition-colors">${escapeHtml(item.title || '')}</h3>
            ${item.summary ? `<p class="text-xs sm:text-sm text-stone-500 mt-2 line-clamp-2">${escapeHtml(item.summary)}</p>` : ''}
          </div>
          <span class="mt-4 pt-3 border-t border-stone-100 text-xs font-bold text-orange-600 inline-flex items-center gap-1">อ่านรายละเอียด <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i></span>
        </div>
      </article>`;
  });
}

function openNewsReaderModal(index) {
  const items = (SCHOOL_DATA.news || []).filter(i => i.published !== false);
  const item = items[index];
  if (!item) return;
  document.getElementById('news-modal-img').src = item.image || SCHOOL_DATA.welcomeImage || '';
  document.getElementById('news-modal-badge').textContent = item.type || 'ข่าวสาร';
  document.getElementById('news-modal-date').textContent = `${item.date || ''} ${item.monthYear || ''}`.trim();
  document.getElementById('news-modal-title').textContent = item.title || '';
  document.getElementById('news-modal-summary').textContent = item.summary || 'ติดตามรายละเอียดเพิ่มเติมได้ที่หน้าข่าวสารของโรงเรียน';
  const link = document.getElementById('news-modal-link');
  if (item.url) { link.href = item.url; link.classList.remove('hidden'); } else link.classList.add('hidden');
  const modal = document.getElementById('news-reader-modal');
  modal.classList.remove('hidden'); modal.classList.add('flex');
  document.body.style.overflow = 'hidden';
  if (window.lucide) lucide.createIcons();
}

function closeNewsReaderModal() {
  const modal = document.getElementById('news-reader-modal');
  modal?.classList.add('hidden'); modal?.classList.remove('flex');
  document.body.style.overflow = '';
}

// --- Alumni Showcase (BUG-FIXED: Explicit 64x64 .wnw-avatar-sm!) ---
function homeAlumniPlaceholder(name = 'ศิษย์เก่า') {
  const initials = String(name).trim().split(/\s+/).slice(0, 2).map(x => x[0] || '').join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><rect width="100%" height="100%" rx="28" fill="#292524"/><circle cx="80" cy="60" r="28" fill="#fb923c"/><rect x="34" y="96" width="92" height="48" rx="24" fill="#ea580c"/><text x="80" y="150" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#fed7aa">${escapeHtml(initials || 'ศ')}</text></svg>`;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

function homeAlumniCardHtml(item) {
  const photo = item.photo || homeAlumniPlaceholder(item.name);
  const href = `./alumni/?profile=${encodeURIComponent(item.id)}`;
  const career = item.career || (item.source === 'staff' ? 'บุคลากรปัจจุบัน' : 'ศิษย์เก่าโรงเรียนวัดหนองแวงวิทยา');
  const batch = item.batch || 'ไม่ระบุรุ่น';
  return `
    <a href="${href}" class="alumni-home-card group rounded-3xl border border-stone-200/80 bg-white p-4 transition-all duration-300 hover:-translate-y-1 hover:border-orange-300 hover:shadow-md">
      <div class="flex items-center gap-3.5">
        <div class="relative shrink-0 w-16 h-16">
          <img src="${escapeHtml(photo)}" alt="${escapeHtml(item.name)}" width="64" height="64" class="wnw-avatar-sm rounded-2xl bg-orange-50 border border-stone-200/80" loading="lazy" onerror="this.src='${homeAlumniPlaceholder(item.name)}'">
          ${item.featured ? '<span class="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-amber-400 text-amber-950 flex items-center justify-center shadow" title="ศิษย์เก่าเด่น"><i data-lucide="star" class="w-3 h-3"></i></span>' : ''}
        </div>
        <div class="min-w-0 flex-1">
          <span class="text-[10px] font-bold bg-orange-50 text-orange-700 border border-orange-200/70 px-2 py-0.5 rounded-full inline-block mb-1">${escapeHtml(batch)}</span>
          <h3 class="font-display font-bold text-stone-900 text-sm leading-snug truncate group-hover:text-orange-600 transition-colors">${escapeHtml(item.name)}</h3>
          <p class="text-xs text-stone-500 mt-0.5 truncate">${escapeHtml(career)}</p>
          ${item.organization ? `<p class="text-[11px] text-stone-400 truncate">${escapeHtml(item.organization)}</p>` : ''}
        </div>
      </div>
    </a>`;
}

function renderHomeAlumni() {
  const section = document.getElementById('home-alumni-section');
  const track = document.getElementById('home-alumni-track');
  if (!section || !track) return;
  if (!HOME_ALUMNI.length) { section.classList.add('hidden'); return; }
  section.classList.remove('hidden');
  const repeated = HOME_ALUMNI.length > 1 ? [...HOME_ALUMNI, ...HOME_ALUMNI] : HOME_ALUMNI;
  track.innerHTML = repeated.map(homeAlumniCardHtml).join('');
  if (window.lucide) lucide.createIcons();
  requestAnimationFrame(startHomeAlumniAutoScroll);
}

function startHomeAlumniAutoScroll() {
  const vp = document.getElementById('home-alumni-viewport');
  if (!vp) return;
  if (homeAlumniAnimationFrame) cancelAnimationFrame(homeAlumniAnimationFrame);
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!vp.dataset.bound) {
    vp.dataset.bound = '1';
    vp.addEventListener('mouseenter', () => homeAlumniPaused = true);
    vp.addEventListener('mouseleave', () => homeAlumniPaused = false);
    vp.addEventListener('touchstart', () => homeAlumniPaused = true, { passive: true });
    vp.addEventListener('touchend', () => setTimeout(() => homeAlumniPaused = false, 1200), { passive: true });
  }
  let last = performance.now();
  const tick = now => {
    if (!homeAlumniPaused && HOME_ALUMNI.length > 1) {
      const dt = Math.min(now - last, 50);
      vp.scrollLeft += dt * 0.028;
      const half = vp.scrollWidth / 2;
      if (half > 0 && vp.scrollLeft >= half) vp.scrollLeft -= half;
    }
    last = now;
    homeAlumniAnimationFrame = requestAnimationFrame(tick);
  };
  homeAlumniAnimationFrame = requestAnimationFrame(tick);
}

function toggleHomeAlumniAutoScroll() {
  homeAlumniPaused = !homeAlumniPaused;
  const icon = document.getElementById('alumni-auto-toggle-icon');
  if (icon) icon.setAttribute('data-lucide', homeAlumniPaused ? 'play' : 'pause');
  if (window.lucide) lucide.createIcons();
}

// --- Media, Lightbox & Donation Modals ---
function extractYouTubeId(url) {
  if (!url || /YOUR_VIDEO_ID/i.test(url)) return null;
  const m = String(url).match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function openMediaModal(type) {
  const modal = document.getElementById('media-modal');
  const titleEl = document.getElementById('media-modal-title');
  const bodyEl = document.getElementById('media-modal-body');
  const ext = document.getElementById('media-modal-external');
  if (!modal || !bodyEl) return;

  if (type === 'video') {
    const url = SCHOOL_DATA.media?.videoPromo || '';
    const ytId = extractYouTubeId(url);
    titleEl.innerHTML = '<i data-lucide="play-circle" class="w-5 h-5 text-orange-400"></i> วิดีโอแนะนำโรงเรียน';
    ext.href = ytId ? url : (SCHOOL_DATA.social?.facebook || '#');
    bodyEl.innerHTML = ytId
      ? `<iframe class="w-full h-full" src="https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0" frameborder="0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`
      : `<div class="p-8 text-center text-stone-300 space-y-2"><p class="font-display font-bold text-white text-lg">ยังไม่ได้ตั้งค่าลิงก์วิดีโอ YouTube</p><p class="text-xs text-stone-400">สามารถใส่ลิงก์ YouTube ได้ที่ Website Manager → บริการ/ลิงก์</p></div>`;
  } else {
    const vr = SCHOOL_DATA.media?.vrTour || '';
    const valid = vr && !/YOUR_VR_ID/i.test(vr) && /^https?:\/\//i.test(vr);
    titleEl.innerHTML = '<i data-lucide="compass" class="w-5 h-5 text-sky-400"></i> ทัวร์บรรยากาศโรงเรียน 360°';
    ext.href = valid ? vr : (SCHOOL_DATA.map?.linkUrl || '#');
    bodyEl.innerHTML = `<iframe class="w-full h-full" src="${escapeHtml(valid ? vr : SCHOOL_DATA.map?.embedIframe || '')}" frameborder="0" allowfullscreen></iframe>`;
  }
  modal.classList.remove('hidden'); modal.classList.add('flex');
  document.body.style.overflow = 'hidden';
  if (window.lucide) lucide.createIcons();
}

function closeMediaModal() {
  const modal = document.getElementById('media-modal');
  const bodyEl = document.getElementById('media-modal-body');
  if (bodyEl) bodyEl.innerHTML = '';
  modal?.classList.add('hidden'); modal?.classList.remove('flex');
  document.body.style.overflow = '';
}

function openLightbox(src, caption = '') {
  const modal = document.getElementById('lightbox-modal');
  document.getElementById('lightbox-img').src = src;
  document.getElementById('lightbox-caption').textContent = caption;
  modal.classList.remove('hidden'); modal.classList.add('flex');
  document.body.style.overflow = 'hidden';
  if (window.lucide) lucide.createIcons();
}
function closeLightbox() {
  const modal = document.getElementById('lightbox-modal');
  modal?.classList.add('hidden'); modal?.classList.remove('flex');
  document.body.style.overflow = '';
}

function openDonationModal() {
  const modal = document.getElementById('donation-modal');
  const content = document.getElementById('donation-modal-content');
  modal.classList.remove('hidden'); modal.classList.add('flex');
  document.body.style.overflow = 'hidden';
  setTimeout(() => { content.classList.remove('scale-95', 'opacity-0'); content.classList.add('scale-100', 'opacity-100'); }, 15);
  if (window.lucide) lucide.createIcons();
}
function closeDonationModal() {
  const modal = document.getElementById('donation-modal');
  const content = document.getElementById('donation-modal-content');
  content.classList.remove('scale-100', 'opacity-100'); content.classList.add('scale-95', 'opacity-0');
  setTimeout(() => { modal.classList.add('hidden'); modal.classList.remove('flex'); document.body.style.overflow = ''; }, 240);
}
function copyDonationAccount() {
  if (SCHOOL_DATA.donation?.accNumber) copyTextToClipboard(SCHOOL_DATA.donation.accNumber, `คัดลอกเลขบัญชี ${SCHOOL_DATA.donation.accNumber} แล้ว`);
}

function bindExternalLinks() {
  document.querySelectorAll('.fb-link').forEach(el => el.href = SCHOOL_DATA.social?.facebook || '#');
  document.querySelectorAll('.map-link').forEach(el => el.href = SCHOOL_DATA.map?.linkUrl || '#');
  const l = document.getElementById('footer-line-link'); if (l) l.href = SCHOOL_DATA.social?.line || '#';
  const y = document.getElementById('footer-yt-link'); if (y) y.href = SCHOOL_DATA.social?.youtube || '#';
  const vb = document.getElementById('video-promo-btn'); if (vb) vb.onclick = () => openMediaModal('video');
  const vr = document.getElementById('vr-tour-btn'); if (vr) vr.onclick = () => openMediaModal('vr');

  const d = SCHOOL_DATA.donation || {};
  document.getElementById('donation-bank').textContent = d.bankName || '';
  document.getElementById('donation-acc').textContent = d.accNumber || '';
  document.getElementById('donation-name').textContent = d.accName || '';
  document.getElementById('donation-qr').src = d.qrImage || '';

  const t = document.getElementById('tripitaka-search');
  if (t && !t.dataset.bound) { t.dataset.bound = '1'; t.addEventListener('keypress', e => { if (e.key === 'Enter') searchTripitaka(); }); }
}

// --- Command Palette ---
const SUBWEB_SHORTCUTS = [
  { title: 'ทำเนียบบุคลากร (ผู้บริหาร ครู และครูพิเศษ)', category: 'Subweb', icon: 'users', url: './personnel/' },
  { title: 'เกี่ยวกับโรงเรียน หลักสูตร สถิติการสอบ & กิจวัตรสามเณร', category: 'Subweb', icon: 'landmark', url: './about/' },
  { title: 'ข่าวสาร ปฏิทินกิจกรรม วันพระ & ศูนย์ดาวน์โหลดเอกสาร', category: 'Subweb', icon: 'newspaper', url: './news/' },
  { title: 'ผลงานแห่งความภาคภูมิใจ', category: 'Subweb', icon: 'trophy', url: './achievements/' },
  { title: 'Student Portal (เกรด ตารางเรียน วันสอบ)', category: 'ระบบบริการ', icon: 'school', url: './student-portal/' },
  { title: 'สมัครเรียนออนไลน์', category: 'ระบบบริการ', icon: 'graduation-cap', url: './admission/' },
  { title: 'ทำเนียบศิษย์เก่า & เส้นทางศึกษาต่อ', category: 'ศิษย์เก่า', icon: 'route', url: './alumni/' },
  { title: 'ร่วมทำบุญ & ใบอนุโมทนาบัตรออนไลน์', category: 'ระบบบริการ', icon: 'heart-handshake', url: './donation/' },
  { title: 'ประชาสัมพันธ์รับสมัครมหาวิทยาลัย', category: 'ศึกษาต่อ', icon: 'briefcase-business', url: './university-admission/' },
  { title: 'ระบบผู้ดูแล Website Manager', category: 'ผู้ดูแลระบบ', icon: 'shield-check', url: './manager/' }
];

function openCommandPalette() {
  const modal = document.getElementById('command-modal');
  const input = document.getElementById('command-input');
  modal.classList.remove('hidden'); modal.classList.add('flex');
  document.body.style.overflow = 'hidden';
  input.value = '';
  renderCommandResults('');
  setTimeout(() => input.focus(), 40);
  if (!input.dataset.bound) { input.dataset.bound = '1'; input.addEventListener('input', e => renderCommandResults(e.target.value)); }
}
function closeCommandPalette() {
  const modal = document.getElementById('command-modal');
  modal?.classList.add('hidden'); modal?.classList.remove('flex');
  document.body.style.overflow = '';
}
function renderCommandResults(query) {
  const container = document.getElementById('command-results');
  const q = String(query || '').trim().toLowerCase();
  const matches = [];
  SUBWEB_SHORTCUTS.forEach(s => {
    if (!q || `${s.title} ${s.category}`.toLowerCase().includes(q)) {
      matches.push({ ...s, action: () => { window.location.href = s.url; } });
    }
  });
  (SCHOOL_DATA.news || []).filter(n => n.published !== false).forEach((n, idx) => {
    if (!q || `${n.title} ${n.type}`.toLowerCase().includes(q)) {
      matches.push({ title: n.title, category: `ข่าว • ${n.type || 'ทั่วไป'}`, icon: 'newspaper', action: () => { closeCommandPalette(); openNewsReaderModal(idx); } });
    }
  });
  if (!matches.length) { container.innerHTML = `<p class="p-8 text-center text-sm text-stone-400">ไม่พบผลลัพธ์สำหรับ "${escapeHtml(query)}"</p>`; return; }
  container.innerHTML = '';
  matches.slice(0, 12).forEach(m => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl hover:bg-orange-50 text-left transition-colors group';
    btn.innerHTML = `<div class="flex items-center gap-3 min-w-0"><span class="w-9 h-9 rounded-xl bg-stone-100 group-hover:bg-orange-100 text-stone-600 group-hover:text-orange-600 flex items-center justify-center shrink-0"><i data-lucide="${escapeHtml(m.icon)}" class="w-4 h-4"></i></span><div class="min-w-0"><p class="text-sm font-semibold text-stone-800 truncate">${escapeHtml(m.title)}</p><p class="text-[11px] text-stone-400">${escapeHtml(m.category)}</p></div></div><i data-lucide="arrow-right" class="w-4 h-4 text-stone-300 group-hover:text-orange-500 shrink-0"></i>`;
    btn.onclick = m.action;
    container.appendChild(btn);
  });
  if (window.lucide) lucide.createIcons();
}

// --- Mobile Menu, Keyboard Shortcuts & Clock ---
function initMobileMenu() {
  const btn = document.getElementById('mobile-menu-btn');
  const menu = document.getElementById('mobile-menu');
  const open = document.getElementById('menu-icon-open');
  const close = document.getElementById('menu-icon-close');
  btn?.addEventListener('click', () => {
    const show = menu.classList.contains('hidden');
    menu.classList.toggle('hidden', !show);
    open?.classList.toggle('hidden', show);
    close?.classList.toggle('hidden', !show);
  });
}

function initKeyboardShortcuts() {
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCommandPalette(); }
    else if (e.key === 'Escape') {
      closeCommandPalette(); closeMediaModal(); closeLightbox(); closeNewsReaderModal(); closeDonationModal();
      if (heroCleanMode) toggleHeroCleanMode();
    }
  });
}

function updateDateTime() {
  const now = new Date();
  const time = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  const date = now.toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const el = document.getElementById('datetime-display');
  if (el) el.textContent = `${date} • ${time} น.`;
}
