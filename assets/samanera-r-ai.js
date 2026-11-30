/* ==========================================================================
   สามเณรอาร์ (Samanera R) — WNW School-Wide Gemini AI Assistant & Visual Engine
   Features:
   - Pure circular floating mascot bot button using assets/samanera-r-avatar.jpg
   - Free-form multi-turn Gemini AI chat (`samanera-r-chat` Edge Function) across ALL 22 pages
   - Inline visual image display inside chat bubbles (Supabase school media + Gemini Nano Banana image gen) + Lightbox zoom
   - Autonomous Daily Unique News with cover image on Homepage & Full Reader Modal
   - Live Supabase University Admissions cards WITH cover/logo images -> university-admission/index.html
   - Embedded Student Portal AI Tutor reading live student timetable & exams
   ========================================================================== */

(() => {
  if (window.__WNW_SAMANERA_R_INIT__) return;
  window.__WNW_SAMANERA_R_INIT__ = true;

  const currentScript = document.currentScript || [...document.scripts].find(s => /samanera-r-ai\.js/i.test(s.src || ''));

  function detectBasePath() {
    const explicit = currentScript?.dataset?.base;
    if (explicit) return explicit.replace(/\/+$/, '');
    const src = currentScript?.getAttribute('src') || '';
    if (src.startsWith('../../')) return '../..';
    if (src.startsWith('../')) return '..';
    if (src.startsWith('./') || src.startsWith('assets/')) return '.';
    const p = location.pathname.replace(/\\/g, '/').toLowerCase();
    if (/\/(donation|alumni|admission|student-portal|university-admission)\/(form|donors|history|verify|manager|pathways|register)\//.test(p)) return '../..';
    if (/\/(about|admission|personnel|alumni|news|donation|achievements|student-portal|university-admission|manager)\//.test(p)) return '..';
    return '.';
  }

  function detectPageKey() {
    const p = location.pathname.replace(/\\/g, '/').toLowerCase();
    if (p.includes('/student-portal/')) return 'student-portal';
    if (p.includes('/university-admission/')) return 'university-admission';
    if (p.includes('/admission/')) return 'admission';
    if (p.includes('/alumni/')) return 'alumni';
    if (p.includes('/donation/')) return 'donation';
    if (p.includes('/news/')) return 'news';
    if (p.includes('/about/')) return 'about';
    if (p.includes('/personnel/')) return 'personnel';
    if (p.includes('/achievements/')) return 'achievements';
    if (p.includes('/manager/')) return 'manager';
    return 'home';
  }

  const BASE = detectBasePath();
  const PAGE = detectPageKey();
  const EDGE_FN = 'samanera-r-chat';
  const linkTo = rel => `${BASE}/${rel}`.replace(/^\.\/\.\//, './');
  const AVATAR_URL = linkTo('assets/samanera-r-avatar.jpg');
  const esc = (v = '') => String(v ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
  const isImgUrl = v => typeof v === 'string' && (/^https?:\/\//i.test(v.trim()) || /^data:image\//i.test(v.trim()) || /^\.{0,2}\//.test(v.trim()));

  function avatarImgHtml(cls = 'w-full h-full object-cover') {
    return `<img src="${esc(AVATAR_URL)}" alt="น้องเณรอาร์ AI" class="${cls}" style="width:100%!important;height:100%!important;object-fit:cover!important;">`;
  }

  function getLang() {
    const htmlLang = (document.documentElement.lang || '').toLowerCase();
    if (htmlLang === 'en' || htmlLang === 'th') return htmlLang;
    try {
      const saved = localStorage.getItem('wnw_lang');
      if (saved === 'en' || saved === 'th') return saved;
    } catch (_) {}
    return 'th';
  }

  /* ========================================================================
     LUNAR WAN PHRA ENGINE + DATE UTILITIES
     ======================================================================== */
  function getUpcomingWanPhra() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const refNewMoon = new Date('2024-01-11T12:00:00').getTime();
    const lunarCycle = 29.530588 * 86400000;
    const namesTh = ['แรม ๑๔/๑๕ ค่ำ (วันดับ)', 'ขึ้น ๘ ค่ำ', 'ขึ้น ๑๕ ค่ำ (วันเพ็ญ)', 'แรม ๘ ค่ำ'];
    const namesEn = ['New Moon (Wan Phra)', 'Waxing Half Moon', 'Full Moon (Wan Phra)', 'Waning Half Moon'];
    for (let i = 0; i <= 32; i++) {
      const test = new Date(today.getTime() + i * 86400000);
      test.setHours(12, 0, 0, 0);
      let phase = ((test.getTime() - refNewMoon) % lunarCycle) / lunarCycle;
      if (phase < 0) phase += 1;
      const q = Math.round(phase * 4) % 4;
      let diff = Math.abs(phase - q / 4);
      if (diff > 0.5) diff = 1 - diff;
      if (diff * 29.53 < 0.62) {
        return {
          daysAway: i,
          isToday: i === 0,
          phaseTh: namesTh[q],
          phaseEn: namesEn[q],
          dateTh: test.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
          dateEn: test.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
        };
      }
    }
    return { daysAway: 7, isToday: false, phaseTh: 'วันพระ', phaseEn: 'Buddhist Holy Day', dateTh: '', dateEn: '' };
  }

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function fmtDateShort(v, en = false) {
    if (!v) return en ? 'TBA' : 'ไม่ระบุ';
    const d = new Date(`${String(v).slice(0, 10)}T00:00:00`);
    if (isNaN(d)) return String(v);
    return d.toLocaleDateString(en ? 'en-US' : 'th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function daysUntil(v) {
    if (!v) return null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const d = new Date(`${String(v).slice(0, 10)}T00:00:00`);
    if (isNaN(d)) return null;
    return Math.ceil((d - today) / 86400000);
  }

  function formatReplyHtml(raw = '') {
    let html = esc(raw);
    html = html.replace(/`([^`\n]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-stone-200/80 text-stone-900 font-mono text-[11px]">$1</code>');
    html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong class="font-semibold text-stone-950">$1</strong>');
    html = html.replace(/(^|\n)[ \t]*[-•][ \t]+/g, '$1• ');
    html = html.replace(/\n/g, '<br>');
    return html;
  }

  /* ========================================================================
     SUPABASE EDGE FUNCTION CLIENT (GEMINI 4 HYDROGEN + NANO BANANA IMAGES)
     ======================================================================== */
  let geminiLive = false;
  let previousInteractionId = null;
  let liveDailyRecord = null;
  let isGeneratingNews = false;
  let isSendingChat = false;

  // Live visual media libraries pulled from Supabase
  let cachedUniRows = [];
  let cachedSchoolInfo = null;
  let cachedDonationInfo = null;
  let cachedMediaPool = [];   // { url, caption, tag, href }
  let cachedNewsMedia = [];
  let cachedAwardMedia = [];
  let cachedUniMedia = [];

  async function callSamaneraEdge(body, timeoutMs = 26000) {
    const db = window.SCHOOL_SUPABASE;
    if (!db || !db.functions?.invoke) return null;
    try {
      const res = await Promise.race([
        db.functions.invoke(EDGE_FN, { body }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs))
      ]);
      if (res?.error || !res?.data || res.data.error) return null;
      return res.data;
    } catch (_) {
      return null;
    }
  }

  /* ========================================================================
     FALLBACK DAILY NEWS POOL (WITH CURATED VISUAL COVERS)
     ======================================================================== */
  const DEFAULT_COVER_PHOTOS = [
    'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1513258496099-48168024aec0?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=1200&q=80'
  ];

  const DAILY_TOPICS = [
    {
      catTh: 'วิชาการ & บาลี', catEn: 'Pali & Academics',
      titleTh: 'เคล็ดลับจำศัพท์บาลีและหลักธรรมคู่สามัญให้แม่นยำใน 15 นาทีต่อวัน',
      titleEn: '15-Minute Daily Method to Master Pali Vocabulary Alongside Core Subjects',
      summaryTh: 'น้องเณรอาร์ชวนจัดตารางทบทวนบาลีหลังทำวัตรเย็นด้วยเทคนิคแบ่งช่วงสั้น 15 นาที ควบคู่การสรุปผังความคิด เพื่อเตรียมพร้อมสนามหลวงและสอบปลายภาค',
      summaryEn: 'Samanera R shares a structured 15-minute evening Pali review routine paired with visual mind maps for exam readiness.',
      bodyTh: [
        'การเรียนควบคู่ทั้งแผนกสามัญศึกษาและแผนกธรรม–บาลีเป็นจุดเด่นของสามเณรนักเรียนโรงเรียนวัดหนองแวงวิทยา หากแบ่งเวลาทบทวนอย่างเป็นระบบจะช่วยให้เข้าใจลึกซึ้งโดยไม่เหนื่อยล้า',
        'น้องเณรอาร์แนะนำสูตร “15 นาทีทองหลังทำวัตรเย็น” โดยใช้ 5 นาทีแรกทบทวนคำศัพท์และไวยากรณ์บาลี 5 นาทีถัดมาฝึกแปลประโยคสั้น ๆ และอีก 5 นาทีสรุปประเด็นสำคัญลงสมุดบันทึกประจำตัว',
        'สามเณรสามารถตรวจเช็กตารางเรียนและกำหนดการสอบของตนเองได้ตลอดเวลาผ่านระบบ Student Portal เพื่อให้วางแผนอ่านหนังสือได้ล่วงหน้าอย่างมั่นใจ'
      ],
      bodyEn: [
        'Balancing national secondary subjects with traditional Dhamma and Pali studies is a signature strength of Wat Nongwang Wittaya novices.',
        'Samanera R recommends the Golden 15-Minute Evening Method: 5 minutes reviewing Pali roots, 5 minutes translating short phrases, and 5 minutes capturing key takeaways.',
        'Students can also check daily timetables and upcoming exam schedules anytime in the Student Portal.'
      ],
      quote: 'นตฺถิ ปญฺญาสมา อาภา — แสงสว่างเสมอด้วยปัญญา ไม่มี',
      ctaLabelTh: 'เปิด Student Portal', ctaLabelEn: 'Open Student Portal', ctaHref: 'student-portal/index.html',
      photoIdx: 1
    },
    {
      catTh: 'แนะแนวศึกษาต่อ', catEn: 'University Guidance',
      titleTh: 'เช็กลิสต์เตรียมแฟ้มสะสมผลงาน (Portfolio) สำหรับสามเณร ม.ปลาย สู่รั้วมหาวิทยาลัย',
      titleEn: 'Portfolio Checklist for Senior High Novices Preparing for University Admissions',
      summaryTh: 'รวมเอกสารสำคัญที่ควรเก็บสะสมตั้งแต่ ม.4–ม.6 ทั้งเกียรติบัตรวิชาการ ผลสอบธรรม–บาลี และกิจกรรมจิตอาสา พร้อมลิงก์เช็กรอบรับสมัครล่าสุด',
      summaryEn: 'Key documents to collect from Grade 10–12 including academic awards, Dhamma-Pali transcripts, and community service records.',
      bodyTh: [
        'การเตรียมความพร้อมเข้าศึกษาต่อระดับอุดมศึกษาเริ่มต้นได้ตั้งแต่วันนี้ โดยเฉพาะรอบ Portfolio และโควตาพิเศษสำหรับนักเรียนโรงเรียนพระปริยัติธรรม',
        'น้องเณรอาร์แนะนำให้รวบรวมเอกสาร 4 หมวดหลัก ได้แก่ ใบแสดงผลการเรียนและผลสอบธรรม–บาลี ภาพกิจกรรมจิตอาสา เกียรติบัตรการแข่งขัน และแรงบันดาลใจในการเลือกคณะสาขา',
        'สามเณรสามารถติดตามประกาศเปิดรับสมัครของมหาวิทยาลัยต่าง ๆ ที่น้องเณรอาร์ดึงมาอัปเดตสดพร้อมภาพประกอบได้ทุกวันในศูนย์ประชาสัมพันธ์ศึกษาต่อ'
      ],
      bodyEn: [
        'Preparing early for university Portfolio and quota rounds gives novice students a strong advantage.',
        'Collect four core folders: transcripts & Dhamma-Pali certificates, community service photos, academic competition awards, and a clear personal statement.',
        'Check live open university rounds anytime in our University Admission Hub.'
      ],
      quote: 'วิริเยน ทุกฺขมจฺเจติ — บุคคลล่วงทุกข์ได้เพราะความเพียร',
      ctaLabelTh: 'ดูข่าวรับสมัครมหาวิทยาลัย', ctaLabelEn: 'University Admission Hub', ctaHref: 'university-admission/index.html',
      photoIdx: 0
    },
    {
      catTh: 'กิจวัตร & สติปัญญา', catEn: 'Novice Mindfulness',
      titleTh: 'เริ่มต้นเช้าวันใหม่อย่างมีสติ: พลังของวัตรเช้าต่อสมาธิในการเรียนห้องเรียน',
      titleEn: 'Mindful Mornings: How Morning Chanting Boosts Classroom Focus',
      summaryTh: 'เจาะลึกความเชื่อมโยงระหว่างการเจริญสติทำวัตรเช้ากับความจำระยะยาว ช่วยให้เรียนวิชาคณิตศาสตร์ วิทยาศาสตร์ และภาษาอังกฤษได้อย่างปลอดโปร่ง',
      summaryEn: 'Exploring how morning chanting and mindfulness sharpen working memory for math, science, and languages.',
      bodyTh: [
        'กิจวัตรยามเช้าของสามเณรตั้งแต่การทำวัตรสวดมนต์และเจริญจิตภาวนา เป็นการฝึกสมาธิชั้นยอดก่อนเข้าสู่ห้องเรียนในเวลา 08.30 น.',
        'เมื่อจิตใจสงบและปลอดโปร่ง สมองจะพร้อมเปิดรับความรู้ใหม่ ๆ ทั้งวิชาสายวิทย์–คณิต ภาษาต่างประเทศ และเทคโนโลยีคอมพิวเตอร์ได้ดียิ่งขึ้น',
        'น้องเณรอาร์ขอเชิญชวนทุกคนตั้งเป้าหมายเล็ก ๆ ประจำวันนี้ 1 อย่าง และลงมือทำให้สำเร็จด้วยความตั้งใจ'
      ],
      bodyEn: [
        'The peaceful rhythm of morning chanting and brief meditation prepares the mind before academic classes begin at 08:30.',
        'A calm, centered focus dramatically improves retention across sciences, mathematics, languages, and digital skills.',
        'Set one meaningful learning goal for today and complete it with steady mindfulness.'
      ],
      quote: 'สติ โลกสฺมิ ชาคโร — สติเป็นธรรมเครื่องตื่นในโลก',
      ctaLabelTh: 'ดูกิจวัตรสามเณร', ctaLabelEn: 'Explore Daily Rhythm', ctaHref: 'about/index.html',
      photoIdx: 2
    },
    {
      catTh: 'เทคโนโลยี & AI เพื่อการศึกษา', catEn: 'Digital & AI Learning',
      titleTh: 'ใช้ AI อย่างรู้เท่าทัน: 3 แนวทางใช้ผู้ช่วยดิจิทัลช่วยสรุปบทเรียนให้เข้าใจไวขึ้น',
      titleEn: 'Smart AI Habits: 3 Responsible Ways Students Can Summarize Lessons Faster',
      summaryTh: 'น้องเณรอาร์ชวนฝึกตั้งคำถามให้ชัด สรุปเนื้อหาเป็นหัวข้อ และตรวจสอบความถูกต้องก่อนนำไปใช้ เพื่อให้เทคโนโลยีช่วยเสริมปัญญาอย่างแท้จริง',
      summaryEn: 'Samanera R shares three healthy habits for asking clear questions, outlining concepts, and fact-checking with AI.',
      bodyTh: [
        'ในยุคดิจิทัล เทคโนโลยี AI สามารถเป็นผู้ช่วยทบทวนบทเรียนที่ดีได้ หากเราใช้เป็นเครื่องมือ “เสริมความเข้าใจ” ไม่ใช่การคัดลอกโดยไม่คิดวิเคราะห์',
        'แนวทางที่น้องเณรอาร์แนะนำคือ อ่านเนื้อหาเองก่อนแล้วค่อยให้ช่วยสรุปจุดสำคัญ ฝึกตั้งคำถามเชิงเปรียบเทียบ และทดลองอธิบายย้อนกลับด้วยภาษาของตนเอง',
        'สามารถแตะไอคอนวงกลมน้องเณรอาร์มุมขวาล่างเพื่อถามการบ้าน แปลภาษา หรือดึงภาพประกอบได้ทุกหน้าตลอด 24 ชั่วโมง'
      ],
      bodyEn: [
        'AI tools are most valuable when used to deepen understanding rather than replace critical thinking.',
        'Read your material first, ask comparative questions to clarify tough ideas, and restate concepts in your own words.',
        'Tap the circular Samanera R button anytime on any page to ask freely.'
      ],
      quote: 'สุสฺสูสํ ลภเต ปญฺญํ — ผู้ใฝ่ฟัง ย่อมได้ปัญญา',
      ctaLabelTh: 'คุยกับน้องเณรอาร์', ctaLabelEn: 'Chat with Samanera R', ctaAction: 'openChat',
      photoIdx: 3
    },
    {
      catTh: 'ทุนการศึกษา & โอกาส', catEn: 'Scholarships & Opportunities',
      titleTh: 'เส้นทางสู่ทุนพระราชทานและทุนต่ออุดมศึกษาของศิษย์เก่าวัดหนองแวงวิทยา',
      titleEn: 'Pathways to Royal Scholarships & Higher Education from WNW Alumni',
      summaryTh: 'เปิดแรงบันดาลใจจากรุ่นพี่ศิษย์เก่าทุนเฉลิมราชกุมารีและศิษย์เก่าที่สำเร็จการศึกษาจากมหาวิทยาลัยชั้นนำ เพื่อส่งต่อกำลังใจให้สามเณรรุ่นน้อง',
      summaryEn: 'Inspiring journeys of Royal Scholarship alumni and university graduates from Wat Nongwang Wittaya School.',
      bodyTh: [
        'โรงเรียนวัดหนองแวงวิทยาภาคภูมิใจในศิษย์เก่าหลายรุ่นที่เติบโตเป็นกำลังสำคัญทั้งในคณะสงฆ์ ภาคราชการ ครูอาจารย์ และนักวิชาการ',
        'หลายท่านเริ่มต้นจากความขยันหมั่นเพียร รักษาความประพฤติเรียบร้อย และตั้งใจเรียนทั้งสายสามัญและพระปริยัติธรรมจนได้รับทุนการศึกษาต่อเนื่องระดับอุดมศึกษา',
        'สามารถเปิดชมเรื่องราวและเส้นทางของรุ่นพี่ในรูปแบบหนังสือรุ่น 3 มิติได้ที่หน้าทำเนียบรุ่นศิษย์เก่า'
      ],
      bodyEn: [
        'Wat Nongwang Wittaya alumni serve proudly across monastic leadership, academia, public service, and education.',
        'Consistent discipline and dual-track academic dedication have opened doors to prestigious scholarships and universities.',
        'Explore their stories in our interactive 3D Alumni Yearbook.'
      ],
      quote: 'อตฺตา หิ อตฺตโน นาโถ — ตนแลเป็นที่พึ่งแห่งตน',
      ctaLabelTh: 'เปิดสมุดทำเนียบรุ่น 3D', ctaLabelEn: 'Open 3D Yearbook', ctaHref: 'alumni/index.html',
      photoIdx: 4
    },
    {
      catTh: 'รับสมัครนักเรียนใหม่', catEn: 'School Admissions',
      titleTh: 'โอกาสทางการศึกษาฟรี 100%: เปิดรับสมัครนักเรียนระดับ ม.1 และ ม.4 ออนไลน์ตลอด 24 ชม.',
      titleEn: '100% Tuition-Free Education: Online Admissions Open for Grade 7 & Grade 10',
      summaryTh: 'โรงเรียนวัดหนองแวงวิทยาสนับสนุนทุนการศึกษา ภัตตาหาร ที่พัก และอุปกรณ์การเรียนครบถ้วน พร้อมระบบสมัครออนไลน์และพิมพ์ใบสมัคร A4 ได้ทันที',
      summaryEn: 'Full scholarship support including tuition, meals, accommodation, and online registration with instant A4 printable form.',
      bodyTh: [
        'สำหรับเยาวชนชายและผู้ปกครองที่มองหาสถานศึกษาที่มุ่งเน้นทั้งวิชาการทันสมัยและคุณธรรมจริยธรรม โรงเรียนวัดหนองแวงวิทยาเปิดโอกาสให้เรียนฟรีตลอดหลักสูตร',
        'ผู้สมัครสามารถกรอกใบสมัครออนไลน์ได้สะดวกผ่านมือถือหรือคอมพิวเตอร์ ตรวจสอบสถานะการสมัคร และสั่งพิมพ์ใบสมัครฉบับทางการขนาด A4 ได้ทันทีจากระบบ',
        'หากมีข้อสงสัยเรื่องคุณสมบัติหรือเอกสารประกอบการสมัคร สามารถสอบถามน้องเณรอาร์ได้ทันที'
      ],
      bodyEn: [
        'Wat Nongwang Wittaya School provides a tuition-free, holistic education blending modern secondary academics with Buddhist ethics.',
        'Applicants can complete online registration on any device, track status, and print an official A4 application sheet directly.',
        'Ask Samanera R anytime for eligibility and document checklists.'
      ],
      quote: 'สพฺพทานํ ธมฺมทานํ ชินาติ — การให้ธรรมเป็นทาน ย่อมชนะการให้ทั้งปวง',
      ctaLabelTh: 'ไปหน้าสมัครเรียนออนไลน์', ctaLabelEn: 'Apply Online', ctaHref: 'admission/index.html',
      photoIdx: 5
    }
  ];

  let dailyVariationOffset = 0;
  let activeDailyArticle = null;

  function pickCoverImage(seed, fallbackIdx = 0) {
    if (cachedMediaPool.length) {
      return cachedMediaPool[seed % cachedMediaPool.length].url;
    }
    return DEFAULT_COVER_PHOTOS[fallbackIdx % DEFAULT_COVER_PHOTOS.length];
  }

  function buildDailyNewsArticle(offset = 0) {
    const now = new Date();
    const key = todayKey();
    const seed = hashString(`${key}#wnw-samanera-r#${offset}`);
    const wp = getUpcomingWanPhra();
    const en = getLang() === 'en';
    const dateStr = now.toLocaleDateString(en ? 'en-US' : 'th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const wpLine = en
      ? (wp.isToday ? `Today is Buddhist Holy Day (${wp.phaseEn}). May today bring clarity and merit.` : `Next Buddhist Holy Day (${wp.phaseEn}) is in ${wp.daysAway} days (${wp.dateEn}).`)
      : (wp.isToday ? `วันนี้ตรงกับวันพระ (${wp.phaseTh}) ขอเชิญชวนร่วมรักษาศีล เจริญภาวนา และทำจิตใจให้ผ่องใส` : `อีก ${wp.daysAway} วัน จะถึงวันพระถัดไป (${wp.phaseTh} — ${wp.dateTh})`);

    if (liveDailyRecord) {
      const r = liveDailyRecord;
      const imgUrl = isImgUrl(r.image_url) ? r.image_url : pickCoverImage(seed, 0);
      return {
        id: `gemini-${r.edition || key}`,
        edition: r.edition || `SR-${key.replace(/-/g, '')}`,
        isGemini: true,
        dateStr,
        cat: en ? (r.cat_en || r.cat_th) : r.cat_th,
        angle: en ? (r.angle_en || 'Gemini AI') : (r.angle_th || 'เขียนสดโดย Gemini AI'),
        title: en ? (r.title_en || r.title_th) : r.title_th,
        summary: en ? (r.summary_en || r.summary_th) : r.summary_th,
        paragraphs: [
          ...(en ? (Array.isArray(r.paragraphs_en) && r.paragraphs_en.length ? r.paragraphs_en : r.paragraphs_th || []) : (r.paragraphs_th || [])),
          wpLine
        ],
        quote: r.quote || 'นตฺถิ ปญฺญาสมา อาภา — แสงสว่างเสมอด้วยปัญญา ไม่มี',
        imageUrl: imgUrl,
        wanPhraLine: wpLine,
        ctaLabel: en ? (r.cta_label_en || 'Explore') : (r.cta_label_th || 'ดูเพิ่มเติม'),
        ctaHref: r.cta_href ? linkTo(r.cta_href) : linkTo('news/index.html'),
        ctaAction: ''
      };
    }

    const topic = DAILY_TOPICS[seed % DAILY_TOPICS.length];
    return {
      id: `ai-daily-${key}-${offset}`,
      edition: `SR-${key.replace(/-/g, '')}-${(seed % 899) + 101}`,
      isGemini: false,
      dateStr,
      cat: en ? topic.catEn : topic.catTh,
      angle: en ? 'Daily Brief' : 'ข่าวรายวันอัตโนมัติ',
      title: en ? topic.titleEn : topic.titleTh,
      summary: en ? topic.summaryEn : topic.summaryTh,
      paragraphs: [...(en ? topic.bodyEn : topic.bodyTh), wpLine],
      quote: topic.quote,
      imageUrl: pickCoverImage(seed, topic.photoIdx),
      wanPhraLine: wpLine,
      ctaLabel: en ? topic.ctaLabelEn : topic.ctaLabelTh,
      ctaHref: topic.ctaHref ? linkTo(topic.ctaHref) : '',
      ctaAction: topic.ctaAction || ''
    };
  }

  /* ========================================================================
     LIVE SUPABASE DATA + VISUAL MEDIA LOADER
     ======================================================================== */
  const FALLBACK_UNIVERSITIES = [
    {
      id: 'fallback-mcu',
      university_name: 'มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย (มจร.)',
      faculty: 'คณะพุทธศาสตร์ / ครุศาสตร์ / มนุษยศาสตร์',
      program_name: 'รับสมัครนิสิตใหม่บรรพชิตและคฤหัสถ์ ประจำปีการศึกษา',
      admission_round: 'รอบรับตรง / ทุนการศึกษา',
      status: 'open',
      cover_image_url: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=800&q=80',
      end_date: ''
    },
    {
      id: 'fallback-mbu',
      university_name: 'มหาวิทยาลัยมหามกุฏราชวิทยาลัย (มมร.)',
      faculty: 'คณะศาสนาและปรัชญา / ศึกษาศาสตร์ / สังคมศาสตร์',
      program_name: 'เปิดรับสมัครนักศึกษาระดับปริญญาตรี โควตาโรงเรียนพระปริยัติธรรม',
      admission_round: 'โควตาพิเศษ',
      status: 'open',
      cover_image_url: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=800&q=80',
      end_date: ''
    },
    {
      id: 'fallback-kku',
      university_name: 'มหาวิทยาลัยขอนแก่น (KKU • TCAS)',
      faculty: 'โครงการรับตรงภาคตะวันออกเฉียงเหนือ & Portfolio',
      program_name: 'ติดตามปฏิทินรับสมัคร TCAS และทุนสนับสนุนการศึกษา',
      admission_round: 'TCAS / Portfolio',
      status: 'upcoming',
      cover_image_url: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=800&q=80',
      end_date: ''
    }
  ];

  async function loadLiveSchoolContext() {
    const db = window.SCHOOL_SUPABASE;
    if (!db) { cachedUniRows = []; return; }

    const wp = getUpcomingWanPhra();
    const wpText = wp.isToday ? `วันนี้วันพระ (${wp.phaseTh})` : `อีก ${wp.daysAway} วันถึงวันพระ (${wp.phaseTh} ${wp.dateTh})`;

    const tasks = [
      db.from('university_admissions')
        .select('id,university_name,faculty,program_name,admission_round,status,end_date,cover_image_url,logo_url,apply_url,announcement_url,featured')
        .eq('published', true)
        .order('featured', { ascending: false })
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false })
        .limit(6),
      db.from('site_settings').select('data').eq('id', 1).maybeSingle(),
      db.from('donation_settings').select('bank_name,bank_account_name,bank_account_no,promptpay,qr_image_url,banner_url').eq('id', 1).maybeSingle(),
      db.from('news').select('title,image_url,category').eq('published', true).order('created_at', { ascending: false }).limit(6),
      db.from('achievements').select('title,year,image_url').eq('published', true).order('created_at', { ascending: false }).limit(6),
      callSamaneraEdge({ action: 'health' }, 6000)
    ];

    if (PAGE === 'home' || PAGE === 'student-portal') {
      tasks.push(callSamaneraEdge({ action: 'daily_news', wanPhraLine: wpText, forceRefresh: false }, 22000));
    }

    const [uniRes, setRes, donRes, newsRes, achRes, healthRes, dailyRes] = await Promise.allSettled(tasks);

    cachedMediaPool = [];
    cachedUniMedia = [];
    cachedNewsMedia = [];
    cachedAwardMedia = [];

    if (uniRes.status === 'fulfilled' && !uniRes.value.error && Array.isArray(uniRes.value.data)) {
      cachedUniRows = uniRes.value.data;
      cachedUniRows.forEach(u => {
        const img = isImgUrl(u.cover_image_url) ? u.cover_image_url : (isImgUrl(u.logo_url) ? u.logo_url : '');
        if (img) {
          const item = { url: img, caption: `${u.university_name}${u.admission_round ? ' • ' + u.admission_round : ''}`, tag: 'university', href: 'university-admission/index.html' };
          cachedUniMedia.push(item);
          cachedMediaPool.push(item);
        }
      });
    } else {
      cachedUniRows = [];
    }

    if (setRes.status === 'fulfilled' && setRes.value.data?.data) {
      cachedSchoolInfo = setRes.value.data.data;
      const d = cachedSchoolInfo;
      if (Array.isArray(d.heroSlides)) {
        d.heroSlides.forEach(s => {
          const u = s?.img || s?.url;
          if (isImgUrl(u)) cachedMediaPool.push({ url: u, caption: s?.title || 'โรงเรียนวัดหนองแวงวิทยา', tag: 'school', href: 'index.html' });
        });
      }
      if (Array.isArray(d.promoSlides)) {
        d.promoSlides.forEach(s => {
          const u = s?.img || s?.url;
          if (isImgUrl(u)) cachedMediaPool.push({ url: u, caption: s?.title || 'ภาพประชาสัมพันธ์โรงเรียน', tag: 'promo', href: 'index.html' });
        });
      }
      if (isImgUrl(d.info?.directorImage)) {
        cachedMediaPool.push({ url: d.info.directorImage, caption: d.info.directorName || 'ผู้อำนวยการโรงเรียน', tag: 'school', href: 'about/index.html' });
      }
    }

    if (donRes.status === 'fulfilled' && donRes.value.data) {
      cachedDonationInfo = donRes.value.data;
      if (isImgUrl(cachedDonationInfo.qr_image_url)) {
        cachedMediaPool.push({ url: cachedDonationInfo.qr_image_url, caption: 'QR Code ร่วมทำบุญโรงเรียน', tag: 'donation', href: 'donation/form/index.html' });
      }
    }

    if (newsRes.status === 'fulfilled' && Array.isArray(newsRes.value.data)) {
      newsRes.value.data.forEach(n => {
        if (isImgUrl(n.image_url)) {
          const item = { url: n.image_url, caption: n.title || 'ข่าวสารโรงเรียน', tag: 'news', href: 'news/index.html' };
          cachedNewsMedia.push(item);
          cachedMediaPool.push(item);
        }
      });
    }

    if (achRes.status === 'fulfilled' && Array.isArray(achRes.value.data)) {
      achRes.value.data.forEach(a => {
        if (isImgUrl(a.image_url)) {
          const item = { url: a.image_url, caption: `${a.title || 'ผลงานนักเรียน'}${a.year ? ` (ปี ${a.year})` : ''}`, tag: 'achievement', href: 'achievements/index.html' };
          cachedAwardMedia.push(item);
          cachedMediaPool.push(item);
        }
      });
    }

    if (healthRes.status === 'fulfilled' && healthRes.value?.ok) {
      geminiLive = true;
      updateGeminiStatusBadge();
    }
    if (dailyRes && dailyRes.status === 'fulfilled' && dailyRes.value?.ok && dailyRes.value.article) {
      liveDailyRecord = dailyRes.value.article;
      geminiLive = true;
      updateGeminiStatusBadge();
    }
  }

  function updateGeminiStatusBadge() {
    const sub = document.getElementById('sr-drawer-status');
    const en = getLang() === 'en';
    if (!sub) return;
    sub.innerHTML = geminiLive
      ? `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> ${en ? 'Gemini AI Live • Ask & view images' : 'Gemini AI ออนไลน์ • ถามอิสระ & ดึงภาพได้'}`
      : `<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span> ${en ? 'School AI Ready • All 22 Pages' : 'พร้อมดูแลทุกหน้า • ดึงภาพโรงเรียนได้'}`;
  }

  /* ========================================================================
     HOMEPAGE AUTONOMOUS HUB (DAILY NEWS WITH COVER + UNIVERSITY WITH PHOTOS)
     ======================================================================== */
  function renderHomepageHub() {
    const mount = document.getElementById('samanera-r-home-hub');
    if (!mount) return;
    const en = getLang() === 'en';
    const art = buildDailyNewsArticle(dailyVariationOffset);
    activeDailyArticle = art;

    const liveUnis = Array.isArray(cachedUniRows) && cachedUniRows.length ? cachedUniRows : [];
    const displayUnis = (liveUnis.length ? liveUnis : FALLBACK_UNIVERSITIES).slice(0, 3);
    const isLiveUni = liveUnis.length > 0;

    const uniCardsHtml = displayUnis.map((u, idx) => {
      const dLeft = daysUntil(u.end_date);
      const isOpen = u.status !== 'upcoming' && u.status !== 'closed';
      const badgeCls = u.status === 'closed'
        ? 'bg-stone-100 text-stone-500 border-stone-200'
        : isOpen
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-sky-50 text-sky-700 border-sky-200';
      const badgeTxt = u.status === 'closed'
        ? (en ? 'Closed' : 'ปิดรับแล้ว')
        : isOpen ? (en ? 'Open Now' : 'เปิดรับสมัคร') : (en ? 'Upcoming' : 'เร็ว ๆ นี้');
      const timeTxt = dLeft !== null && dLeft >= 0 && isOpen
        ? (dLeft === 0 ? (en ? 'Closes today' : 'ปิดรับวันนี้') : (en ? `${dLeft}d left` : `เหลือ ${dLeft} วัน`))
        : (u.end_date ? `${en ? 'Until' : 'ถึง'} ${fmtDateShort(u.end_date, en)}` : (u.admission_round || (en ? 'Check hub' : 'ดูรายละเอียด')));

      const coverSrc = isImgUrl(u.cover_image_url)
        ? u.cover_image_url
        : (isImgUrl(u.logo_url) ? u.logo_url : FALLBACK_UNIVERSITIES[idx % FALLBACK_UNIVERSITIES.length].cover_image_url);
      const isLogoOnly = !isImgUrl(u.cover_image_url) && isImgUrl(u.logo_url);

      return `
        <a href="${linkTo('university-admission/index.html')}" class="group flex items-center gap-3.5 p-3 rounded-2xl bg-[#faf9f6] hover:bg-stone-900 border border-stone-200/80 hover:border-stone-900 transition-all">
          <div class="relative w-20 h-16 sm:w-24 sm:h-[72px] rounded-xl bg-white border border-stone-200/80 overflow-hidden shrink-0 flex items-center justify-center ${isLogoOnly ? 'p-2' : ''}">
            <img src="${esc(coverSrc)}" alt="${esc(u.university_name)}" loading="lazy" style="width:100%!important;height:100%!important;object-fit:${isLogoOnly ? 'contain' : 'cover'}!important;" class="group-hover:scale-105 transition-transform duration-500" onerror="this.src='${DEFAULT_COVER_PHOTOS[0]}'">
            ${isImgUrl(u.cover_image_url) && isImgUrl(u.logo_url) ? `<span class="absolute bottom-1 left-1 w-6 h-6 rounded-md bg-white/95 p-0.5 shadow border border-stone-200/70"><img src="${esc(u.logo_url)}" alt="" style="width:100%!important;height:100%!important;object-fit:contain!important;"></span>` : ''}
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-1.5 mb-1">
              <span class="inline-flex px-2 py-0.5 rounded-full border text-[10px] font-semibold ${badgeCls}">${badgeTxt}</span>
              <span class="font-num text-[10px] text-stone-400 group-hover:text-stone-300 truncate">${esc(timeTxt)}</span>
            </div>
            <p class="font-display font-semibold text-xs sm:text-sm text-stone-900 group-hover:text-white leading-snug line-clamp-1 transition-colors">${esc(u.university_name)}</p>
            <p class="text-[11px] text-stone-500 group-hover:text-stone-300 mt-0.5 line-clamp-1 transition-colors">${esc(u.program_name || u.faculty || u.admission_round || '')}</p>
          </div>
          <span class="w-7 h-7 rounded-full bg-white group-hover:bg-amber-400 text-stone-500 group-hover:text-stone-950 border border-stone-200/80 group-hover:border-amber-400 flex items-center justify-center shrink-0 transition-colors">
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>
          </span>
        </a>
      `;
    }).join('');

    mount.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
        <div class="flex items-center gap-3.5">
          <div class="w-12 h-12 rounded-full overflow-hidden shadow-md shrink-0 border-2 border-emerald-700/25 bg-white">${avatarImgHtml()}</div>
          <div>
            <p class="font-num text-[10px] font-semibold tracking-[0.2em] uppercase text-amber-700">SAMANERA R • ${art.isGemini ? 'GEMINI AI LIVE' : 'AI DAILY CURATION'}</p>
            <h2 class="font-display text-2xl sm:text-3xl font-semibold text-stone-900 leading-tight mt-0.5">${en ? 'Samanera R Daily Brief & University Hub' : 'สามเณรอาร์ • ข่าวรายวัน & ศึกษาต่อ'}</h2>
          </div>
        </div>
        <button type="button" onclick="window.SamaneraR.openChat()" class="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-full bg-stone-900 hover:bg-amber-600 text-white text-xs font-semibold transition-colors shadow-sm">
          <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span>${en ? 'Ask Samanera R Anything' : 'คุยอิสระกับน้องเณรอาร์'}</span>
        </button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <!-- LEFT 6 COLS: DAILY AI ARTICLE WITH COVER IMAGE -->
        <article class="lg:col-span-6 bento-dark relative overflow-hidden flex flex-col justify-between">
          <div class="relative w-full aspect-[16/9] bg-stone-900 overflow-hidden cursor-pointer group" onclick="window.SamaneraR.openDailyNewsModal()">
            <img src="${esc(art.imageUrl)}" alt="${esc(art.title)}" loading="lazy" style="width:100%!important;height:100%!important;object-fit:cover!important;" class="group-hover:scale-105 transition-transform duration-700" onerror="this.src='${DEFAULT_COVER_PHOTOS[0]}'">
            <div class="absolute inset-0 bg-gradient-to-t from-[#141413] via-[#141413]/30 to-transparent"></div>
            <div class="absolute top-3.5 left-4 right-4 flex items-center justify-between gap-2">
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/65 backdrop-blur-md border border-amber-300/35 text-amber-300 text-[10px] font-semibold">
                ✦ ${esc(art.cat)} • ${esc(art.angle)}
              </span>
              <span class="font-num text-[10px] text-white/90 bg-black/55 backdrop-blur-md px-2.5 py-1 rounded-full">${esc(art.dateStr)}</span>
            </div>
          </div>

          <div class="p-6 sm:p-7 pt-3 flex-1 flex flex-col justify-between">
            <div>
              <h3 class="font-display text-lg sm:text-xl font-semibold text-white leading-snug">${esc(art.title)}</h3>
              <p class="text-xs sm:text-sm text-stone-300 leading-relaxed mt-2.5 line-clamp-3">${esc(art.summary)}</p>
              <div class="mt-4 rounded-2xl bg-white/[0.06] border border-white/10 px-3.5 py-2.5 text-[11px] text-amber-200/95 leading-relaxed">
                <strong class="text-amber-300 font-semibold">${en ? 'Wan Phra:' : 'วันพระ:'}</strong> ${esc(art.wanPhraLine)}
              </div>
            </div>

            <div class="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="window.SamaneraR.openDailyNewsModal()" class="px-4 py-2 rounded-full bg-white hover:bg-amber-400 text-stone-950 font-display font-semibold text-xs transition-colors">
                  ${en ? 'Read Full Article' : 'อ่านข่าวฉบับเต็ม'}
                </button>
                <button type="button" id="sr-refresh-news-btn" onclick="window.SamaneraR.nextDailyNews()" ${isGeneratingNews ? 'disabled' : ''} class="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-stone-200 text-xs font-medium transition-colors disabled:opacity-50">
                  ${isGeneratingNews ? (en ? 'Writing...' : 'กำลังเขียนข่าว...') : (en ? '↻ Fresh Article' : '↻ สร้างข่าวใหม่')}
                </button>
              </div>
              <span class="font-num text-[10px] text-stone-400">${esc(art.edition)}</span>
            </div>
          </div>
        </article>

        <!-- RIGHT 6 COLS: UNIVERSITY ADMISSIONS WITH COVER & LOGO IMAGES -->
        <article class="lg:col-span-6 bento p-6 sm:p-7 flex flex-col justify-between">
          <div>
            <div class="flex items-start justify-between gap-3 mb-4">
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-num text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-700">UNIVERSITY ADMISSIONS</span>
                  <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[10px] font-semibold">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> ${isLiveUni ? (en ? 'Live Sync' : 'ดึงสดพร้อมภาพ') : (en ? 'AI Guide' : 'แนะนำโดยเณรอาร์')}
                  </span>
                </div>
                <h3 class="font-display text-lg sm:text-xl font-semibold text-stone-900 mt-1">${en ? 'Latest University Openings' : 'ประกาศรับสมัครมหาวิทยาลัยล่าสุด'}</h3>
              </div>
              <a href="${linkTo('university-admission/index.html')}" class="shrink-0 text-xs font-semibold text-stone-600 hover:text-amber-700 inline-flex items-center gap-1 transition-colors">
                ${en ? 'All' : 'ดูทั้งหมด'} →
              </a>
            </div>
            <div class="space-y-3">${uniCardsHtml}</div>
          </div>

          <div class="mt-5 pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
            <p class="text-[11px] text-stone-400">${en ? 'Live visual feed curated by Samanera R' : 'ดึงข่าวและภาพอัตโนมัติโดยสามเณรอาร์ เชื่อมตรงศูนย์ศึกษาต่อ'}</p>
            <a href="${linkTo('university-admission/index.html')}" class="px-4 py-2 rounded-full bg-stone-900 hover:bg-amber-600 text-white text-xs font-semibold transition-colors">
              ${en ? 'Open University Hub →' : 'เข้าสู่ระบบประชาสัมพันธ์มหาลัย →'}
            </a>
          </div>
        </article>
      </div>
    `;
  }

  /* ========================================================================
     STUDENT PORTAL EMBEDDED AI COMPANION
     ======================================================================== */
  function renderStudentPortalCard() {
    const targets = [
      document.getElementById('samanera-r-portal-public'),
      document.getElementById('samanera-r-portal-dash')
    ].filter(Boolean);
    if (!targets.length) return;
    const en = getLang() === 'en';
    const art = buildDailyNewsArticle(dailyVariationOffset);

    targets.forEach(el => {
      const isDash = el.id === 'samanera-r-portal-dash';
      el.innerHTML = `
        <div class="bento-dark p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative overflow-hidden">
          <div class="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-amber-500/15 blur-3xl pointer-events-none"></div>
          <div class="relative z-10 flex items-start gap-4 min-w-0">
            <div class="w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden border-2 border-amber-300/60 bg-white shrink-0 shadow-lg">${avatarImgHtml()}</div>
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-num text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300">AI STUDENT COMPANION</span>
                <span class="inline-flex items-center gap-1 text-[10px] text-emerald-300 bg-emerald-500/15 border border-emerald-400/25 px-2 py-0.5 rounded-full">● ${geminiLive ? 'Gemini AI Live' : (en ? 'Online 24/7' : 'พร้อมดูแล 24 ชม.')}</span>
              </div>
              <h3 class="font-display text-lg sm:text-xl font-semibold text-white mt-1">${en ? 'Samanera R — Ask Anything & Pull Images' : 'สามเณรอาร์ — ผู้ช่วย AI ถามอิสระ & ดึงภาพได้'}</h3>
              <p class="text-xs sm:text-sm text-stone-300 mt-1 leading-relaxed">${isDash
                ? (en ? 'Ask about today’s classes, exams, homework, translations, or generate study illustrations!' : 'ถามได้ทุกเรื่อง ทั้งสรุปตารางเรียน ติวการบ้าน แปลบาลี–อังกฤษ ดึงภาพประกาศมหาลัย หรือขอให้วาดภาพประกอบได้เลยครับ')
                : (en ? `Today’s brief: ${art.title}` : `ข่าวรายวันวันนี้: ${art.title}`)}</p>
            </div>
          </div>

          <div class="relative z-10 flex flex-wrap gap-2 shrink-0">
            ${isDash ? `
              <button type="button" onclick="window.SamaneraR.askQuick('สรุปตารางเรียนและวันสอบของฉันวันนี้ พร้อมคำแนะนำ')" class="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold transition-colors">${en ? 'Today’s Summary' : 'สรุปตารางวันนี้'}</button>
              <button type="button" onclick="window.SamaneraR.askQuick('ช่วยติวและวางแผนอ่านหนังสือสอบให้หน่อย')" class="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold transition-colors">${en ? 'Study Tutor' : 'ติว & วางแผนสอบ'}</button>
            ` : `
              <button type="button" onclick="window.SamaneraR.askQuick('ขอดูภาพและข่าวรับสมัครมหาวิทยาลัยที่เปิดอยู่')" class="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold transition-colors">${en ? 'University News' : 'ข่าวมหาวิทยาลัย'}</button>
            `}
            <button type="button" onclick="window.SamaneraR.openChat()" class="px-4 py-2 rounded-full bg-white hover:bg-amber-400 text-stone-950 font-display font-semibold text-xs transition-colors">
              ${en ? 'Chat Freely →' : 'ถามอิสระกับเณรอาร์ →'}
            </button>
          </div>
        </div>
      `;
    });
  }

  /* ========================================================================
     CONTEXTUAL IMAGES + ACTIONS + FALLBACK BRAIN
     ======================================================================== */
  function readStudentPortalLiveContext() {
    if (PAGE !== 'student-portal') return null;
    const portalView = document.getElementById('portalView');
    if (!portalView || portalView.classList.contains('hide')) return { loggedIn: false };
    return {
      loggedIn: true,
      name: document.getElementById('heroName')?.textContent?.trim() || '',
      cls: document.getElementById('heroClass')?.textContent?.trim() || '',
      count: document.getElementById('todayClassCount')?.textContent?.trim() || '0',
      day: document.getElementById('todayDayName')?.textContent?.trim() || '',
      schedText: (document.getElementById('todaySchedule')?.innerText || '').trim().slice(0, 420),
      examText: (document.getElementById('nextExamList')?.innerText || '').trim().slice(0, 420)
    };
  }

  function pickLocalImagesForQuery(rawQuery) {
    const q = String(rawQuery || '').toLowerCase();
    if (/มหาลัย|มหาวิทยาลัย|ศึกษาต่อ|tcas|คณะ|university|college/.test(q)) {
      return cachedUniMedia.length
        ? cachedUniMedia.slice(0, 3)
        : FALLBACK_UNIVERSITIES.slice(0, 2).map(u => ({ url: u.cover_image_url, caption: u.university_name, href: 'university-admission/index.html' }));
    }
    if (/ผลงาน|รางวัล|เกียรติคุณ|achievement|award/.test(q)) return cachedAwardMedia.slice(0, 3);
    if (/ข่าว|กิจกรรม|news|event/.test(q)) return cachedNewsMedia.slice(0, 3);
    if (/ทำบุญ|บริจาค|qr|donate/.test(q)) return cachedMediaPool.filter(m => m.tag === 'donation').slice(0, 2);
    if (/รูป|ภาพ|บรรยากาศ|โรงเรียน|photo|image|picture/.test(q)) {
      return cachedMediaPool.length
        ? cachedMediaPool.slice(0, 3)
        : [{ url: DEFAULT_COVER_PHOTOS[0], caption: 'โรงเรียนวัดหนองแวงวิทยา', href: 'about/index.html' }];
    }
    return [];
  }

  function detectHelpfulActions(rawQuery) {
    const q = String(rawQuery || '').toLowerCase();
    const en = getLang() === 'en';
    const actions = [];
    if (/มหาลัย|มหาวิทยาลัย|ศึกษาต่อ|tcas|โควตา|คณะ|university|college/.test(q)) {
      actions.push({ label: en ? 'Open University Hub →' : 'ไปศูนย์ศึกษาต่อมหาลัย →', href: linkTo('university-admission/index.html') });
    }
    if (/ตารางเรียน|วันสอบ|เกรด|portal|timetable|exam/.test(q)) {
      if (PAGE === 'student-portal' && typeof window.showTab === 'function') {
        actions.push({ label: en ? 'Timetable' : 'เปิดตารางเรียน', onClick: "window.showTab('timetable')" });
        actions.push({ label: en ? 'Exams' : 'เปิดวันสอบ', onClick: "window.showTab('exams')" });
      } else {
        actions.push({ label: 'Student Portal', href: linkTo('student-portal/index.html') });
      }
    }
    if (/สมัครเรียน|ม\.1|ม\.4|ค่าเทอม|ใบสมัคร|admission|tuition/.test(q)) {
      actions.push({ label: en ? 'Apply Online →' : 'สมัครเรียนออนไลน์ →', href: linkTo('admission/index.html') });
    }
    if (/ทำบุญ|บริจาค|อนุโมทนา|โอนเงิน|สลิป|donate|certificate/.test(q)) {
      actions.push({ label: en ? 'Donation Hub' : 'หน้าร่วมทำบุญ', href: linkTo('donation/index.html') });
      actions.push({ label: en ? 'Verify Cert' : 'ตรวจใบอนุโมทนา', href: linkTo('donation/verify/index.html') });
    }
    if (/ศิษย์เก่า|ทำเนียบรุ่น|หนังสือรุ่น|alumni|yearbook/.test(q)) {
      actions.push({ label: en ? '3D Yearbook →' : 'เปิดทำเนียบรุ่น 3D →', href: linkTo('alumni/index.html') });
    }
    if (/วันพระ|ปฏิทิน|ข่าว|news|wan phra/.test(q)) {
      actions.push({ label: en ? 'News & Calendar' : 'ข่าวสาร & ปฏิทินวันพระ', href: linkTo('news/index.html') });
    }
    return actions.slice(0, 2);
  }

  function generateFallbackReply(rawQuery) {
    const q = String(rawQuery || '').trim().toLowerCase();
    const en = getLang() === 'en';
    const portal = readStudentPortalLiveContext();
    const images = pickLocalImagesForQuery(q);

    if (/ตารางเรียน|วันนี้เรียน|สอบ|วันสอบ|เกรด|portal|schedule|timetable|exam|summary|สรุปตาราง/.test(q)) {
      if (portal && portal.loggedIn) {
        return {
          text: en
            ? `Hello ${portal.name} (${portal.cls})! Today (${portal.day}) you have ${portal.count} period(s).\n${portal.schedText || ''}\n${portal.examText ? `Upcoming exams: ${portal.examText}` : ''}`
            : `เจริญพรครับ ${portal.name} (${portal.cls}) วันนี้ (${portal.day}) มีคาบเรียน ${portal.count} คาบครับ\n\n${portal.schedText ? `• ตารางเรียนวันนี้: ${portal.schedText}` : ''}${portal.examText ? `\n• สอบใกล้ถึง: ${portal.examText}` : ''}`,
          actions: detectHelpfulActions(q),
          images
        };
      }
      return {
        text: en
          ? 'Sign in to Student Portal with your Student ID and 6-digit PIN to inspect your daily classes, exams, and grade uploads.'
          : 'สามารถเข้าสู่ระบบ Student Portal ด้วยรหัสนักเรียนและ PIN 6 หลักเพื่อดูตารางเรียนวันนี้ วันสอบ และอัปโหลดผลการเรียนได้เลยครับ',
        actions: [{ label: 'Student Portal', href: linkTo('student-portal/index.html') }],
        images
      };
    }

    if (/มหาลัย|มหาวิทยาลัย|ศึกษาต่อ|tcas|โควตา|คณะ|university|college/.test(q)) {
      const unis = (Array.isArray(cachedUniRows) && cachedUniRows.length ? cachedUniRows : FALLBACK_UNIVERSITIES).slice(0, 3);
      const list = unis.map((u, i) => `${i + 1}. **${u.university_name}** — ${u.program_name || u.faculty || u.admission_round || ''}`).join('\n');
      return {
        text: en
          ? `Latest University Admissions with visual previews curated by Samanera R:\n\n${list}`
          : `น้องเณรอาร์ดึงประกาศรับสมัครมหาวิทยาลัยพร้อมภาพประกอบมาให้แล้วครับ:\n\n${list}`,
        actions: [{ label: en ? 'Open University Hub →' : 'ไปหน้าประชาสัมพันธ์ศึกษาต่อ →', href: linkTo('university-admission/index.html') }],
        images
      };
    }

    if (/รูป|ภาพ|บรรยากาศ|ผลงาน|ข่าว|photo|image|picture|award|news/.test(q) && images.length) {
      return {
        text: en
          ? 'Here are the matching photos pulled from the school archive! Tap any image to view it full-screen.'
          : 'น้องเณรอาร์ดึงภาพจากคลังข้อมูลโรงเรียนมาให้ชมแล้วครับ แตะที่ภาพเพื่อขยายดูเต็มจอได้เลยครับ',
        actions: detectHelpfulActions(q),
        images
      };
    }

    if (/วันพระ|ธรรมะ|พุทธสุภาษิต|wan phra|dhamma|quote/.test(q)) {
      const wp = getUpcomingWanPhra();
      return {
        text: en
          ? `${wp.isToday ? `Today is ${wp.phaseEn}!` : `Next Wan Phra is in ${wp.daysAway} days (${wp.phaseEn} — ${wp.dateEn}).`}\n\n“นตฺถิ ปญฺญาสมา อาภา — There is no light equal to wisdom.”`
          : `${wp.isToday ? `วันนี้ตรงกับวันพระ (${wp.phaseTh}) ครับ` : `อีก ${wp.daysAway} วัน จะถึงวันพระถัดไป (${wp.phaseTh} — ${wp.dateTh})`}\n\n“นตฺถิ ปญฺญาสมา อาภา — แสงสว่างเสมอด้วยปัญญา ไม่มี”`,
        actions: [{ label: en ? '60-Day Calendar' : 'ปฏิทินวันพระ 60 วัน', href: linkTo('news/index.html') }],
        images: []
      };
    }

    if (/สมัครเรียน|ม\.1|ม\.4|ค่าเทอม|เรียนฟรี|admission|tuition/.test(q)) {
      return {
        text: en
          ? 'Wat Nongwang Wittaya School offers 100% tuition-free M.1–M.6 education with meals, accommodation, and instant A4 printable application forms!'
          : 'โรงเรียนวัดหนองแวงวิทยาเปิดรับสมัครระดับ ม.1 และ ม.4 **เรียนฟรี 100%** (พร้อมภัตตาหาร ที่พัก และหลักสูตรสามัญคู่ธรรม–บาลี) สมัครออนไลน์และสั่งพิมพ์ใบสมัคร A4 ได้ทันทีครับ',
        actions: [{ label: en ? 'Apply Online →' : 'สมัครเรียนออนไลน์ →', href: linkTo('admission/index.html') }],
        images
      };
    }

    if (/ทำบุญ|บริจาค|อนุโมทนา|โอนเงิน|donate|certificate/.test(q)) {
      const bank = cachedDonationInfo?.bank_account_no ? `\nบัญชีรับบริจาค: ${cachedDonationInfo.bank_name || ''} ${cachedDonationInfo.bank_account_no}` : '';
      return {
        text: en
          ? `Support novice education via our transparent e-Donation hub with instant QR transfer and verifiable digital certificates.${bank}`
          : `ขออนุโมทนาบุญครับ สามารถสแกน QR ร่วมทำบุญ ตรวจสอบรายนาม และรับใบอนุโมทนาบัตรออนไลน์ได้ทันทีครับ${bank}`,
        actions: [
          { label: en ? 'Donation Hub' : 'หน้าร่วมทำบุญ', href: linkTo('donation/index.html') },
          { label: en ? 'Verify Cert' : 'ตรวจใบอนุโมทนา', href: linkTo('donation/verify/index.html') }
        ],
        images
      };
    }

    return {
      text: en
        ? 'Greetings! I am **Samanera R**. Deploy the Supabase Edge Function (`samanera-r-chat`) with your `GEMINI_API_KEY` secret to unlock unlimited free-form answers & AI image generation across all 22 pages!'
        : 'เจริญพรครับ กระผม **น้องเณรอาร์** พร้อมดูแลทุกหน้าเว็บไซต์ครับ\n\nเมื่อติดตั้ง **GEMINI_API_KEY** ใน Supabase Edge Function (`samanera-r-chat`) เรียบร้อยแล้ว กระผมจะตอบคำถามได้อย่างอิสระทุกเรื่องและวาดภาพประกอบให้ได้ทันทีครับ',
      actions: [
        { label: en ? 'University Hub' : 'ศึกษาต่อมหาวิทยาลัย', href: linkTo('university-admission/index.html') },
        { label: 'Student Portal', href: linkTo('student-portal/index.html') }
      ],
      images
    };
  }

  /* ========================================================================
     PURE CIRCULAR BOT BUTTON + CHAT DRAWER + LIGHTBOX + DAILY NEWS MODAL
     ======================================================================== */
  function injectStyles() {
    if (document.getElementById('samanera-r-styles')) return;
    const style = document.createElement('style');
    style.id = 'samanera-r-styles';
    style.textContent = `
      .sr-fab {
        position: fixed;
        right: 1rem;
        bottom: 5rem;
        z-index: 92;
        width: 62px;
        height: 62px;
        padding: 0;
        border-radius: 9999px;
        background: #ffffff;
        border: 2.5px solid #141413;
        box-shadow: 0 16px 36px -10px rgba(17, 17, 16, 0.42), 0 0 0 3px rgba(255, 255, 255, 0.85);
        cursor: pointer;
        overflow: visible;
        transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.25s ease;
      }
      @media (min-width: 1024px) { .sr-fab { right: 1.5rem; bottom: 1.5rem; width: 66px; height: 66px; } }
      .sr-fab:hover { transform: translateY(-3px) scale(1.05); box-shadow: 0 22px 44px -10px rgba(17, 17, 16, 0.5), 0 0 0 4px rgba(255, 255, 255, 0.95); }
      .sr-fab-inner { width: 100%; height: 100%; border-radius: 9999px; overflow: hidden; display: block; }
      .sr-fab-dot {
        position: absolute;
        top: 1px;
        right: 1px;
        width: 13px;
        height: 13px;
        border-radius: 9999px;
        background: #10b981;
        border: 2px solid #ffffff;
        box-shadow: 0 2px 6px rgba(16, 185, 129, 0.55);
      }
      .sr-drawer {
        position: fixed;
        right: 1rem;
        bottom: 5.5rem;
        z-index: 130;
        width: min(405px, calc(100vw - 1.5rem));
        height: min(610px, calc(100svh - 7rem));
        background: #ffffff;
        border: 1px solid rgba(17, 17, 16, 0.12);
        border-radius: 1.75rem;
        box-shadow: 0 32px 72px -18px rgba(17, 17, 16, 0.34);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        opacity: 0;
        pointer-events: none;
        transform: translateY(14px) scale(0.97);
        transition: opacity 0.25s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
      }
      @media (min-width: 1024px) { .sr-drawer { right: 1.5rem; bottom: 6rem; } }
      .sr-drawer.is-open { opacity: 1; pointer-events: auto; transform: translateY(0) scale(1); }
      .sr-msg-ai { background: #f6f5f1; color: #111110; border: 1px solid rgba(17, 17, 16, 0.07); border-radius: 1.2rem 1.2rem 1.2rem 0.35rem; }
      .sr-msg-user { background: #141413; color: #ffffff; border-radius: 1.2rem 1.2rem 0.35rem 1.2rem; }
      .sr-modal { position: fixed; inset: 0; z-index: 145; display: none; align-items: center; justify-content: center; padding: 1rem; }
      .sr-modal.is-open { display: flex; }
      @keyframes srDot { 0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; } 40% { transform: scale(1); opacity: 1; } }
      .sr-dot { width: 6px; height: 6px; border-radius: 9999px; background: #b45309; display: inline-block; animation: srDot 1.2s infinite ease-in-out; }
      .sr-dot:nth-child(2) { animation-delay: 0.16s; }
      .sr-dot:nth-child(3) { animation-delay: 0.32s; }
      @media print { .sr-fab, .sr-drawer, .sr-modal { display: none !important; } }
    `;
    document.head.appendChild(style);
  }

  function getPageQuickChips() {
    const en = getLang() === 'en';
    const byPage = {
      'home': en
        ? ['Show University News & Photos', 'Campus Photos', 'Help me study English', 'Next Wan Phra']
        : ['ข่าวมหาลัยพร้อมภาพ', 'ขอดูรูปโรงเรียน', 'ช่วยแปลบาลี–อังกฤษ', 'วันพระถัดไป'],
      'student-portal': en
        ? ['Summarize my schedule', 'Create study plan', 'University Photos', 'Draw study poster']
        : ['สรุปตารางเรียนวันนี้', 'วางแผนอ่านหนังสือ', 'ข่าวมหาลัยพร้อมภาพ', 'วาดภาพการ์ตูนกำลังใจอ่านหนังสือ'],
      'university-admission': en
        ? ['Open Universities', 'Write Portfolio intro', 'Scholarship tips', 'Student Portal']
        : ['ข่าวมหาลัยพร้อมภาพ', 'ช่วยเขียนแนะนำตัวพอร์ต', 'เทคนิคสอบสัมภาษณ์', 'Student Portal'],
      'donation': en
        ? ['Show Donation QR', 'Verify Certificate', 'Dhamma on giving', 'Next Wan Phra']
        : ['ขอดูภาพ QR ทำบุญ', 'ตรวจสอบใบอนุโมทนาบัตร', 'ข้อคิดธรรมะเรื่องทาน', 'วันพระถัดไป']
    };
    return byPage[PAGE] || (en
      ? ['University News & Photos', 'Help with homework', 'Free Admissions', 'Next Wan Phra']
      : ['ข่าวมหาลัยพร้อมภาพ', 'ช่วยติวการบ้าน', 'สมัครเรียนฟรี', 'วันพระถัดไป']);
  }

  let chatMessagesEl = null;

  function appendChatMessage(role, text, actions = [], images = []) {
    if (!chatMessagesEl) return null;
    const wrap = document.createElement('div');
    wrap.className = role === 'user' ? 'flex justify-end' : 'flex items-start gap-2';
    const safeHtml = role === 'user' ? esc(text).replace(/\n/g, '<br>') : formatReplyHtml(text);

    if (role === 'user') {
      wrap.innerHTML = `<div class="sr-msg-user px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed max-w-[85%] break-words">${safeHtml}</div>`;
    } else {
      const validImgs = (Array.isArray(images) ? images : []).filter(im => im && isImgUrl(im.url));
      const galleryHtml = validImgs.length
        ? `<div class="mt-2.5 grid ${validImgs.length === 1 ? 'grid-cols-1' : 'grid-cols-2'} gap-2">${validImgs.map(im => {
            const safeUrl = esc(im.url);
            const safeCap = esc(im.caption || '');
            return `
              <figure class="rounded-xl overflow-hidden bg-white border border-stone-200/80 cursor-zoom-in group" data-sr-zoom="${safeUrl}" data-sr-cap="${safeCap}">
                <div class="${validImgs.length === 1 ? 'aspect-[16/10]' : 'aspect-[4/3]'} bg-stone-100 overflow-hidden">
                  <img src="${safeUrl}" alt="${safeCap}" loading="lazy" style="width:100%!important;height:100%!important;object-fit:cover!important;" class="group-hover:scale-105 transition-transform duration-300">
                </div>
                ${safeCap ? `<figcaption class="px-2 py-1.5 text-[10px] text-stone-600 line-clamp-1">${safeCap}</figcaption>` : ''}
              </figure>
            `;
          }).join('')}</div>`
        : '';

      const actionsHtml = actions.length
        ? `<div class="mt-2.5 flex flex-wrap gap-1.5">${actions.map(a => a.href
          ? `<a href="${esc(a.href)}" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-stone-900 hover:bg-amber-600 text-white text-[11px] font-semibold transition-colors">${esc(a.label)}</a>`
          : `<button type="button" onclick="${a.onClick}" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white hover:bg-stone-900 hover:text-white border border-stone-300 text-stone-800 text-[11px] font-semibold transition-colors">${esc(a.label)}</button>`
        ).join('')}</div>`
        : '';

      wrap.innerHTML = `
        <div class="w-8 h-8 rounded-full overflow-hidden shrink-0 border border-stone-200 bg-white mt-0.5">${avatarImgHtml()}</div>
        <div class="sr-msg-ai px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed max-w-[85%] break-words">
          <div>${safeHtml}</div>
          ${galleryHtml}
          ${actionsHtml}
        </div>
      `;

      wrap.querySelectorAll('[data-sr-zoom]').forEach(fig => {
        fig.addEventListener('click', () => {
          window.SamaneraR.openImageLightbox(fig.getAttribute('data-sr-zoom'), fig.getAttribute('data-sr-cap'));
        });
      });
    }
    chatMessagesEl.appendChild(wrap);
    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    return wrap;
  }

  function appendTypingBubble() {
    if (!chatMessagesEl) return null;
    const en = getLang() === 'en';
    const wrap = document.createElement('div');
    wrap.className = 'flex items-start gap-2';
    wrap.innerHTML = `
      <div class="w-8 h-8 rounded-full overflow-hidden shrink-0 border border-stone-200 bg-white mt-0.5">${avatarImgHtml()}</div>
      <div class="sr-msg-ai px-3.5 py-2.5 text-xs text-stone-500 flex items-center gap-2">
        <span class="inline-flex gap-1"><i class="sr-dot"></i><i class="sr-dot"></i><i class="sr-dot"></i></span>
        <span>${en ? 'Samanera R is thinking...' : 'น้องเณรอาร์กำลังคิด...'}</span>
      </div>
    `;
    chatMessagesEl.appendChild(wrap);
    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    return wrap;
  }

  function appendGreeting() {
    const en = getLang() === 'en';
    appendChatMessage(
      'ai',
      en
        ? 'Greetings! I am **Samanera R**, your school AI assistant. Ask me anything freely—homework, translations, university news with photos, campus photos, or ask me to draw an illustration!'
        : 'เจริญพรครับ กระผม **น้องเณรอาร์ AI** พร้อมคุยและช่วยเหลือนักเรียนและผู้เยี่ยมชมทุกหน้าครับ\n\nถามกระผมได้อิสระทุกเรื่องเลยครับ ทั้งติวการบ้าน แปลภาษา ขอดูภาพโรงเรียน/ผลงาน/ประกาศมหาวิทยาลัย หรือสั่งให้ **“วาดภาพประกอบ...”** ก็ได้ครับ',
      [
        { label: en ? 'University Hub' : 'ศึกษาต่อมหาวิทยาลัย', href: linkTo('university-admission/index.html') },
        { label: 'Student Portal', href: linkTo('student-portal/index.html') }
      ]
    );
  }

  function mountGlobalWidget() {
    if (document.getElementById('sr-fab-btn')) return;
    injectStyles();
    const en = getLang() === 'en';

    // Pure Circular Bot Button (NO text pill!)
    const fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'sr-fab-btn';
    fab.className = 'sr-fab';
    fab.title = en ? 'Chat with Samanera R AI' : 'คุยกับน้องเณรอาร์ AI';
    fab.setAttribute('aria-label', en ? 'Open Samanera R AI Chat' : 'เปิดแชตน้องเณรอาร์ AI');
    fab.innerHTML = `
      <span class="sr-fab-inner">${avatarImgHtml()}</span>
      <span class="sr-fab-dot" aria-hidden="true"></span>
    `;
    fab.onclick = () => window.SamaneraR.toggleChat();
    document.body.appendChild(fab);

    // Chat Drawer
    const drawer = document.createElement('aside');
    drawer.id = 'sr-chat-drawer';
    drawer.className = 'sr-drawer';
    drawer.setAttribute('aria-label', 'Samanera R AI Chat');
    drawer.innerHTML = `
      <div class="bg-[#141413] text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-10 h-10 rounded-full overflow-hidden border-2 border-amber-300/60 bg-white shrink-0">${avatarImgHtml()}</div>
          <div class="min-w-0">
            <p class="font-display font-semibold text-sm text-white leading-tight truncate">${en ? 'Samanera R • School AI' : 'น้องเณรอาร์ • AI ประจำโรงเรียน'}</p>
            <p id="sr-drawer-status" class="text-[10px] text-emerald-300 flex items-center gap-1 mt-0.5"><span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span> ${en ? 'Ready on all pages' : 'พร้อมดูแลครบทุกหน้า'}</p>
          </div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" id="sr-reset-btn" class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-stone-200 flex items-center justify-center text-xs transition-colors" title="${en ? 'New conversation' : 'เริ่มบทสนทนาใหม่'}">↻</button>
          <button type="button" id="sr-close-btn" class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xs transition-colors" aria-label="Close">✕</button>
        </div>
      </div>

      <div id="sr-quick-chips" class="px-3.5 py-2.5 bg-[#faf9f6] border-b border-stone-200/80 flex gap-1.5 overflow-x-auto no-scrollbar shrink-0"></div>

      <div id="sr-messages" class="flex-1 overflow-y-auto p-4 space-y-3 bg-white"></div>

      <form id="sr-chat-form" class="p-3 border-t border-stone-200/80 bg-[#faf9f6] flex items-center gap-2 shrink-0">
        <input id="sr-chat-input" type="text" autocomplete="off" class="flex-1 bg-white border border-stone-300/80 focus:border-stone-900 rounded-full px-4 py-2 text-[16px] sm:text-xs text-stone-900 outline-none" placeholder="${en ? 'Ask anything or request an image...' : 'ถามได้ทุกเรื่อง หรือขอดูภาพ / สั่งวาดภาพ...'}">
        <button id="sr-send-btn" type="submit" class="w-9 h-9 rounded-full bg-stone-900 hover:bg-amber-600 text-white flex items-center justify-center shrink-0 transition-colors disabled:opacity-40" aria-label="Send">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
        </button>
      </form>
    `;
    document.body.appendChild(drawer);

    // Daily News Full Reader Modal
    const modal = document.createElement('div');
    modal.id = 'sr-daily-modal';
    modal.className = 'sr-modal';
    modal.innerHTML = `
      <div class="absolute inset-0 bg-black/70 backdrop-blur-sm" onclick="window.SamaneraR.closeDailyNewsModal()"></div>
      <div class="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-[2rem] border border-stone-200 shadow-2xl overflow-hidden">
        <button type="button" onclick="window.SamaneraR.closeDailyNewsModal()" class="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-black/60 hover:bg-black text-white flex items-center justify-center">✕</button>
        <div id="sr-daily-modal-body"></div>
      </div>
    `;
    document.body.appendChild(modal);

    // Image Zoom Lightbox Modal
    const lb = document.createElement('div');
    lb.id = 'sr-img-lightbox';
    lb.className = 'sr-modal';
    lb.innerHTML = `
      <div class="absolute inset-0 bg-black/85 backdrop-blur-sm" onclick="window.SamaneraR.closeImageLightbox()"></div>
      <div class="relative z-10 max-w-3xl w-full flex flex-col items-center">
        <button type="button" onclick="window.SamaneraR.closeImageLightbox()" class="self-end mb-2 w-9 h-9 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center">✕</button>
        <img id="sr-lb-img" class="max-h-[78vh] max-w-full rounded-2xl shadow-2xl object-contain bg-stone-900" alt="">
        <p id="sr-lb-cap" class="mt-3 text-xs sm:text-sm text-white/90 text-center max-w-xl"></p>
      </div>
    `;
    document.body.appendChild(lb);

    chatMessagesEl = document.getElementById('sr-messages');
    document.getElementById('sr-close-btn').onclick = () => window.SamaneraR.closeChat();
    document.getElementById('sr-reset-btn').onclick = () => window.SamaneraR.resetChat();

    renderQuickChips();
    appendGreeting();

    document.getElementById('sr-chat-form').addEventListener('submit', e => {
      e.preventDefault();
      const inp = document.getElementById('sr-chat-input');
      const val = (inp.value || '').trim();
      if (!val || isSendingChat) return;
      inp.value = '';
      window.SamaneraR.sendUserMessage(val);
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        window.SamaneraR.closeImageLightbox();
        window.SamaneraR.closeDailyNewsModal();
        window.SamaneraR.closeChat();
      }
    });
  }

  function renderQuickChips() {
    const box = document.getElementById('sr-quick-chips');
    if (!box) return;
    box.innerHTML = getPageQuickChips().map(label => `
      <button type="button" class="sr-chip shrink-0 px-3 py-1.5 rounded-full bg-white hover:bg-stone-900 hover:text-white border border-stone-200/90 text-stone-700 text-[11px] font-semibold transition-colors">${esc(label)}</button>
    `).join('');
    box.querySelectorAll('.sr-chip').forEach(btn => {
      btn.onclick = () => window.SamaneraR.askQuick(btn.textContent.trim());
    });
  }

  /* ========================================================================
     PUBLIC API (window.SamaneraR)
     ======================================================================== */
  window.SamaneraR = {
    openChat() {
      document.getElementById('sr-chat-drawer')?.classList.add('is-open');
      setTimeout(() => document.getElementById('sr-chat-input')?.focus(), 180);
    },
    closeChat() {
      document.getElementById('sr-chat-drawer')?.classList.remove('is-open');
    },
    toggleChat() {
      const d = document.getElementById('sr-chat-drawer');
      if (!d) return;
      d.classList.toggle('is-open');
      if (d.classList.contains('is-open')) setTimeout(() => document.getElementById('sr-chat-input')?.focus(), 180);
    },
    resetChat() {
      previousInteractionId = null;
      if (chatMessagesEl) chatMessagesEl.innerHTML = '';
      appendGreeting();
    },
    openImageLightbox(url, caption = '') {
      const img = document.getElementById('sr-lb-img');
      const cap = document.getElementById('sr-lb-cap');
      if (img) img.src = url || '';
      if (cap) cap.textContent = caption || '';
      document.getElementById('sr-img-lightbox')?.classList.add('is-open');
    },
    closeImageLightbox() {
      document.getElementById('sr-img-lightbox')?.classList.remove('is-open');
    },
    async sendUserMessage(text) {
      if (isSendingChat) return;
      isSendingChat = true;
      const sendBtn = document.getElementById('sr-send-btn');
      if (sendBtn) sendBtn.disabled = true;

      appendChatMessage('user', text);
      const typing = appendTypingBubble();

      const liveRes = await callSamaneraEdge({
        action: 'chat',
        message: text,
        lang: getLang(),
        page: PAGE,
        previousInteractionId,
        studentContext: readStudentPortalLiveContext()
      }, 30000);

      typing?.remove();
      isSendingChat = false;
      if (sendBtn) sendBtn.disabled = false;

      if (liveRes?.ok && liveRes.reply) {
        geminiLive = true;
        if (liveRes.interactionId) previousInteractionId = liveRes.interactionId;
        updateGeminiStatusBadge();
        const imgs = Array.isArray(liveRes.images) && liveRes.images.length
          ? liveRes.images
          : pickLocalImagesForQuery(text);
        appendChatMessage('ai', liveRes.reply, detectHelpfulActions(text), imgs);
        return;
      }

      const fallback = generateFallbackReply(text);
      appendChatMessage('ai', fallback.text, fallback.actions || [], fallback.images || []);
    },
    askQuick(text) {
      this.openChat();
      this.sendUserMessage(text);
    },
    async nextDailyNews() {
      if (isGeneratingNews) return;
      isGeneratingNews = true;
      renderHomepageHub();

      const wp = getUpcomingWanPhra();
      const wpText = wp.isToday ? `วันนี้วันพระ (${wp.phaseTh})` : `อีก ${wp.daysAway} วันถึงวันพระ (${wp.phaseTh} ${wp.dateTh})`;
      const liveRes = await callSamaneraEdge({
        action: 'daily_news',
        wanPhraLine: wpText,
        forceRefresh: true
      }, 28000);

      isGeneratingNews = false;
      if (liveRes?.ok && liveRes.article) {
        liveDailyRecord = liveRes.article;
        geminiLive = true;
        updateGeminiStatusBadge();
      } else {
        liveDailyRecord = null;
        dailyVariationOffset += 1;
      }
      renderHomepageHub();
      renderStudentPortalCard();
    },
    openDailyNewsModal() {
      const art = activeDailyArticle || buildDailyNewsArticle(dailyVariationOffset);
      const en = getLang() === 'en';
      const body = document.getElementById('sr-daily-modal-body');
      if (!body) return;
      body.innerHTML = `
        <div class="aspect-[16/9] bg-stone-900 overflow-hidden relative">
          <img src="${esc(art.imageUrl)}" alt="${esc(art.title)}" style="width:100%!important;height:100%!important;object-fit:cover!important;" onerror="this.src='${DEFAULT_COVER_PHOTOS[0]}'">
        </div>
        <div class="p-6 sm:p-8">
          <div class="flex items-center gap-3 mb-4">
            <div class="w-11 h-11 rounded-full overflow-hidden border border-stone-200 bg-white shrink-0">${avatarImgHtml()}</div>
            <div>
              <p class="font-num text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-700">${esc(art.cat)} • ${esc(art.edition)}${art.isGemini ? ' • GEMINI AI' : ''}</p>
              <p class="text-xs text-stone-500">${esc(art.dateStr)}</p>
            </div>
          </div>
          <h2 class="font-display text-2xl sm:text-3xl font-semibold text-stone-900 leading-snug">${esc(art.title)}</h2>
          <div class="mt-5 space-y-3.5 text-sm sm:text-[15px] text-stone-600 leading-relaxed">
            ${art.paragraphs.map(p => `<p>${esc(p)}</p>`).join('')}
          </div>
          <blockquote class="mt-6 rounded-2xl bg-[#faf9f6] border-l-4 border-amber-600 px-4 py-3.5 text-xs sm:text-sm text-stone-800 font-medium">
            “${esc(art.quote)}”
          </blockquote>
          <div class="mt-6 pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2.5">
            ${art.ctaHref
              ? `<a href="${esc(art.ctaHref)}" class="px-5 py-2.5 rounded-full bg-stone-900 hover:bg-amber-600 text-white text-xs font-semibold transition-colors">${esc(art.ctaLabel)} →</a>`
              : `<button type="button" onclick="window.SamaneraR.closeDailyNewsModal(); window.SamaneraR.openChat();" class="px-5 py-2.5 rounded-full bg-stone-900 hover:bg-amber-600 text-white text-xs font-semibold transition-colors">${esc(art.ctaLabel)}</button>`}
            <button type="button" onclick="window.SamaneraR.nextDailyNews().then(() => window.SamaneraR.openDailyNewsModal())" class="px-4 py-2.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold transition-colors">
              ↻ ${en ? 'Write Another Story' : 'ให้น้องเณรอาร์เขียนเรื่องใหม่'}
            </button>
          </div>
        </div>
      `;
      document.getElementById('sr-daily-modal')?.classList.add('is-open');
    },
    closeDailyNewsModal() {
      document.getElementById('sr-daily-modal')?.classList.remove('is-open');
    },
    refreshUI() {
      renderHomepageHub();
      renderStudentPortalCard();
      renderQuickChips();
      updateGeminiStatusBadge();
    }
  };

  new MutationObserver(() => {
    window.SamaneraR.refreshUI();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  async function boot() {
    mountGlobalWidget();
    renderHomepageHub();
    renderStudentPortalCard();
    await loadLiveSchoolContext();
    renderHomepageHub();
    renderStudentPortalCard();
    updateGeminiStatusBadge();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
