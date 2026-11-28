/* ==========================================================================
   WNW Digital Alumni Yearbook Engine (Interactive 3D Flipbook + Bento Grid)
   Preserves 100% Supabase compatibility, Search, Filters, Deep Link & Print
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

// Yearbook Flipbook State
let ybSpreads = [];
let ybCurrentSpread = 0;
let ybSoundEnabled = true;
let ybFullscreen = false;
let ybTouchStartX = 0;

function normalize(v = '') { return String(v).trim().toLowerCase().replace(/\s+/g, ' '); }
function batchLabel(v = '') { return String(v).trim() || 'ไม่ระบุรุ่น'; }

function placeholderAvatar(name = 'ศิษย์เก่า') {
  const initials = String(name).trim().split(/\s+/).slice(0, 2).map(x => x[0] || '').join('') || 'ศ';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360"><rect width="100%" height="100%" rx="36" fill="#f7efe2"/><circle cx="180" cy="136" r="64" fill="#e5b878"/><rect x="74" y="216" width="212" height="108" rx="54" fill="#c9853b"/><text x="180" y="346" text-anchor="middle" font-family="sans-serif" font-size="24" fill="#6b4218">${esc(initials)}</text></svg>`;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

// Gentle synthesized Web Audio page-turn rustle (zero external audio files needed)
let audioCtx = null;
function playPageTurnSound() {
  if (!ybSoundEnabled) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!audioCtx) audioCtx = new AudioContext();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const duration = 0.14;
    const bufferSize = Math.floor(audioCtx.sampleRate * duration);
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.06;
    }
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, audioCtx.currentTime);
    filter.Q.setValueAtTime(1.2, audioCtx.currentTime);
    noise.connect(filter);
    filter.connect(audioCtx.destination);
    noise.start();
  } catch (_) {}
}

// --- Data Loading ---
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

  if (personnelError) {
    staffAlumni = extractStaffAlumni(schoolSettings);
  } else {
    staffAlumni = extractPersonnelAlumni(personnelRows || []);
  }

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
  const name = schoolSettings?.info?.nameTh || 'โรงเรียนวัดหนองแวงวิทยา';
  $('#school-name').textContent = name;
  $('#hero-school-name').textContent = name;
  document.title = `สมุดทำเนียบรุ่น - ${name}`;
  const logo = schoolSettings?.branding?.logoUrl;
  if (logo) {
    $('#school-logo').src = logo;
    $('#school-logo').classList.remove('hidden');
    $('#logo-fallback').classList.add('hidden');
  }
}

function populateBatches() {
  const batches = [...new Set(combined.map(x => batchLabel(x.batch)))].sort((a, b) => collator.compare(b, a));
  const select = $('#batch-filter');
  select.innerHTML = '<option value="">ทุกรุ่น</option>' + batches.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join('');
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

// --- Build Yearbook Spreads ---
function buildYearbookSpreads(list) {
  const groups = new Map();
  list.forEach(x => {
    const b = batchLabel(x.batch);
    if (!groups.has(b)) groups.set(b, []);
    groups.get(b).push(x);
  });
  const batchKeys = [...groups.keys()].sort((a, b) => collator.compare(b, a));

  const spreads = [];
  const chapterIndex = []; // { batch, count, spreadIndex }

  // Spread 0: Hardcover Front Cover
  spreads.push({
    type: 'cover',
    label: 'ปกหน้า',
    totalMembers: list.length,
    totalBatches: batchKeys.length
  });

  // Spread 1: Preface (Left) + Batch Table of Contents (Right)
  const tocSpreadIdx = spreads.length;
  spreads.push({
    type: 'toc',
    label: 'หน้า ๑–๒ • สารบัญรุ่น',
    chapters: chapterIndex,
    totalMembers: list.length,
    totalBatches: batchKeys.length
  });

  // Content Spreads: 4 portraits per page (8 per 2-page spread!)
  const PER_PAGE = 4;
  let pageNum = 3;

  batchKeys.forEach(batch => {
    const members = groups.get(batch);
    const startSpread = spreads.length;
    chapterIndex.push({ batch, count: members.length, spreadIndex: startSpread, startPage: pageNum });

    for (let i = 0; i < members.length; i += PER_PAGE * 2) {
      const leftItems = members.slice(i, i + PER_PAGE);
      const rightItems = members.slice(i + PER_PAGE, i + PER_PAGE * 2);
      const leftNo = pageNum++;
      const rightNo = pageNum++;
      spreads.push({
        type: 'spread',
        batch,
        totalInBatch: members.length,
        isChapterStart: i === 0,
        leftItems,
        rightItems,
        leftNo,
        rightNo,
        label: `หน้า ${leftNo}–${rightNo} • ${batch}`
      });
    }
  });

  // Final Spread: Back Cover
  spreads.push({
    type: 'backcover',
    label: 'ปกหลัง'
  });

  return { spreads, chapterIndex, tocSpreadIdx };
}

function toThaiDigits(num) {
  const map = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'];
  return String(num).replace(/\d/g, d => map[d]);
}

function portraitTileHtml(x) {
  const photo = x.photo || placeholderAvatar(x.fullName);
  const career = x.currentPosition || x.occupation || '';
  const org = x.organization || '';
  return `
    <button type="button" data-profile-id="${esc(x.id)}" class="yb-portrait-tile text-left w-full flex flex-col group cursor-pointer">
      <div class="yb-portrait-photo-wrap">
        <img src="${esc(photo)}" alt="${esc(x.fullName)}" loading="lazy" onerror="this.src='${placeholderAvatar(x.fullName)}'">
        ${x.featured ? '<span class="absolute top-1.5 right-1.5 bg-amber-400 text-amber-950 text-[9px] font-extrabold px-2 py-0.5 rounded-full shadow">โดดเด่น</span>' : ''}
        ${x.isRoyalScholarship ? '<span class="absolute bottom-1.5 left-1.5 bg-fuchsia-600/90 text-white text-[9px] font-bold px-2 py-0.5 rounded-full backdrop-blur-sm">ทุนฯ</span>' : ''}
        ${x.source === 'staff' ? '<span class="absolute top-1.5 left-1.5 bg-stone-900/80 text-amber-200 text-[9px] font-bold px-2 py-0.5 rounded-full">บุคลากร</span>' : ''}
      </div>
      <div class="pt-2 px-0.5 min-w-0">
        <p class="font-display font-bold text-stone-900 text-xs sm:text-[13px] leading-snug line-clamp-1 group-hover:text-orange-600 transition-colors">${esc(x.fullName || '-')}</p>
        ${career ? `<p class="text-[11px] text-stone-600 line-clamp-1 mt-0.5">${esc(career)}</p>` : `<p class="text-[11px] text-stone-400 line-clamp-1 mt-0.5">${esc(batchLabel(x.batch))}</p>`}
        ${org ? `<p class="text-[10px] text-stone-400 line-clamp-1">${esc(org)}</p>` : ''}
      </div>
    </button>
  `;
}

function renderYearbookSpread(direction = 'none') {
  const stage = $('#yearbook-stage');
  if (!stage || !ybSpreads.length) return;

  const spread = ybSpreads[ybCurrentSpread] || ybSpreads[0];
  const animClass = direction === 'next' ? 'yb-anim-next' : direction === 'prev' ? 'yb-anim-prev' : '';
  const schoolName = schoolSettings?.info?.nameTh || 'โรงเรียนวัดหนองแวงวิทยา';
  const logoUrl = schoolSettings?.branding?.logoUrl || '';
  const filterNote = $('#batch-filter').value ? `ฉบับคัดสรร • ${$('#batch-filter').value}` : (directoryMode === 'scholarship' ? 'ฉบับนักเรียนทุนเฉลิมราชกุมารี' : 'ฉบับรวมทุกรุ่น');

  if (spread.type === 'cover') {
    stage.innerHTML = `
      <div class="yb-hardcover ${animClass} p-6 sm:p-8 flex flex-col cursor-pointer" onclick="flipNext()">
        <div class="yb-hardcover-spine"></div>
        <div class="yb-gold-frame rounded-2xl flex-1 ml-4 p-6 sm:p-8 flex flex-col items-center justify-between text-center">
          <div class="space-y-1.5">
            <p class="font-num text-[10px] tracking-[0.28em] uppercase text-amber-300/80">ALUMNI YEARBOOK EDITION</p>
            <p class="text-xs text-amber-200/75">${esc(filterNote)}</p>
          </div>

          <div class="my-6 flex flex-col items-center">
            <div class="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-white/10 border-2 border-amber-300/50 p-3 flex items-center justify-center shadow-2xl mb-6">
              ${logoUrl
                ? `<img src="${esc(logoUrl)}" alt="ตราโรงเรียน" class="w-full h-full object-contain">`
                : `<i data-lucide="award" class="w-12 h-12 text-amber-300"></i>`}
            </div>
            <h2 class="font-display text-3xl sm:text-4xl font-extrabold yb-gold-text leading-tight">สมุดทำเนียบรุ่น</h2>
            <p class="font-display text-base sm:text-lg font-semibold text-amber-100/95 mt-2">${esc(schoolName)}</p>
            <div class="w-20 h-px bg-gradient-to-r from-transparent via-amber-300/70 to-transparent my-5"></div>
            <p class="text-xs sm:text-sm text-stone-300/90 max-w-xs leading-relaxed">สายใยแห่งความทรงจำจากรั้วเหลือง–ฟ้า<br>รวมรายนามศิษย์เก่าทุกรุ่นในรูปแบบหนังสือรุ่นออนไลน์</p>
          </div>

          <div class="w-full space-y-4">
            <div class="grid grid-cols-2 gap-3 max-w-xs mx-auto">
              <div class="rounded-xl bg-white/5 border border-amber-300/20 py-2.5 px-3">
                <p class="font-num text-xl font-extrabold text-amber-300">${spread.totalMembers.toLocaleString('th-TH')}</p>
                <p class="text-[10px] text-stone-300">ศิษย์เก่าในเล่ม</p>
              </div>
              <div class="rounded-xl bg-white/5 border border-amber-300/20 py-2.5 px-3">
                <p class="font-num text-xl font-extrabold text-amber-300">${spread.totalBatches.toLocaleString('th-TH')}</p>
                <p class="text-[10px] text-stone-300">รุ่นที่บันทึก</p>
              </div>
            </div>
            <span class="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-stone-950 font-display font-bold text-sm shadow-lg">
              เปิดสมุดทำเนียบรุ่น <i data-lucide="arrow-right" class="w-4 h-4"></i>
            </span>
          </div>
        </div>
      </div>
    `;
  } else if (spread.type === 'toc') {
    stage.innerHTML = `
      <div class="yb-open-book ${animClass}">
        <div class="yb-center-spine"></div>

        <!-- Left Page: Preface -->
        <div class="yb-page yb-page-left">
          <div>
            <div class="flex items-center justify-between text-[10px] font-bold tracking-[0.18em] uppercase text-amber-800/70 pb-3 border-b border-amber-900/10">
              <span>${esc(schoolName)}</span>
              <span>คำนำ</span>
            </div>
            <div class="mt-8 space-y-4">
              <span class="inline-flex items-center gap-1.5 text-[11px] font-bold text-orange-700 bg-orange-50 border border-orange-200/70 px-3 py-1 rounded-full">
                <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> ความทรงจำจากรั้วเหลือง–ฟ้า
              </span>
              <h2 class="font-display text-2xl sm:text-3xl font-bold text-stone-900 leading-snug">บันทึกสายใยแห่งศิษย์เก่า<br>จากอดีตสู่ปัจจุบัน</h2>
              <p class="text-sm text-stone-600 leading-relaxed">
                สมุดทำเนียบรุ่นออนไลน์เล่มนี้จัดทำขึ้นเพื่อรวบรวมรายนาม ความภาคภูมิใจ และเส้นทางการเติบโตของศิษย์เก่าทุกท่านที่ได้ผ่านการบ่มเพาะทั้งหลักธรรมและวิชาการ ณ วัดหนองแวง พระอารามหลวง
              </p>
              <blockquote class="border-l-4 border-amber-500 pl-4 py-1 text-sm italic text-amber-900 bg-amber-50/70 rounded-r-xl">
                "นตฺถิ ปญฺญาสมา อาภา — แสงสว่างเสมอด้วยปัญญา ไม่มี"
              </blockquote>
            </div>
          </div>

          <div class="pt-4 border-t border-amber-900/10 flex items-center justify-between text-xs text-stone-400">
            <span class="font-display">หน้า ๑</span>
            <span>Digital Yearbook</span>
          </div>
          <button type="button" onclick="flipPrev()" class="yb-corner-btn yb-corner-left" title="กลับไปปกหน้า" aria-label="หน้าก่อนหน้า"></button>
        </div>

        <!-- Right Page: Interactive Table of Contents -->
        <div class="yb-page yb-page-right">
          <div class="flex flex-col flex-1 min-h-0">
            <div class="flex items-center justify-between text-[10px] font-bold tracking-[0.18em] uppercase text-amber-800/70 pb-3 border-b border-amber-900/10">
              <span>TABLE OF CONTENTS</span>
              <span>สารบัญรุ่น</span>
            </div>
            <h3 class="font-display text-xl font-bold text-stone-900 mt-5 mb-1">สารบัญทำเนียบรุ่น</h3>
            <p class="text-xs text-stone-500 mb-4">คลิกชื่อรุ่นเพื่อเปิดไปยังหน้านั้นทันที</p>

            <div class="space-y-2 overflow-y-auto pr-1 flex-1 max-h-[430px]">
              ${spread.chapters.map((ch, idx) => `
                <button type="button" onclick="jumpToSpread(${ch.spreadIndex})" class="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white hover:bg-orange-50 border border-amber-900/10 hover:border-orange-300 transition-all group text-left">
                  <div class="flex items-center gap-3 min-w-0">
                    <span class="font-num w-7 h-7 rounded-lg bg-amber-100 text-amber-800 text-xs font-bold flex items-center justify-center shrink-0">${idx + 1}</span>
                    <div class="min-w-0">
                      <p class="font-display font-bold text-sm text-stone-800 group-hover:text-orange-700 truncate">${esc(ch.batch)}</p>
                      <p class="text-[11px] text-stone-400">${ch.count.toLocaleString('th-TH')} ท่าน</p>
                    </div>
                  </div>
                  <span class="font-num text-xs font-semibold text-amber-800 shrink-0">หน้า ${toThaiDigits(ch.startPage)} →</span>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="pt-4 border-t border-amber-900/10 flex items-center justify-between text-xs text-stone-400">
            <span>คลิกมุมขวาเพื่อเปิดอ่าน</span>
            <span class="font-display">หน้า ๒</span>
          </div>
          <button type="button" onclick="flipNext()" class="yb-corner-btn yb-corner-right" title="พลิกหน้าถัดไป" aria-label="หน้าถัดไป"></button>
        </div>
      </div>
    `;
  } else if (spread.type === 'backcover') {
    stage.innerHTML = `
      <div class="yb-hardcover ${animClass} p-6 sm:p-8 flex flex-col">
        <div class="yb-hardcover-spine"></div>
        <div class="yb-gold-frame rounded-2xl flex-1 ml-4 p-6 sm:p-8 flex flex-col items-center justify-between text-center">
          <p class="font-num text-[10px] tracking-[0.26em] uppercase text-amber-300/75">THE END • WNW ALUMNI</p>

          <div class="my-6 space-y-4">
            <div class="w-16 h-16 mx-auto rounded-2xl bg-amber-400/15 border border-amber-300/40 text-amber-300 flex items-center justify-center">
              <i data-lucide="heart-handshake" class="w-8 h-8"></i>
            </div>
            <h2 class="font-display text-2xl sm:text-3xl font-bold yb-gold-text">ร่วมเป็นส่วนหนึ่งของสมุดรุ่น</h2>
            <p class="text-sm text-stone-300 max-w-xs mx-auto leading-relaxed">ยังไม่พบชื่อของคุณในสมุดทำเนียบ? ส่งข้อมูลและรูปถ่ายเพื่อบันทึกไว้ในประวัติศาสตร์ของโรงเรียนได้เลยครับ</p>
            <div class="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
              <a href="./register/index.html" class="px-5 py-2.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-stone-950 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5">
                <i data-lucide="send" class="w-4 h-4"></i> ส่งข้อมูลศิษย์เก่า
              </a>
              <a href="./pathways/index.html" class="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-amber-300/30 text-amber-100 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5">
                <i data-lucide="route" class="w-4 h-4"></i> เส้นทางศึกษาต่อ
              </a>
            </div>
          </div>

          <button type="button" onclick="jumpToSpread(0)" class="text-xs font-semibold text-amber-300 hover:text-white inline-flex items-center gap-1.5">
            <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i> กลับไปหน้าปกแรก
          </button>
        </div>
      </div>
    `;
  } else {
    // Standard 2-Page Yearbook Spread
    stage.innerHTML = `
      <div class="yb-open-book ${animClass}">
        <div class="yb-center-spine"></div>

        <!-- Left Page -->
        <div class="yb-page yb-page-left">
          <div class="flex-1 flex flex-col">
            <div class="flex items-center justify-between text-[10px] font-bold tracking-[0.14em] uppercase text-amber-800/75 pb-2.5 border-b border-amber-900/10 mb-4">
              <span class="truncate">${esc(schoolName)}</span>
              <span class="text-orange-700 shrink-0">${esc(spread.batch)}</span>
            </div>

            ${spread.isChapterStart ? `
              <div class="mb-3.5 flex items-center justify-between bg-amber-50/90 border border-amber-200/70 rounded-xl px-3.5 py-2">
                <div>
                  <p class="text-[10px] font-bold uppercase tracking-wider text-amber-700">CLASS CHAPTER</p>
                  <h3 class="font-display text-lg font-bold text-stone-900 leading-tight">${esc(spread.batch)}</h3>
                </div>
                <span class="font-num text-xs font-bold text-orange-700 bg-white px-2.5 py-1 rounded-full border border-orange-200/70">${spread.totalInBatch} ท่าน</span>
              </div>` : ''}

            <div class="grid grid-cols-2 gap-3 my-auto">
              ${spread.leftItems.map(portraitTileHtml).join('')}
            </div>
          </div>

          <div class="pt-3 mt-4 border-t border-amber-900/10 flex items-center justify-between text-xs text-stone-400">
            <span class="font-display font-semibold text-stone-500">หน้า ${toThaiDigits(spread.leftNo)}</span>
            <span class="text-[11px]">คลิกรูปเพื่อเปิดประวัติ</span>
          </div>
          <button type="button" onclick="flipPrev()" class="yb-corner-btn yb-corner-left" title="หน้าก่อนหน้า" aria-label="หน้าก่อนหน้า"></button>
        </div>

        <!-- Right Page -->
        <div class="yb-page yb-page-right">
          <div class="flex-1 flex flex-col">
            <div class="flex items-center justify-between text-[10px] font-bold tracking-[0.14em] uppercase text-amber-800/75 pb-2.5 border-b border-amber-900/10 mb-4">
              <span class="text-orange-700">${esc(spread.batch)}</span>
              <span>YEARBOOK</span>
            </div>

            ${spread.rightItems.length
              ? `<div class="grid grid-cols-2 gap-3 my-auto">${spread.rightItems.map(portraitTileHtml).join('')}</div>`
              : `<div class="my-auto text-center p-6 rounded-2xl border border-dashed border-amber-900/20 bg-amber-50/40 space-y-2.5">
                  <div class="w-12 h-12 mx-auto rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center"><i data-lucide="feather" class="w-6 h-6"></i></div>
                  <p class="font-display font-bold text-stone-800 text-base">บันทึกท้ายรุ่น ${esc(spread.batch)}</p>
                  <p class="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">ศิษย์เก่าท่านใดในรุ่นนี้ที่ยังไม่มีรายชื่อ สามารถส่งข้อมูลเพิ่มเติมเข้าสู่สมุดทำเนียบได้ตลอดเวลา</p>
                  <a href="./register/index.html" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold mt-1"><i data-lucide="plus" class="w-3.5 h-3.5"></i> เพิ่มชื่อเพื่อนร่วมรุ่น</a>
                </div>`}
          </div>

          <div class="pt-3 mt-4 border-t border-amber-900/10 flex items-center justify-between text-xs text-stone-400">
            <span class="text-[11px]">รั้วเหลือง–ฟ้า วัดหนองแวงวิทยา</span>
            <span class="font-display font-semibold text-stone-500">หน้า ${toThaiDigits(spread.rightNo)}</span>
          </div>
          <button type="button" onclick="flipNext()" class="yb-corner-btn yb-corner-right" title="พลิกหน้าถัดไป" aria-label="หน้าถัดไป"></button>
        </div>
      </div>
    `;
  }

  // Bind portrait clicks inside the spread
  stage.querySelectorAll('[data-profile-id]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      openProfile(btn.dataset.profileId);
    });
  });

  // Update controls
  $('#yb-spread-indicator').textContent = spread.label || '';
  $('#yb-page-fraction').textContent = `${ybCurrentSpread + 1} / ${ybSpreads.length}`;
  const scrubber = $('#yb-scrubber');
  if (scrubber) {
    scrubber.max = Math.max(0, ybSpreads.length - 1);
    scrubber.value = ybCurrentSpread;
  }
  $('#yb-prev-btn').disabled = ybCurrentSpread <= 0;
  $('#yb-next-btn').disabled = ybCurrentSpread >= ybSpreads.length - 1;

  if (window.lucide) lucide.createIcons();
}

window.flipNext = () => {
  if (ybCurrentSpread < ybSpreads.length - 1) {
    ybCurrentSpread++;
    playPageTurnSound();
    renderYearbookSpread('next');
  }
};

window.flipPrev = () => {
  if (ybCurrentSpread > 0) {
    ybCurrentSpread--;
    playPageTurnSound();
    renderYearbookSpread('prev');
  }
};

window.jumpToSpread = idx => {
  const target = Math.max(0, Math.min(ybSpreads.length - 1, Number(idx) || 0));
  if (target === ybCurrentSpread) return;
  const dir = target > ybCurrentSpread ? 'next' : 'prev';
  ybCurrentSpread = target;
  playPageTurnSound();
  renderYearbookSpread(dir);
};

// --- Grid View Renderer ---
function cardHtml(x) {
  const photo = x.photo || placeholderAvatar(x.fullName);
  const career = x.currentPosition || x.occupation || '';
  const org = x.organization || '';
  return `<button type="button" data-profile-id="${esc(x.id)}" class="alumni-card yb-card rounded-3xl p-4 text-left w-full group">
    <div class="relative aspect-square rounded-2xl overflow-hidden bg-stone-100">
      <img src="${esc(photo)}" onerror="this.src='${placeholderAvatar(x.fullName)}'" class="w-full h-full object-cover object-top" alt="${esc(x.fullName)}" loading="lazy">
      ${x.source === 'staff' ? '<span class="absolute top-2.5 left-2.5 bg-stone-900/80 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full backdrop-blur">บุคลากร</span>' : ''}
      ${x.featured ? '<span class="absolute top-2.5 right-2.5 bg-amber-400 text-amber-950 text-[10px] font-black px-2.5 py-0.5 rounded-full">โดดเด่น</span>' : ''}
      ${x.isRoyalScholarship ? '<span class="absolute bottom-2.5 left-2.5 bg-fuchsia-600/90 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full backdrop-blur">ทุนเฉลิมราชกุมารี</span>' : ''}
    </div>
    <div class="mt-3.5">
      <span class="inline-flex text-[10px] font-bold text-orange-700 bg-orange-50 border border-orange-200/70 px-2.5 py-0.5 rounded-full">${esc(batchLabel(x.batch))}</span>
      <h3 class="font-display font-bold text-stone-900 mt-1.5 group-hover:text-orange-600 transition-colors line-clamp-2 text-sm sm:text-base">${esc(x.fullName || '-')}</h3>
      ${career ? `<p class="text-xs text-stone-600 mt-1 line-clamp-1">${esc(career)}</p>` : ''}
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

  // 1. Always render Print / Grid container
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
        <div><p class="font-num text-xs font-bold text-orange-600 uppercase tracking-wider">CLASS DIRECTORY</p><h2 class="font-display text-2xl font-bold text-stone-900 mt-0.5">${esc(batch)}</h2></div>
        <span class="text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200/70 px-3 py-1 rounded-full">${members.length.toLocaleString('th-TH')} คน</span>
      </div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">${members.map(cardHtml).join('')}</div>
    </section>`;
  }).join('');
  dir.querySelectorAll('[data-profile-id]').forEach(btn => btn.addEventListener('click', () => openProfile(btn.dataset.profileId)));
  $('#print-filter-label').textContent = selected ? `รุ่น: ${selected}` : 'ทุกรุ่น';

  // 2. Build & Render 3D Yearbook Flipbook
  const built = buildYearbookSpreads(list);
  ybSpreads = built.spreads;

  const chapterSelect = $('#yb-chapter-jump');
  if (chapterSelect) {
    chapterSelect.innerHTML = '<option value="">ข้ามไปบท/รุ่น...</option>' +
      built.chapterIndex.map(ch => `<option value="${ch.spreadIndex}">${esc(ch.batch)} (${ch.count} คน)</option>`).join('');
  }

  // If user actively searched or filtered a specific batch, flip directly to the first content spread!
  const hasFilter = Boolean($('#search-input').value.trim() || selected || directoryMode === 'scholarship');
  if (jumpToContent && hasFilter && ybSpreads.length > 2) {
    ybCurrentSpread = 2;
  } else {
    ybCurrentSpread = Math.min(ybCurrentSpread, ybSpreads.length - 1);
  }

  ybSection.classList.toggle('hidden', viewMode !== 'book');
  gridSection.classList.toggle('hidden', viewMode !== 'grid');

  if (viewMode === 'book') renderYearbookSpread('none');
  if (window.lucide) lucide.createIcons();
}

// --- Profile Modal ---
function openProfile(id) {
  const x = combined.find(r => String(r.id) === String(id));
  if (!x) return;
  const photoEl = $('#profile-photo');
  photoEl.src = x.photo || placeholderAvatar(x.fullName);
  photoEl.onerror = () => { photoEl.src = placeholderAvatar(x.fullName); };
  $('#profile-name').textContent = x.fullName || '-';
  $('#profile-career').textContent = x.currentPosition || x.occupation || '';
  $('#profile-org').textContent = x.organization || '';

  const badges = [`<span class="text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200/70 px-3 py-1 rounded-full">${esc(batchLabel(x.batch))}</span>`];
  if (x.graduationYear) badges.push(`<span class="text-xs font-bold bg-stone-100 text-stone-700 px-3 py-1 rounded-full">จบปี ${esc(x.graduationYear)}</span>`);
  if (x.graduationLevel) badges.push(`<span class="text-xs font-bold bg-stone-100 text-stone-700 px-3 py-1 rounded-full">${esc(x.graduationLevel)}</span>`);
  if (x.nakthamLevel) badges.push(`<span class="text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200/70 px-3 py-1 rounded-full">นักธรรม ${esc(x.nakthamLevel)}</span>`);
  if (x.paliLevel) badges.push(`<span class="text-xs font-bold bg-violet-50 text-violet-700 border border-violet-200/70 px-3 py-1 rounded-full">${esc(x.paliLevel)}</span>`);
  if (x.isRoyalScholarship) badges.push(`<span class="text-xs font-bold bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200/70 px-3 py-1 rounded-full">ทุนเฉลิมราชกุมารี${x.royalScholarshipBatch ? ' • ' + esc(x.royalScholarshipBatch) : ''}${x.royalScholarshipPhase ? ' • ' + esc(x.royalScholarshipPhase) : ''}</span>`);
  if (x.source === 'staff') badges.push('<span class="text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200/70 px-3 py-1 rounded-full">บุคลากรปัจจุบัน</span>');
  $('#profile-badges').innerHTML = badges.join('');

  setBioAccordion(x.bio);
  setBlock('#profile-education-wrap', '#profile-education', x.education);

  const pathWrap = $('#profile-pathway-wrap'), pathBox = $('#profile-pathway');
  const pathBits = [];
  if (x.furtherStudyInstitution) pathBits.push(`<div class="flex items-start gap-2"><i data-lucide="building-2" class="w-4 h-4 text-orange-500 shrink-0 mt-0.5"></i><span><strong>สถาบัน:</strong> ${esc(x.furtherStudyInstitution)}</span></div>`);
  if (x.faculty || x.major) pathBits.push(`<div class="flex items-start gap-2"><i data-lucide="book-open" class="w-4 h-4 text-orange-500 shrink-0 mt-0.5"></i><span><strong>คณะ/สาขา:</strong> ${esc([x.faculty, x.major].filter(Boolean).join(' • '))}</span></div>`);
  if (x.degreeLevel || x.studyStartYear || x.studyEndYear) pathBits.push(`<div class="flex items-start gap-2"><i data-lucide="graduation-cap" class="w-4 h-4 text-orange-500 shrink-0 mt-0.5"></i><span><strong>ระดับ/ช่วงเวลา:</strong> ${esc([x.degreeLevel, (x.studyStartYear || x.studyEndYear) ? `พ.ศ. ${x.studyStartYear || '?'}–${x.studyEndYear || '?'}` : ''].filter(Boolean).join(' • '))}</span></div>`);
  if (x.careerGroup) pathBits.push(`<div class="flex items-start gap-2"><i data-lucide="briefcase-business" class="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"></i><span><strong>กลุ่มอาชีพ:</strong> ${esc(x.careerGroup)}</span></div>`);
  if (pathBits.length) { pathBox.innerHTML = pathBits.join(''); pathWrap.classList.remove('hidden'); } else pathWrap.classList.add('hidden');

  const contact = $('#profile-contact-wrap');
  contact.innerHTML = '';
  if (x.showContact) {
    if (x.phone) contact.innerHTML += `<a href="tel:${esc(String(x.phone).replace(/[^0-9+]/g, ''))}" class="inline-flex items-center gap-2 bg-orange-50 text-orange-700 border border-orange-200/70 px-4 py-2 rounded-full text-xs font-bold"><i data-lucide="phone" class="w-3.5 h-3.5"></i>${esc(x.phone)}</a>`;
    if (x.email) contact.innerHTML += `<a href="mailto:${esc(x.email)}" class="inline-flex items-center gap-2 bg-sky-50 text-sky-700 border border-sky-200/70 px-4 py-2 rounded-full text-xs font-bold"><i data-lucide="mail" class="w-3.5 h-3.5"></i>${esc(x.email)}</a>`;
    if (x.facebookUrl) contact.innerHTML += `<a href="${esc(x.facebookUrl)}" target="_blank" rel="noopener" class="inline-flex items-center gap-2 bg-indigo-50 text-indigo-700 border border-indigo-200/70 px-4 py-2 rounded-full text-xs font-bold"><i data-lucide="external-link" class="w-3.5 h-3.5"></i>Facebook</a>`;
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
  document.body.style.overflow = '';
}

function renderError(msg) {
  $('#yearbook-stage').innerHTML = `<div class="yb-card rounded-3xl p-10 text-center text-red-600 font-bold">${esc(msg)}</div>`;
  $('#directory').innerHTML = `<div class="yb-card rounded-3xl p-10 text-center text-red-600 font-bold">${esc(msg)}</div>`;
}

// --- Event Listeners ---
$('#search-input').addEventListener('input', () => render(true));
$('#batch-filter').addEventListener('change', () => render(true));
$('#print-btn').addEventListener('click', () => window.print());

// View Mode Switcher
document.querySelectorAll('[data-view-mode]').forEach(btn => btn.addEventListener('click', () => {
  viewMode = btn.dataset.viewMode || 'book';
  document.querySelectorAll('[data-view-mode]').forEach(b => {
    const active = b.dataset.viewMode === viewMode;
    b.className = active
      ? 'inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-bold bg-stone-900 text-white shadow-xs transition-all'
      : 'inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-bold text-stone-600 hover:text-stone-900 transition-all';
  });
  render(false);
}));

// Directory Mode Tabs
document.querySelectorAll('[data-directory-mode]').forEach(btn => btn.addEventListener('click', () => {
  directoryMode = btn.dataset.directoryMode || 'all';
  document.querySelectorAll('.directory-mode-btn').forEach(x => {
    const active = x.dataset.directoryMode === directoryMode;
    if (x.dataset.directoryMode === 'all') {
      x.className = active
        ? 'directory-mode-btn px-3.5 py-2 rounded-full bg-orange-600 text-white text-xs font-bold inline-flex items-center gap-1.5'
        : 'directory-mode-btn px-3.5 py-2 rounded-full bg-stone-100 text-stone-700 text-xs font-bold inline-flex items-center gap-1.5';
    } else {
      x.className = active
        ? 'directory-mode-btn px-3.5 py-2 rounded-full bg-fuchsia-600 text-white text-xs font-bold inline-flex items-center gap-1.5'
        : 'directory-mode-btn px-3.5 py-2 rounded-full bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200/70 text-xs font-bold inline-flex items-center gap-1.5';
    }
  });
  render(true);
}));

// Yearbook Controls
$('#yb-prev-btn').addEventListener('click', () => window.flipPrev());
$('#yb-next-btn').addEventListener('click', () => window.flipNext());
$('#yb-btn-cover').addEventListener('click', () => window.jumpToSpread(0));
$('#yb-btn-toc').addEventListener('click', () => window.jumpToSpread(1));
$('#yb-chapter-jump').addEventListener('change', e => {
  if (e.target.value !== '') {
    window.jumpToSpread(Number(e.target.value));
    e.target.value = '';
  }
});
$('#yb-scrubber').addEventListener('input', e => {
  ybCurrentSpread = Number(e.target.value) || 0;
  renderYearbookSpread('none');
});
$('#yb-sound-btn').addEventListener('click', () => {
  ybSoundEnabled = !ybSoundEnabled;
  const icon = $('#yb-sound-icon');
  if (icon) icon.setAttribute('data-lucide', ybSoundEnabled ? 'volume-2' : 'volume-x');
  if (window.lucide) lucide.createIcons();
});
$('#yb-fullscreen-btn').addEventListener('click', () => {
  ybFullscreen = !ybFullscreen;
  $('#yearbook-section').classList.toggle('yearbook-fullscreen', ybFullscreen);
  $('#yb-fullscreen-label').textContent = ybFullscreen ? 'ออกเต็มจอ' : 'เต็มจอ';
  $('#yb-fullscreen-icon').setAttribute('data-lucide', ybFullscreen ? 'minimize-2' : 'maximize-2');
  document.body.style.overflow = ybFullscreen ? 'hidden' : '';
  if (window.lucide) lucide.createIcons();
});

// Touch Swipe for Mobile Book Flipping
const stageEl = $('#yearbook-stage');
stageEl?.addEventListener('touchstart', e => { ybTouchStartX = e.changedTouches[0].screenX; }, { passive: true });
stageEl?.addEventListener('touchend', e => {
  const dx = e.changedTouches[0].screenX - ybTouchStartX;
  if (Math.abs(dx) > 48) {
    if (dx < 0) window.flipNext();
    else window.flipPrev();
  }
}, { passive: true });

// Keyboard Navigation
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

if (window.lucide) lucide.createIcons();
loadData();
