/* ==========================================================================
   สามเณรอาร์ (Samanera R) — WNW School-Wide AI Assistant & Autonomous Content Engine
   Features:
   - Covers EVERY page of Wat Nongwang Wittaya School website (Minimal × Bento UI)
   - Autonomous Daily Unique News Generator on Homepage (non-repeating date-seeded + on-demand compose)
   - Live Supabase University Admissions Pull onto Homepage -> Direct link to university-admission/index.html
   - Dedicated Embedded Student Portal AI Tutor & Live Schedule/Exam Context Reader
   - Site-wide Context-Aware Chat Assistant (TH / EN Bilingual, Zero API Key required + optional Gemini key)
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
    if (/\/donation\/(form|donors|history|verify|manager)\//.test(p)) return '../..';
    if (/\/(about|admission|personnel|alumni|news|donation|achievements|student-portal|university-admission)\//.test(p)) return '..';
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
    return 'home';
  }

  const BASE = detectBasePath();
  const PAGE = detectPageKey();
  const linkTo = rel => `${BASE}/${rel}`.replace(/^\.\/\.\//, './');
  const esc = (v = '') => String(v ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));

  function getLang() {
    const htmlLang = (document.documentElement.lang || '').toLowerCase();
    if (htmlLang === 'en' || htmlLang === 'th') return htmlLang;
    try {
      const saved = localStorage.getItem('wnw_lang');
      if (saved === 'en' || saved === 'th') return saved;
    } catch (_) {}
    return 'th';
  }

  // Minimalist Vector Avatar of สามเณรอาร์ (Samanera R)
  const AVATAR_SVG = `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
    <rect width="64" height="64" rx="32" fill="#181715"/>
    <circle cx="32" cy="32" r="29" stroke="#E5B85C" stroke-opacity="0.35" stroke-width="1.5"/>
    <path d="M13 58C15.5 45.5 23 41 32 41C41 41 48.5 45.5 51 58" fill="#C87D20"/>
    <path d="M17 58C19 49 25 45 32 45C36 45 43.5 48.5 47 58" fill="#B45309"/>
    <path d="M22 43.5L42 54.5" stroke="#F5C66C" stroke-width="2.2" stroke-linecap="round" opacity="0.75"/>
    <circle cx="32" cy="27" r="12.5" fill="#F8DEC0"/>
    <circle cx="27.5" cy="26.5" r="1.6" fill="#1C1917"/>
    <circle cx="36.5" cy="26.5" r="1.6" fill="#1C1917"/>
    <path d="M28.5 31.8C29.8 33.4 34.2 33.4 35.5 31.8" stroke="#8C4A1C" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="24" cy="29.5" r="2" fill="#F2A68D" opacity="0.55"/>
    <circle cx="40" cy="29.5" r="2" fill="#F2A68D" opacity="0.55"/>
    <circle cx="49" cy="15" r="5" fill="#F5C66C"/>
    <path d="M49 12.2V17.8M46.2 15H51.8" stroke="#141413" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`;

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

  /* ========================================================================
     AUTONOMOUS DAILY UNIQUE NEWS GENERATOR (NON-REPEATING PER DAY + VARIATIONS)
     ======================================================================== */
  const DAILY_TOPICS = [
    {
      catTh: 'วิชาการ & บาลี', catEn: 'Pali & Academics',
      titleTh: 'เคล็ดลับจำศัพท์บาลีและหลักธรรมคู่สามัญให้แม่นยำใน 15 นาทีต่อวัน',
      titleEn: '15-Minute Daily Method to Master Pali Vocabulary Alongside Core Subjects',
      summaryTh: 'น้องเณรอาร์ชวนจัดตารางทบทวนบาลีหลังทำวัตรเย็นด้วยเทคนิคแบ่งช่วงสั้น 15 นาที ควบคู่การสรุปผังความคิด (Mind Map) เพื่อเตรียมพร้อมสนามหลวงและสอบปลายภาค',
      summaryEn: 'Samanera R shares a structured 15-minute evening Pali review routine paired with visual mind maps for exam readiness.',
      bodyTh: [
        'การเรียนควบคู่ทั้งแผนกสามัญศึกษาและแผนกธรรม–บาลีเป็นจุดเด่นของสามเณรนักเรียนโรงเรียนวัดหนองแวงวิทยา หากแบ่งเวลาทบทวนอย่างเป็นระบบจะช่วยให้เข้าใจลึกซึ้งโดยไม่เหนื่อยล้า',
        'น้องเณรอาร์แนะนำสูตร “15 นาทีทองหลังทำวัตรเย็น” โดยใช้ 5 นาทีแรกทบทวนคำศัพท์และไวยากรณ์บาลี 5 นาทีถัดมาฝึกแปลประโยคสั้น ๆ และอีก 5 นาทีสรุปประเด็นสำคัญลงสมุดบันทึกประจำตัว',
        'นอกจากนี้ สามเณรสามารถตรวจเช็กตารางเรียนและกำหนดการสอบของตนเองได้ตลอดเวลาผ่านระบบ Student Portal เพื่อให้วางแผนอ่านหนังสือได้ล่วงหน้าอย่างมั่นใจ'
      ],
      bodyEn: [
        'Balancing national secondary subjects with traditional Dhamma and Pali studies is a signature strength of Wat Nongwang Wittaya novices.',
        'Samanera R recommends the Golden 15-Minute Evening Method: 5 minutes reviewing Pali roots, 5 minutes translating short phrases, and 5 minutes capturing key takeaways in a pocket notebook.',
        'Students can also check daily timetables and upcoming exam schedules anytime in the Student Portal.'
      ],
      quote: 'นตฺถิ ปญฺญาสมา อาภา — แสงสว่างเสมอด้วยปัญญา ไม่มี',
      ctaLabelTh: 'เปิด Student Portal', ctaLabelEn: 'Open Student Portal', ctaHref: 'student-portal/index.html'
    },
    {
      catTh: 'แนะแนวศึกษาต่อ', catEn: 'University Guidance',
      titleTh: 'เช็กลิสต์เตรียมแฟ้มสะสมผลงาน (Portfolio) สำหรับสามเณร ม.ปลาย สู่รั้วมหาวิทยาลัย',
      titleEn: 'Portfolio Checklist for Senior High Novices Preparing for University Admissions',
      summaryTh: 'รวมเอกสารสำคัญที่ควรเก็บสะสมตั้งแต่ ม.4–ม.6 ทั้งเกียรติบัตรวิชาการ ผลสอบธรรม–บาลี และกิจกรรมจิตอาสา พร้อมลิงก์เช็กรอบรับสมัครล่าสุด',
      summaryEn: 'Key documents to collect from Grade 10–12 including academic awards, Dhamma-Pali transcripts, and community service records.',
      bodyTh: [
        'การเตรียมความพร้อมเข้าศึกษาต่อระดับอุดมศึกษาเริ่มต้นได้ตั้งแต่วันนี้ โดยเฉพาะรอบ Portfolio และโควตาพิเศษสำหรับนักเรียนโรงเรียนพระปริยัติธรรม',
        'น้องเณรอาร์แนะนำให้รวบรวมเอกสาร 4 หมวดหลัก ได้แก่ (1) ใบแสดงผลการเรียน ปพ.1 และผลสอบนักธรรม–บาลี (2) ภาพกิจกรรมและงานจิตอาสา (3) เกียรติบัตรการแข่งขันทักษะวิชาการ และ (4) แรงบันดาลใจในการเลือกคณะสาขา',
        'สามเณรสามารถติดตามประกาศเปิดรับสมัครของมหาวิทยาลัยต่าง ๆ ที่น้องเณรอาร์ดึงมาอัปเดตสดได้ทุกวันในศูนย์ประชาสัมพันธ์ศึกษาต่อ'
      ],
      bodyEn: [
        'Preparing early for university Portfolio and quota rounds gives novice students a strong advantage.',
        'Collect four core folders: transcripts & Dhamma-Pali certificates, community service photos, academic competition awards, and a clear personal statement.',
        'Check live open university rounds anytime in our University Admission Hub.'
      ],
      quote: 'วิริเยน ทุกฺขมจฺเจติ — บุคคลล่วงทุกข์ได้เพราะความเพียร',
      ctaLabelTh: 'ดูข่าวรับสมัครมหาวิทยาลัย', ctaLabelEn: 'University Admission Hub', ctaHref: 'university-admission/index.html'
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
      ctaLabelTh: 'ดูกิจวัตรสามเณร', ctaLabelEn: 'Explore Daily Rhythm', ctaHref: 'about/index.html'
    },
    {
      catTh: 'เทคโนโลยี & AI เพื่อการศึกษา', catEn: 'Digital & AI Learning',
      titleTh: 'ใช้ AI อย่างรู้เท่าทัน: 3 แนวทางใช้ผู้ช่วยดิจิทัลช่วยสรุปบทเรียนให้เข้าใจไวขึ้น',
      titleEn: 'Smart AI Habits: 3 Responsible Ways Students Can Summarize Lessons Faster',
      summaryTh: 'น้องเณรอาร์ชวนฝึกตั้งคำถามให้ชัด สรุปเนื้อหาเป็นหัวข้อ และตรวจสอบความถูกต้องก่อนนำไปใช้ เพื่อให้เทคโนโลยีช่วยเสริมปัญญาอย่างแท้จริง',
      summaryEn: 'Samanera R shares three healthy habits for asking clear questions, outlining concepts, and fact-checking with AI.',
      bodyTh: [
        'ในยุคดิจิทัล เทคโนโลยี AI สามารถเป็นผู้ช่วยทบทวนบทเรียนที่ดีได้ หากเราใช้เป็นเครื่องมือ “เสริมความเข้าใจ” ไม่ใช่การคัดลอกโดยไม่คิดวิเคราะห์',
        'แนวทางที่น้องเณรอาร์แนะนำคือ (1) อ่านเนื้อหาเองก่อนแล้วค่อยให้ช่วยสรุปจุดสำคัญ (2) ฝึกตั้งคำถามเชิงเปรียบเทียบเพื่อให้เห็นภาพชัด และ (3) ทดลองอธิบายย้อนกลับด้วยภาษาของตนเอง',
        'หากสงสัยเรื่องตารางเรียน การสมัครเรียน หรือข้อมูลการศึกษาต่อ สามารถกดพูดคุยกับน้องเณรอาร์ได้จากมุมขวาล่างของทุกหน้าเว็บไซต์ตลอด 24 ชั่วโมง'
      ],
      bodyEn: [
        'AI tools are most valuable when used to deepen understanding rather than replace critical thinking.',
        'Read your material first, ask comparative questions to clarify tough ideas, and restate concepts in your own words.',
        'You can chat with Samanera R anytime from the floating assistant button on every page.'
      ],
      quote: 'สุสฺสูสํ ลภเต ปญฺญํ — ผู้ใฝ่ฟัง ย่อมได้ปัญญา',
      ctaLabelTh: 'คุยกับน้องเณรอาร์', ctaLabelEn: 'Chat with Samanera R', ctaAction: 'openChat'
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
      ctaLabelTh: 'เปิดสมุดทำเนียบรุ่น 3D', ctaLabelEn: 'Open 3D Yearbook', ctaHref: 'alumni/index.html'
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
      ctaLabelTh: 'ไปหน้าสมัครเรียนออนไลน์', ctaLabelEn: 'Apply Online', ctaHref: 'admission/index.html'
    },
    {
      catTh: 'สะพานบุญ & การแบ่งปัน', catEn: 'Community & Merit',
      titleTh: 'ร่วมเป็นเจ้าภาพภัตตาหารและทุนการศึกษา พร้อมระบบใบอนุโมทนาบัตรโปร่งใสออนไลน์',
      titleEn: 'Supporting Novice Meals & Scholarships with Transparent Digital Certificates',
      summaryTh: 'ผู้มีจิตศรัทธาสามารถร่วมสมทบทุนการศึกษาและภัตตาหารผ่าน QR Code ตรวจสอบรายนามผู้บริจาค และรับใบอนุโมทนาบัตรตรวจสอบได้ทันที',
      summaryEn: 'Supporters can contribute seamlessly via official QR Code, view transparent ledgers, and verify official digital certificates.',
      bodyTh: [
        'ทุกการสนับสนุนจากผู้มีจิตศรัทธาคือพลังสำคัญในการดูแลภัตตาหาร สื่อการเรียนการสอน และทุนการศึกษาของสามเณรนักเรียนให้เติบโตอย่างมีคุณภาพ',
        'ระบบร่วมทำบุญออนไลน์ของโรงเรียนออกแบบให้โปร่งใส ตรวจสอบยอดรวมได้ทุกช่วงเวลา และสามารถดาวน์โหลดใบอนุโมทนาบัตร (PDF/ภาพ) พร้อมระบบตรวจสอบเลขที่เอกสารอย่างเป็นทางการ',
        'น้องเณรอาร์ขออนุโมทนาบุญกับทุกท่านที่ร่วมสร้างอนาคตทางการศึกษาให้เยาวชนของชาติ'
      ],
      bodyEn: [
        'Every generous contribution directly supports daily meals, learning materials, and scholarships for young novices.',
        'Our transparent e-Donation hub offers instant QR transfer, live verified ledgers, and downloadable Anumodana certificates.',
        'Samanera R expresses heartfelt gratitude to every supporter.'
      ],
      quote: 'ททมาโน ปิโย โหติ — ผู้ให้ย่อมเป็นที่รัก',
      ctaLabelTh: 'ไปหน้าร่วมทำบุญ', ctaLabelEn: 'Support & Donate', ctaHref: 'donation/index.html'
    },
    {
      catTh: 'ภาษาอังกฤษ & โลกยุคใหม่', catEn: 'English & Global Skills',
      titleTh: 'ฝึกภาษาอังกฤษวันละ 5 คำผ่านเรื่องใกล้ตัวในวัดและโรงเรียน เตรียมพร้อมสื่อสารสากล',
      titleEn: '5 Everyday English Words Around Temple & School for Global Confidence',
      summaryTh: 'แนะนำวิธีสะสมคำศัพท์ภาษาอังกฤษวันละ 5 คำคู่คำแปลไทย–บาลี เพื่อพัฒนาทักษะการสื่อสารต้อนรับอาคันตุกะและเตรียมสอบระดับชาติ',
      summaryEn: 'Build bilingual fluency with 5 practical daily English words linked to school life and Buddhist heritage.',
      bodyTh: [
        'วัดหนองแวง พระอารามหลวง เป็นสถานที่สำคัญที่มีทั้งผู้มาทำบุญและนักท่องเที่ยวจากนานาชาติ การฝึกสื่อสารภาษาอังกฤษจึงเป็นทักษะที่นำไปใช้ได้จริงทุกวัน',
        'น้องเณรอาร์ชวนฝึกคำศัพท์ประจำวัน 5 คำ ได้แก่ Wisdom (ปัญญา), Mindfulness (สติ), Gratitude (กตัญญู), Heritage (มรดกวัฒนธรรม) และ Scholarship (ทุนการศึกษา)',
        'เพียงสลับโหมดภาษา TH / EN บนแถบด้านบนของเว็บไซต์โรงเรียน ก็สามารถฝึกอ่านคำศัพท์สองภาษาได้ทุกวันเช่นกัน'
      ],
      bodyEn: [
        'Located at Wat Nongwang Royal Monastery, students frequently encounter international visitors—making practical English a joyful everyday skill.',
        'Today’s 5 focus words: Wisdom, Mindfulness, Gratitude, Heritage, and Scholarship.',
        'Try toggling TH / EN in the website top bar to practice reading school content bilingually.'
      ],
      quote: 'ปญฺญา โลกสฺมิ ปชฺโชโต — ปัญญาเป็นแสงสว่างในโลก',
      ctaLabelTh: 'ดูหลักสูตรของโรงเรียน', ctaLabelEn: 'Explore Curriculums', ctaHref: 'about/index.html'
    },
    {
      catTh: 'สุขภาพ & สิ่งแวดล้อม', catEn: 'Wellbeing & Campus',
      titleTh: 'ดูแลกายใจให้สดใสในรั้วเหลือง–ฟ้า: พักสายตาทุก 20 นาที และดื่มน้ำให้เพียงพอ',
      titleEn: 'Healthy Study Habits: The 20-20-20 Eye Rule & Daily Hydration',
      summaryTh: 'น้องเณรอาร์ชวนสามเณรและผู้อ่านทุกท่านดูแลสุขภาพสายตาขณะอ่านหนังสือหรือใช้งานหน้าจอ พร้อมแนะนำโหมดกระดาษถนอมสายตา (ก+) บนเว็บไซต์',
      summaryEn: 'Protect your vision during study sessions with the 20-20-20 rule and our built-in Warm Sepia reading mode.',
      bodyTh: [
        'การเรียนรู้อย่างมีประสิทธิภาพต้องอาศัยทั้งสุขภาพกายและสุขภาพตาที่แข็งแรง โดยเฉพาะช่วงเตรียมสอบที่ต้องอ่านหนังสือและดูสื่อการสอนต่อเนื่อง',
        'น้องเณรอาร์แนะนำกฎ 20-20-20: ทุก ๆ 20 นาที ให้พักสายตามองออกไปไกลประมาณ 20 ฟุต เป็นเวลา 20 วินาที เพื่อผ่อนคลายกล้ามเนื้อตา',
        'นอกจากนี้ บนเว็บไซต์โรงเรียนยังมีปุ่ม “ก+” ที่แถบเมนูด้านบน ให้ปรับขนาดตัวอักษรใหญ่ขึ้นหรือเปิดโหมดพื้นหลังสีครีมถนอมสายตาได้ทุกหน้า'
      ],
      bodyEn: [
        'Sustainable learning depends on healthy eyes and steady rest, especially during exam preparation.',
        'Practice the 20-20-20 rule: every 20 minutes, look at something 20 feet away for 20 seconds.',
        'You can also tap the "ก+" menu in our top bar to enlarge text or switch to Warm Sepia mode.'
      ],
      quote: 'อาโรคฺยปรมา ลาภา — ความไม่มีโรค เป็นลาภอันประเสริฐ',
      ctaLabelTh: 'ดูข่าวและปฏิทินโรงเรียน', ctaLabelEn: 'News & Calendar', ctaHref: 'news/index.html'
    },
    {
      catTh: 'คลังความรู้ & เอกสาร', catEn: 'Academic Resources',
      titleTh: 'รวมจุดเข้าถึงเอกสารสำคัญ ปฏิทินกิจกรรม และตารางวันพระ 60 วันล่วงหน้า',
      titleEn: 'One-Stop Access to School Documents, Events & 60-Day Wan Phra Calendar',
      summaryTh: 'อัปเดตช่องทางดาวน์โหลดแบบฟอร์มสำคัญของโรงเรียนและปฏิทินวันพระคำนวณอัตโนมัติ เพื่อให้ครู นักเรียน และผู้ปกครองวางแผนได้สะดวก',
      summaryEn: 'Download essential school forms and browse the automated 60-day lunar Wan Phra calendar in one hub.',
      bodyTh: [
        'เพื่อให้การติดต่อประสานงานและติดตามกิจกรรมของโรงเรียนเป็นเรื่องง่าย หน้าข่าวสารและปฏิทินของเว็บไซต์ได้รวบรวมทั้งข่าวประชาสัมพันธ์ กำหนดการสำคัญ และศูนย์ดาวน์โหลดเอกสารไว้ครบในที่เดียว',
        'พร้อมปฏิทินวันพระ 60 วันล่วงหน้าที่คำนวณรอบจันทรคติให้อัตโนมัติ ช่วยให้วางแผนร่วมทำบุญและกิจกรรมทางศาสนาได้แม่นยำ',
        'สามารถเข้าไปเปิดดูและค้นหาข่าวสารย้อนหลังทั้งหมดได้ที่หน้าข่าวสารและปฏิทิน'
      ],
      bodyEn: [
        'Our News & Calendar hub brings together official school bulletins, event dates, downloadable documents, and an automated 60-day Wan Phra calendar.',
        'Everything stays organized in clean Minimal Bento cards for students, parents, and supporters.',
        'Visit the News & Calendar page anytime to explore full archives.'
      ],
      quote: 'กาเลน ธมฺมสฺสวนํ เอตมฺมงฺคลมุตฺตมํ — การฟังธรรมตามกาล เป็นอุดมมงคล',
      ctaLabelTh: 'เปิดศูนย์ข่าว & ปฏิทิน', ctaLabelEn: 'Open News & Calendar', ctaHref: 'news/index.html'
    },
    {
      catTh: 'เกียรติภูมิ & แรงบันดาลใจ', catEn: 'Pride & Inspiration',
      titleTh: 'เชิดชูความสำเร็จสามเณรนักเรียน: บันทึกผลงานและรางวัลแห่งความภาคภูมิใจ',
      titleEn: 'Celebrating Student Excellence: Pride & Honors Showcase',
      summaryTh: 'น้องเณรอาร์ชวนชมคลังผลงานและรางวัลระดับภูมิภาค–ระดับประเทศของสามเณรนักเรียน เพื่อเป็นแรงบันดาลใจในการพัฒนาตนเองทุกวัน',
      summaryEn: 'Explore regional and national awards earned by Wat Nongwang Wittaya students and faculty.',
      bodyTh: [
        'เบื้องหลังรางวัลและเกียรติบัตรทุกใบคือความมุ่งมั่นฝึกฝนของสามเณรนักเรียนและการเอาใจใส่ของคณะครูโรงเรียนวัดหนองแวงวิทยา',
        'เว็บไซต์ได้รวบรวมคลังผลงานย้อนหลังแยกตามปีการศึกษา พร้อมระบบคลิกขยายดูภาพและรายละเอียดได้อย่างชัดเจน',
        'น้องเณรอาร์ขอส่งกำลังใจให้สามเณรทุกชั้นปีค้นพบความถนัดของตนเองและกล้าลงมือทำสิ่งดี ๆ ต่อไป'
      ],
      bodyEn: [
        'Behind every award is dedicated practice by our novices and devoted mentorship by our teachers.',
        'Browse our Pride & Honors archive by academic year with full-screen photo inspection.',
        'May every student discover their strengths and keep growing with confidence.'
      ],
      quote: 'ปูชา จ ปูชนียานํ เอตมฺมงฺคลมุตฺตมํ — การบูชาบุคคลที่ควรบูชา เป็นอุดมมงคล',
      ctaLabelTh: 'ชมคลังผลงานทั้งหมด', ctaLabelEn: 'Explore Achievements', ctaHref: 'achievements/index.html'
    },
    {
      catTh: 'ธรรมะคู่ชีวิตดิจิทัล', catEn: 'Ethics & Digital Wisdom',
      titleTh: 'วาจาสุภาษิตบนโลกออนไลน์: สื่อสารอย่างสร้างสรรค์ด้วยเมตตาและสติ',
      titleEn: 'Kind Speech Online: Mindful & Constructive Digital Communication',
      summaryTh: 'น้อมนำหลักปิยวาจามาสู่การสื่อสารในยุคโซเชียล คิดก่อนแชร์ ตรวจสอบข่าวสารก่อนส่งต่อ และส่งมอบกำลังใจที่ดีให้สังคม',
      summaryEn: 'Applying mindful speech principles to social media: verify before sharing and spread encouragement.',
      bodyTh: [
        'ในโลกออนไลน์ที่ข้อมูลข่าวสารเดินทางรวดเร็วเพียงเสี้ยววินาที “สติ” และ “ปิยวาจา” คือเกราะป้องกันที่ช่วยให้เราใช้สื่อสังคมออนไลน์อย่างสร้างสรรค์',
        'ก่อนกดแชร์ข่าวสารใด ๆ น้องเณรอาร์ชวนตรวจเช็ก 3 ข้อ คือ (1) เป็นความจริงจากแหล่งที่เชื่อถือได้หรือไม่ (2) เป็นประโยชน์ต่อผู้รับหรือไม่ และ (3) สื่อสารด้วยถ้อยคำที่สุภาพมีเมตตาหรือไม่',
        'ร่วมกันสร้างสังคมออนไลน์ที่อบอุ่นและน่าอยู่เริ่มต้นจากตัวเราในวันนี้'
      ],
      bodyEn: [
        'In a fast-moving digital world, mindfulness and kind speech guide constructive online citizenship.',
        'Before sharing any post, pause to check three things: Is it true? Is it helpful? Is it expressed with kindness?',
        'Together we can cultivate a warmer, wiser digital community.'
      ],
      quote: 'มธุวาจา ปิยา โหติ — วาจาไพเราะย่อมเป็นที่รัก',
      ctaLabelTh: 'อ่านประวัติโรงเรียน', ctaLabelEn: 'About Our School', ctaHref: 'about/index.html'
    }
  ];

  const DAILY_ANGLES_TH = [
    'ฉบับเช้าวันใหม่',
    'สาระน่ารู้ประจำวัน',
    'สรุปเด่นโดยสามเณรอาร์',
    'เกร็ดความรู้รั้วเหลือง–ฟ้า',
    'อัปเดตทันเหตุการณ์'
  ];
  const DAILY_ANGLES_EN = [
    'Morning Dispatch',
    'Daily Learning Brief',
    'Curated by Samanera R',
    'Campus Spotlight',
    'Today’s Highlight'
  ];

  let dailyVariationOffset = 0;
  let cachedUniRows = null;
  let cachedSchoolInfo = null;
  let cachedDonationInfo = null;
  let activeDailyArticle = null;

  function buildDailyNewsArticle(offset = 0) {
    const now = new Date();
    const key = todayKey();
    const seed = hashString(`${key}#wnw-samanera-r#${offset}`);
    const topic = DAILY_TOPICS[seed % DAILY_TOPICS.length];
    const angleIdx = (seed >> 4) % DAILY_ANGLES_TH.length;
    const wp = getUpcomingWanPhra();
    const en = getLang() === 'en';
    const dateStrTh = now.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const dateStrEn = now.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    const wpLineTh = wp.isToday
      ? `วันนี้ตรงกับวันพระ (${wp.phaseTh}) ขอเชิญชวนร่วมรักษาศีล เจริญภาวนา และทำจิตใจให้ผ่องใส`
      : `อีก ${wp.daysAway} วัน จะถึงวันพระถัดไป (${wp.phaseTh} — ${wp.dateTh})`;
    const wpLineEn = wp.isToday
      ? `Today is Buddhist Holy Day (${wp.phaseEn}). May today bring clarity and merit.`
      : `Next Buddhist Holy Day (${wp.phaseEn}) is in ${wp.daysAway} days (${wp.dateEn}).`;

    const uniCount = Array.isArray(cachedUniRows) ? cachedUniRows.filter(r => r.status !== 'closed').length : 0;
    const uniNoteTh = uniCount > 0
      ? `ขณะนี้มีประกาศรับสมัครมหาวิทยาลัยที่กำลังเปิด/เร็ว ๆ นี้ ${uniCount} รายการ สามารถคลิกดูรายละเอียดและลิงก์สมัครได้ทันที`
      : '';
    const uniNoteEn = uniCount > 0
      ? `There are currently ${uniCount} open/upcoming university admission announcements available in our hub.`
      : '';

    const editionNo = (seed % 899) + 101;
    return {
      id: `ai-daily-${key}-${offset}`,
      edition: `SR-${key.replace(/-/g, '')}-${editionNo}`,
      dateStr: en ? dateStrEn : dateStrTh,
      cat: en ? topic.catEn : topic.catTh,
      angle: en ? DAILY_ANGLES_EN[angleIdx] : DAILY_ANGLES_TH[angleIdx],
      title: en ? topic.titleEn : topic.titleTh,
      summary: en ? topic.summaryEn : topic.summaryTh,
      paragraphs: [
        ...(en ? topic.bodyEn : topic.bodyTh),
        en ? wpLineEn : wpLineTh,
        ...(en ? (uniNoteEn ? [uniNoteEn] : []) : (uniNoteTh ? [uniNoteTh] : []))
      ],
      quote: topic.quote,
      wanPhraLine: en ? wpLineEn : wpLineTh,
      ctaLabel: en ? topic.ctaLabelEn : topic.ctaLabelTh,
      ctaHref: topic.ctaHref ? linkTo(topic.ctaHref) : '',
      ctaAction: topic.ctaAction || ''
    };
  }

  /* ========================================================================
     LIVE SUPABASE DATA LOADER (UNIVERSITY ADMISSIONS + SCHOOL SETTINGS)
     ======================================================================== */
  const FALLBACK_UNIVERSITIES = [
    {
      id: 'fallback-mcu',
      university_name: 'มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย (มจร.)',
      faculty: 'คณะพุทธศาสตร์ / ครุศาสตร์ / มนุษยศาสตร์',
      program_name: 'รับสมัครนิสิตใหม่บรรพชิตและคฤหัสถ์ ประจำปีการศึกษา',
      admission_round: 'รอบรับตรง / ทุนการศึกษา',
      status: 'open',
      featured: true,
      end_date: ''
    },
    {
      id: 'fallback-mbu',
      university_name: 'มหาวิทยาลัยมหามกุฏราชวิทยาลัย (มมร.)',
      faculty: 'คณะศาสนาและปรัชญา / ศึกษาศาสตร์ / สังคมศาสตร์',
      program_name: 'เปิดรับสมัครนักศึกษาระดับปริญญาตรี โควตาโรงเรียนพระปริยัติธรรม',
      admission_round: 'โควตาพิเศษ',
      status: 'open',
      featured: false,
      end_date: ''
    },
    {
      id: 'fallback-kku',
      university_name: 'มหาวิทยาลัยขอนแก่น (KKU • TCAS)',
      faculty: 'โครงการรับตรงภาคตะวันออกเฉียงเหนือ & Portfolio',
      program_name: 'ติดตามปฏิทินรับสมัคร TCAS และทุนสนับสนุนการศึกษา',
      admission_round: 'TCAS / Portfolio',
      status: 'upcoming',
      featured: false,
      end_date: ''
    }
  ];

  async function loadLiveSchoolContext() {
    const db = window.SCHOOL_SUPABASE;
    if (!db) {
      cachedUniRows = [];
      return;
    }
    try {
      const [uniRes, setRes, donRes] = await Promise.allSettled([
        db.from('university_admissions')
          .select('id,university_name,faculty,program_name,admission_round,status,end_date,logo_url,apply_url,announcement_url,featured')
          .eq('published', true)
          .order('featured', { ascending: false })
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: false })
          .limit(6),
        db.from('site_settings').select('data').eq('id', 1).maybeSingle(),
        db.from('donation_settings').select('bank_name,bank_account_name,bank_account_no,promptpay').eq('id', 1).maybeSingle()
      ]);
      if (uniRes.status === 'fulfilled' && !uniRes.value.error && Array.isArray(uniRes.value.data)) {
        cachedUniRows = uniRes.value.data;
      } else {
        cachedUniRows = [];
      }
      if (setRes.status === 'fulfilled' && setRes.value.data?.data) {
        cachedSchoolInfo = setRes.value.data.data;
      }
      if (donRes.status === 'fulfilled' && donRes.value.data) {
        cachedDonationInfo = donRes.value.data;
      }
    } catch (_) {
      cachedUniRows = [];
    }
  }

  /* ========================================================================
     HOMEPAGE AUTONOMOUS HUB (#samanera-r-home-hub)
     1. Daily Unique AI News Card + Full Article Reader Modal
     2. Auto-Pulled University Admissions Feed -> university-admission/index.html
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

    const uniCardsHtml = displayUnis.map(u => {
      const dLeft = daysUntil(u.end_date);
      const isOpen = u.status !== 'upcoming' && u.status !== 'closed';
      const badgeCls = u.status === 'closed'
        ? 'bg-stone-100 text-stone-500 border-stone-200'
        : isOpen
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-sky-50 text-sky-700 border-sky-200';
      const badgeTxt = u.status === 'closed'
        ? (en ? 'Closed' : 'ปิดรับแล้ว')
        : isOpen
          ? (en ? 'Open Now' : 'เปิดรับสมัคร')
          : (en ? 'Upcoming' : 'เร็ว ๆ นี้');
      const timeTxt = dLeft !== null && dLeft >= 0 && isOpen
        ? (dLeft === 0 ? (en ? 'Closes today' : 'ปิดรับวันนี้') : (en ? `${dLeft}d left` : `เหลือ ${dLeft} วัน`))
        : (u.end_date ? `${en ? 'Until' : 'ถึง'} ${fmtDateShort(u.end_date, en)}` : (u.admission_round || (en ? 'Check hub' : 'ดูรายละเอียด')));

      return `
        <a href="${linkTo('university-admission/index.html')}" class="group flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#faf9f6] hover:bg-stone-900 border border-stone-200/80 hover:border-stone-900 transition-all">
          <div class="w-11 h-11 rounded-xl bg-white border border-stone-200/80 p-1.5 flex items-center justify-center shrink-0 overflow-hidden">
            ${u.logo_url
              ? `<img src="${esc(u.logo_url)}" alt="${esc(u.university_name)}" class="w-full h-full object-contain" onerror="this.style.display='none'">`
              : `<svg class="w-5 h-5 text-amber-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`}
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-1.5 mb-1">
              <span class="inline-flex px-2 py-0.5 rounded-full border text-[10px] font-semibold ${badgeCls}">${badgeTxt}</span>
              <span class="font-num text-[10px] text-stone-400 group-hover:text-stone-300 truncate">${esc(timeTxt)}</span>
            </div>
            <p class="font-display font-semibold text-xs sm:text-sm text-stone-900 group-hover:text-white leading-snug line-clamp-1 transition-colors">${esc(u.university_name)}</p>
            <p class="text-[11px] text-stone-500 group-hover:text-stone-300 mt-0.5 line-clamp-1 transition-colors">${esc(u.program_name || u.faculty || u.admission_round || '')}</p>
          </div>
          <span class="w-7 h-7 rounded-full bg-white group-hover:bg-amber-400 text-stone-500 group-hover:text-stone-950 border border-stone-200/80 group-hover:border-amber-400 flex items-center justify-center shrink-0 self-center transition-colors">
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>
          </span>
        </a>
      `;
    }).join('');

    mount.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
        <div class="flex items-center gap-3.5">
          <div class="w-12 h-12 rounded-2xl overflow-hidden shadow-md shrink-0 border border-amber-400/40">${AVATAR_SVG}</div>
          <div>
            <p class="font-num text-[10px] font-semibold tracking-[0.2em] uppercase text-amber-700">SAMANERA R • AI DAILY CURATION</p>
            <h2 class="font-display text-2xl sm:text-3xl font-semibold text-stone-900 leading-tight mt-0.5">${en ? 'Samanera R Daily Brief & University Hub' : 'สามเณรอาร์ • ข่าวรายวัน & ศึกษาต่อ'}</h2>
          </div>
        </div>
        <button type="button" onclick="window.SamaneraR.openChat()" class="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-full bg-stone-900 hover:bg-amber-600 text-white text-xs font-semibold transition-colors shadow-sm">
          <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span>${en ? 'Ask Samanera R' : 'พูดคุยกับน้องเณรอาร์'}</span>
        </button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <!-- LEFT 6 COLS: AUTONOMOUS UNIQUE DAILY NEWS BY SAMANERA R -->
        <article class="lg:col-span-6 bento-dark relative overflow-hidden p-6 sm:p-8 flex flex-col justify-between">
          <div class="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-amber-500/15 blur-3xl pointer-events-none"></div>
          <div class="relative z-10">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-300 text-[10px] font-semibold">
                ✦ ${esc(art.cat)} • ${esc(art.angle)}
              </span>
              <span class="font-num text-[10px] text-stone-400">${esc(art.dateStr)}</span>
            </div>

            <h3 class="font-display text-xl sm:text-2xl font-semibold text-white leading-snug mt-4">${esc(art.title)}</h3>
            <p class="text-xs sm:text-sm text-stone-300 leading-relaxed mt-3">${esc(art.summary)}</p>

            <div class="mt-4 rounded-2xl bg-white/[0.06] border border-white/10 px-4 py-3 text-[11px] sm:text-xs text-amber-200/95 leading-relaxed">
              <strong class="text-amber-300 font-semibold">${en ? 'Wan Phra Note:' : 'แจ้งเตือนวันพระ:'}</strong> ${esc(art.wanPhraLine)}
            </div>
          </div>

          <div class="relative z-10 mt-6 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="window.SamaneraR.openDailyNewsModal()" class="px-4 py-2 rounded-full bg-white hover:bg-amber-400 text-stone-950 font-display font-semibold text-xs transition-colors">
                ${en ? 'Read Full Dispatch' : 'อ่านข่าวฉบับเต็ม'}
              </button>
              <button type="button" onclick="window.SamaneraR.nextDailyNews()" class="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-stone-200 text-xs font-medium transition-colors" title="${en ? 'Generate another fresh bulletin' : 'ให้น้องเณรอาร์เขียนข่าวใหม่วันนี้'}">
                ↻ ${en ? 'Fresh Bulletin' : 'สร้างข่าวใหม่'}
              </button>
            </div>
            <span class="font-num text-[10px] text-stone-400">${esc(art.edition)}</span>
          </div>
        </article>

        <!-- RIGHT 6 COLS: AUTO-PULLED UNIVERSITY ADMISSIONS FEED -->
        <article class="lg:col-span-6 bento p-6 sm:p-7 flex flex-col justify-between">
          <div>
            <div class="flex items-start justify-between gap-3 mb-4">
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-num text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-700">UNIVERSITY ADMISSIONS</span>
                  <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[10px] font-semibold">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> ${isLiveUni ? (en ? 'Live Sync' : 'ดึงสดอัตโนมัติ') : (en ? 'AI Guide' : 'แนะนำโดยเณรอาร์')}
                  </span>
                </div>
                <h3 class="font-display text-lg sm:text-xl font-semibold text-stone-900 mt-1">${en ? 'Latest University Openings' : 'ประกาศรับสมัครมหาวิทยาลัยล่าสุด'}</h3>
              </div>
              <a href="${linkTo('university-admission/index.html')}" class="shrink-0 text-xs font-semibold text-stone-600 hover:text-amber-700 inline-flex items-center gap-1 transition-colors">
                ${en ? 'All' : 'ดูทั้งหมด'} →
              </a>
            </div>

            <div class="space-y-2.5">${uniCardsHtml}</div>
          </div>

          <div class="mt-5 pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
            <p class="text-[11px] text-stone-400">${en ? 'Curated automatically by Samanera R from the Admission Hub' : 'ดึงข้อมูลอัตโนมัติโดยสามเณรอาร์ เชื่อมตรงศูนย์ศึกษาต่อ'}</p>
            <a href="${linkTo('university-admission/index.html')}" class="px-4 py-2 rounded-full bg-stone-900 hover:bg-amber-600 text-white text-xs font-semibold transition-colors">
              ${en ? 'Open University Hub →' : 'เข้าสู่ระบบประชาสัมพันธ์มหาลัย →'}
            </a>
          </div>
        </article>
      </div>
    `;
  }

  /* ========================================================================
     STUDENT PORTAL EMBEDDED AI COMPANION (#samanera-r-portal-mount)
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
            <div class="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden border border-amber-300/40 shrink-0 shadow-lg">${AVATAR_SVG}</div>
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-num text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300">AI STUDENT COMPANION</span>
                <span class="inline-flex items-center gap-1 text-[10px] text-emerald-300 bg-emerald-500/15 border border-emerald-400/25 px-2 py-0.5 rounded-full">● ${en ? 'Online 24/7' : 'พร้อมดูแลตลอด 24 ชม.'}</span>
              </div>
              <h3 class="font-display text-lg sm:text-xl font-semibold text-white mt-1">${en ? 'Samanera R — Your Personal Study AI' : 'สามเณรอาร์ — ผู้ช่วย AI ประจำระบบนักเรียน'}</h3>
              <p class="text-xs sm:text-sm text-stone-300 mt-1 leading-relaxed">${isDash
                ? (en ? 'Ask me about today’s timetable, upcoming exams, study tips, or open university rounds!' : 'ให้กระผมช่วยสรุปตารางเรียนวันนี้ เช็กวันสอบ แนะแนวศึกษาต่อ หรือวางแผนอ่านหนังสือได้เลยครับ')
                : (en ? `Today’s tip: ${art.title}` : `เกร็ดข่าววันนี้: ${art.title}`)}</p>
            </div>
          </div>

          <div class="relative z-10 flex flex-wrap gap-2 shrink-0">
            ${isDash ? `
              <button type="button" onclick="window.SamaneraR.askQuick('สรุปตารางเรียนและวันสอบของฉันวันนี้')" class="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold transition-colors">${en ? 'Today’s Summary' : 'สรุปตารางวันนี้'}</button>
              <button type="button" onclick="window.SamaneraR.askQuick('ช่วยวางแผนอ่านหนังสือสอบ')" class="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold transition-colors">${en ? 'Study Plan' : 'วางแผนอ่านหนังสือ'}</button>
            ` : `
              <button type="button" onclick="window.SamaneraR.askQuick('สรุปข่าวรับสมัครมหาวิทยาลัยที่เปิดอยู่')" class="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold transition-colors">${en ? 'University News' : 'ข่าวมหาวิทยาลัย'}</button>
            `}
            <button type="button" onclick="window.SamaneraR.openChat()" class="px-4 py-2 rounded-full bg-white hover:bg-amber-400 text-stone-950 font-display font-semibold text-xs transition-colors">
              ${en ? 'Chat with Samanera R →' : 'คุยกับน้องเณรอาร์ →'}
            </button>
          </div>
        </div>
      `;
    });
  }

  /* ========================================================================
     SMART CONTEXT-AWARE CONVERSATION BRAIN (TH / EN + LIVE SUPABASE + PORTAL)
     ======================================================================== */
  function readStudentPortalLiveContext() {
    if (PAGE !== 'student-portal') return null;
    const portalView = document.getElementById('portalView');
    if (!portalView || portalView.classList.contains('hide')) return { loggedIn: false };
    const name = document.getElementById('heroName')?.textContent?.trim() || '';
    const cls = document.getElementById('heroClass')?.textContent?.trim() || '';
    const count = document.getElementById('todayClassCount')?.textContent?.trim() || '0';
    const day = document.getElementById('todayDayName')?.textContent?.trim() || '';
    const schedText = (document.getElementById('todaySchedule')?.innerText || '').trim().slice(0, 320);
    const examText = (document.getElementById('nextExamList')?.innerText || '').trim().slice(0, 320);
    return { loggedIn: true, name, cls, count, day, schedText, examText };
  }

  function generateSmartReply(rawQuery) {
    const q = String(rawQuery || '').trim().toLowerCase();
    const en = getLang() === 'en';
    const portal = readStudentPortalLiveContext();

    // 1. Student Portal Live Schedule / Exam / Study Plan
    if (/ตารางเรียน|วันนี้เรียน|สอบ|วันสอบ|เกรด|portal|schedule|timetable|exam|grade|summary|สรุปตาราง/.test(q)) {
      if (portal && portal.loggedIn) {
        const lines = [];
        if (en) {
          lines.push(`Hello ${portal.name || 'Student'} (${portal.cls || 'WNW'})! Today (${portal.day || 'Today'}) you have ${portal.count} scheduled period(s).`);
          if (portal.schedText) lines.push(`Classes: ${portal.schedText.replace(/\s+/g, ' ')}`);
          if (portal.examText) lines.push(`Upcoming exams: ${portal.examText.replace(/\s+/g, ' ')}`);
        } else {
          lines.push(`เจริญพรครับ ${portal.name || 'สามเณรนักเรียน'} (${portal.cls || ''}) วันนี้ (${portal.day || 'วันนี้'}) มีคาบเรียนทั้งหมด ${portal.count} คาบครับ`);
          if (portal.schedText) lines.push(`• ตารางเรียนวันนี้: ${portal.schedText.replace(/\s+/g, ' ')}`);
          if (portal.examText) lines.push(`• สอบที่กำลังจะมาถึง: ${portal.examText.replace(/\s+/g, ' ')}`);
        }
        return {
          text: lines.join('\n\n'),
          actions: [
            { label: en ? 'View Timetable Tab' : 'เปิดแท็บตารางเรียน', onClick: "window.showTab && window.showTab('timetable')" },
            { label: en ? 'View Exams Tab' : 'เปิดแท็บวันสอบ', onClick: "window.showTab && window.showTab('exams')" }
          ]
        };
      }
      return {
        text: en
          ? 'To view your personal timetable, exam schedule, and upload grade records, please sign in to the Student Portal using your Student ID and 6-digit PIN.'
          : 'หากต้องการดูตารางเรียนของวันนี้ กำหนดการสอบ หรืออัปโหลดผลการเรียน สามารถเข้าสู่ระบบ Student Portal ด้วยรหัสนักเรียนและรหัส PIN 6 หลักได้เลยครับ หากลืมรหัส PIN ติดต่อครูประจำชั้นหรือเจ้าหน้าที่ห้องวิชาการได้ทันที',
        actions: [{ label: en ? 'Go to Student Portal' : 'เปิด Student Portal', href: linkTo('student-portal/index.html') }]
      };
    }

    // 2. Study Plan / Dhamma Advice
    if (/วางแผน|อ่านหนังสือ|study|plan|เทคนิค/.test(q)) {
      return {
        text: en
          ? 'Here is Samanera R’s Balanced Study Plan:\n1. Morning (07:30–08:15): Quick review of 5 key vocab words.\n2. Classroom (08:30–15:30): Jot 3 bullet takeaways per subject.\n3. Evening (19:30–20:15): 25-min focused practice + 15-min Pali/Dhamma recap.\n4. Rest well before 21:30 for optimal memory consolidation.'
          : 'น้องเณรอาร์ขอแนะนำตารางอ่านหนังสือแบบสมดุลสำหรับสามเณรนักเรียนครับ:\n1. ช่วงเช้าก่อนเข้าเรียน (15 นาที): ทบทวนคำศัพท์หรือสูตรสำคัญ 5 ข้อ\n2. ในห้องเรียน: จดสรุปหัวใจสำคัญวิชาละ 3 บรรทัด\n3. หลังทำวัตรเย็น (40 นาที): แบ่ง 25 นาทีทำโจทย์/สรุปวิชาสามัญ และ 15 นาทีทบทวนธรรม–บาลี\n4. พักสายตาทุก 20 นาทีและจำวัดให้เพียงพอ สมองจะจำแม่นขึ้นมากครับ',
        actions: [{ label: en ? 'Open University Hub' : 'ดูแนวทางศึกษาต่อ', href: linkTo('university-admission/index.html') }]
      };
    }

    // 3. University Admissions (LIVE SUPABASE PULL!)
    if (/มหาลัย|มหาวิทยาลัย|ศึกษาต่อ|tcas|โควตา|คณะ|university|college|faculty/.test(q)) {
      const unis = (Array.isArray(cachedUniRows) && cachedUniRows.length ? cachedUniRows : FALLBACK_UNIVERSITIES).slice(0, 3);
      const list = unis.map((u, i) => `${i + 1}. ${u.university_name} — ${u.program_name || u.faculty || u.admission_round || ''}${u.end_date ? ` (${en ? 'Until' : 'ถึง'} ${fmtDateShort(u.end_date, en)})` : ''}`).join('\n');
      return {
        text: en
          ? `Here are the latest university admission announcements curated by Samanera R:\n\n${list}\n\nClick below to explore all rounds, faculties, and direct application links.`
          : `น้องเณรอาร์ดึงประกาศรับสมัครมหาวิทยาลัยล่าสุดมาให้แล้วครับ:\n\n${list}\n\nสามารถกดเข้าไปดูรายละเอียด คุณสมบัติ และลิงก์สมัครออนไลน์ทั้งหมดได้ที่ศูนย์ประชาสัมพันธ์ศึกษาต่อเลยครับ`,
        actions: [{ label: en ? 'Open University Admission Hub' : 'ไปหน้าประชาสัมพันธ์ศึกษาต่อ →', href: linkTo('university-admission/index.html') }]
      };
    }

    // 4. Daily News Generation on Demand
    if (/ข่าว|สร้างข่าว|อัปเดต|วันนี้มีอะไร|news|daily|bulletin/.test(q)) {
      dailyVariationOffset += 1;
      const art = buildDailyNewsArticle(dailyVariationOffset);
      activeDailyArticle = art;
      if (PAGE === 'home') renderHomepageHub();
      return {
        text: en
          ? `✦ Samanera R Daily News (${art.cat})\n${art.title}\n\n${art.summary}\n\n${art.wanPhraLine}`
          : `✦ ข่าวรายวันโดยน้องเณรอาร์ (${art.cat})\n${art.title}\n\n${art.summary}\n\n${art.wanPhraLine}`,
        actions: [
          { label: en ? 'Read Full Dispatch' : 'อ่านข่าวฉบับเต็ม', onClick: 'window.SamaneraR.openDailyNewsModal()' },
          { label: en ? 'All School News' : 'ดูคลังข่าวโรงเรียน', href: linkTo('news/index.html') }
        ]
      };
    }

    // 5. Wan Phra / Holy Day / Dhamma Quote
    if (/วันพระ|ธรรมะ|พุทธสุภาษิต|คติธรรม|wan phra|holy day|dhamma|quote/.test(q)) {
      const wp = getUpcomingWanPhra();
      const t = DAILY_TOPICS[Math.floor(Math.random() * DAILY_TOPICS.length)];
      return {
        text: en
          ? `Buddhist Holy Day Update:\n• ${wp.isToday ? `Today is ${wp.phaseEn}!` : `Next Wan Phra is in ${wp.daysAway} days (${wp.phaseEn} — ${wp.dateEn}).`}\n\nDhamma Wisdom:\n“${t.quote}”`
          : `ปฏิทินวันพระจากน้องเณรอาร์:\n• ${wp.isToday ? `วันนี้ตรงกับวันพระ (${wp.phaseTh}) ครับ` : `อีก ${wp.daysAway} วัน จะถึงวันพระถัดไป (${wp.phaseTh} — ${wp.dateTh})`}\n\nพุทธสุภาษิตประจำใจ:\n“${t.quote}”`,
        actions: [{ label: en ? '60-Day Wan Phra Calendar' : 'ดูปฏิทินวันพระ 60 วัน', href: linkTo('news/index.html') }]
      };
    }

    // 6. School Admission
    if (/สมัครเรียน|เข้าเรียน|ม\.1|ม\.4|ค่าเทอม|เรียนฟรี|ใบสมัคร|admission|apply|tuition/.test(q)) {
      return {
        text: en
          ? 'Wat Nongwang Wittaya School offers 100% tuition-free education for Grade 7 (M.1) and Grade 10 (M.4), including meals, accommodation, and Dual Academic + Dhamma-Pali curriculums. You can apply online and print your official A4 form immediately!'
          : 'โรงเรียนวัดหนองแวงวิทยาเปิดรับสมัครระดับชั้น ม.1 และ ม.4 **เรียนฟรีตลอดหลักสูตร** (มีภัตตาหาร ที่พัก และทุนการศึกษาสนับสนุน) สามารถสมัครเรียนออนไลน์ ตรวจสถานะ และสั่งพิมพ์ใบสมัคร A4 ได้ทันทีในระบบรับสมัครเลยครับ',
        actions: [{ label: en ? 'Apply Online Now' : 'ไปหน้าสมัครเรียนออนไลน์ →', href: linkTo('admission/index.html') }]
      };
    }

    // 7. Donation & Certificate Verification
    if (/ทำบุญ|บริจาค|อนุโมทนา|โอนเงิน|เลขบัญชี|สลิป|donate|merit|certificate|qr/.test(q)) {
      const bankLine = cachedDonationInfo?.bank_account_no
        ? (en
          ? `\nOfficial Account: ${cachedDonationInfo.bank_name || ''} • ${cachedDonationInfo.bank_account_no}`
          : `\nบัญชีรับบริจาค: ${cachedDonationInfo.bank_name || ''} เลขที่ ${cachedDonationInfo.bank_account_no}`)
        : '';
      return {
        text: en
          ? `Thank you for your generous spirit! You can scan the official QR code, upload your transfer slip, check transparent ledgers, and download verified Anumodana certificates online.${bankLine}`
          : `ขออนุโมทนาบุญในจิตศรัทธาครับ สามารถร่วมทำบุญผ่าน QR Code แนบสลิป ดูรายนามผู้บริจาค และดาวน์โหลด/ตรวจสอบใบอนุโมทนาบัตรออนไลน์ได้ครบในระบบร่วมทำบุญครับ${bankLine}`,
        actions: [
          { label: en ? 'Donation Hub' : 'ไปหน้าร่วมทำบุญ', href: linkTo('donation/index.html') },
          { label: en ? 'Verify Certificate' : 'ตรวจสอบใบอนุโมทนาบัตร', href: linkTo('donation/verify/index.html') }
        ]
      };
    }

    // 8. Alumni Yearbook
    if (/ศิษย์เก่า|ทำเนียบรุ่น|หนังสือรุ่น|รุ่น|alumni|yearbook/.test(q)) {
      return {
        text: en
          ? 'Explore our Full-Screen 3D Alumni Yearbook! You can flip pages smoothly in 1-page or 2-page mode, search by class or Royal Scholarship recipients, and save shareable PNG portrait cards.'
          : 'สามารถเปิดชม **สมุดทำเนียบรุ่น 3 มิติ** แบบเต็มจอ รองรับการเปิดทีละหน้าและเปิดคู่ 2 หน้า ค้นหาตามรุ่นหรือทุนเฉลิมราชกุมารี และบันทึกการ์ด PNG ศิษย์เก่าได้ทันทีครับ',
        actions: [{ label: en ? 'Open 3D Yearbook' : 'เปิดสมุดทำเนียบรุ่น 3D →', href: linkTo('alumni/index.html') }]
      };
    }

    // 9. Personnel / Contact / About
    if (/ครู|บุคลากร|ผอ|ผู้อำนวยการ|ติดต่อ|เบอร์|ที่อยู่|แผนที่|teacher|staff|contact|about/.test(q)) {
      const phone = cachedSchoolInfo?.info?.phone || '043-224-567';
      const addr = cachedSchoolInfo?.info?.address || 'วัดหนองแวง พระอารามหลวง จังหวัดขอนแก่น';
      return {
        text: en
          ? `Wat Nongwang Wittaya School is located at Wat Nongwang Royal Monastery, Khon Kaen. Phone: ${phone}. You can browse our full faculty directory or school history below.`
          : `โรงเรียนวัดหนองแวงวิทยา ตั้งอยู่ที่ ${addr} โทร. ${phone} สามารถดูทำเนียบคณะผู้บริหาร–ครู และข้อมูลหลักสูตร/แผนที่โรงเรียนได้จากปุ่มด้านล่างครับ`,
        actions: [
          { label: en ? 'Faculty Directory' : 'ทำเนียบบุคลากร', href: linkTo('personnel/index.html') },
          { label: en ? 'About & Map' : 'เกี่ยวกับ & แผนที่', href: linkTo('about/index.html') }
        ]
      };
    }

    // Default helpful guide
    return {
      text: en
        ? 'Greetings! I am Samanera R, your AI guide for Wat Nongwang Wittaya School. Ask me for today’s AI news, university admission updates, Student Portal schedules, free school admissions, Wan Phra dates, or donations!'
        : 'เจริญพรครับ กระผม **สามเณรอาร์ (น้องเณรอาร์ AI)** ผู้ดูแลระบบเว็บไซต์โรงเรียนวัดหนองแวงวิทยาทุกหน้าครับ\n\nสามารถถามกระผมได้ทุกเรื่อง เช่น “สร้างข่าวรายวันวันนี้”, “ข่าวมหาวิทยาลัยที่เปิดรับ”, “เช็กตารางเรียน/วันสอบ”, “สมัครเรียนฟรี”, “วันพระถัดไป” หรือ “ร่วมทำบุญ” ได้เลยครับ',
      actions: [
        { label: en ? 'Daily AI News' : 'ข่าวรายวันวันนี้', onClick: "window.SamaneraR.askQuick('ข่าวรายวันวันนี้')" },
        { label: en ? 'University Hub' : 'ศึกษาต่อมหาวิทยาลัย', href: linkTo('university-admission/index.html') },
        { label: 'Student Portal', href: linkTo('student-portal/index.html') }
      ]
    };
  }

  /* ========================================================================
     GLOBAL FLOATING WIDGET + CHAT DRAWER + DAILY NEWS READER MODAL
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
        display: inline-flex;
        align-items: center;
        gap: 0.55rem;
        padding: 0.45rem 0.9rem 0.45rem 0.45rem;
        border-radius: 9999px;
        background: #141413;
        color: #ffffff;
        border: 1px solid rgba(231, 192, 111, 0.38);
        box-shadow: 0 18px 40px -12px rgba(17, 17, 16, 0.42);
        cursor: pointer;
        transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.2s ease, box-shadow 0.25s ease;
      }
      @media (min-width: 1024px) {
        .sr-fab { right: 1.5rem; bottom: 1.5rem; }
      }
      .sr-fab:hover { transform: translateY(-2px); background: #1f1e1c; box-shadow: 0 22px 46px -12px rgba(17, 17, 16, 0.5); }
      .sr-fab-avatar { width: 2.2rem; height: 2.2rem; border-radius: 9999px; overflow: hidden; flex-shrink: 0; }
      .sr-drawer {
        position: fixed;
        right: 1rem;
        bottom: 5rem;
        z-index: 130;
        width: min(390px, calc(100vw - 1.5rem));
        height: min(580px, calc(100svh - 7rem));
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
      @media (min-width: 1024px) {
        .sr-drawer { right: 1.5rem; bottom: 5.25rem; }
      }
      .sr-drawer.is-open { opacity: 1; pointer-events: auto; transform: translateY(0) scale(1); }
      .sr-msg-ai {
        background: #f6f5f1;
        color: #111110;
        border: 1px solid rgba(17, 17, 16, 0.07);
        border-radius: 1.2rem 1.2rem 1.2rem 0.35rem;
      }
      .sr-msg-user {
        background: #141413;
        color: #ffffff;
        border-radius: 1.2rem 1.2rem 0.35rem 1.2rem;
      }
      .sr-modal {
        position: fixed;
        inset: 0;
        z-index: 140;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 1rem;
      }
      .sr-modal.is-open { display: flex; }
      @media print { .sr-fab, .sr-drawer, .sr-modal { display: none !important; } }
    `;
    document.head.appendChild(style);
  }

  function getPageQuickChips() {
    const en = getLang() === 'en';
    const byPage = {
      'home': en
        ? ['Today’s AI News', 'Open Universities', 'Next Wan Phra', 'Free Admissions']
        : ['ข่าวรายวันวันนี้', 'ข่าวมหาวิทยาลัยที่เปิดรับ', 'วันพระถัดไป', 'สมัครเรียนฟรี'],
      'student-portal': en
        ? ['Today’s Schedule', 'Study Plan', 'Open Universities', 'Dhamma Quote']
        : ['สรุปตารางเรียนวันนี้', 'วางแผนอ่านหนังสือ', 'ข่าวมหาวิทยาลัย', 'พุทธสุภาษิต'],
      'university-admission': en
        ? ['Open Universities', 'Portfolio Tips', 'Student Portal', 'Alumni Yearbook']
        : ['สรุปมหาลัยที่เปิดรับ', 'เทคนิคทำพอร์ตศึกษาต่อ', 'Student Portal', 'ทำเนียบรุ่น'],
      'donation': en
        ? ['Donation Info', 'Verify Certificate', 'Next Wan Phra', 'Today’s AI News']
        : ['วิธีร่วมทำบุญ', 'ตรวจสอบใบอนุโมทนาบัตร', 'วันพระถัดไป', 'ข่าวรายวันวันนี้']
    };
    return byPage[PAGE] || (en
      ? ['Today’s AI News', 'Open Universities', 'Free Admissions', 'Next Wan Phra']
      : ['ข่าวรายวันวันนี้', 'ข่าวมหาวิทยาลัย', 'สมัครเรียนฟรี', 'วันพระถัดไป']);
  }

  let chatMessagesEl = null;

  function appendChatMessage(role, text, actions = []) {
    if (!chatMessagesEl) return;
    const wrap = document.createElement('div');
    wrap.className = role === 'user' ? 'flex justify-end' : 'flex items-start gap-2';
    const safeHtml = esc(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
    if (role === 'user') {
      wrap.innerHTML = `<div class="sr-msg-user px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed max-w-[85%]">${safeHtml}</div>`;
    } else {
      const actionsHtml = actions.length
        ? `<div class="mt-2.5 flex flex-wrap gap-1.5">${actions.map(a => a.href
          ? `<a href="${esc(a.href)}" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-stone-900 hover:bg-amber-600 text-white text-[11px] font-semibold transition-colors">${esc(a.label)}</a>`
          : `<button type="button" onclick="${a.onClick}" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white hover:bg-stone-900 hover:text-white border border-stone-300 text-stone-800 text-[11px] font-semibold transition-colors">${esc(a.label)}</button>`
        ).join('')}</div>`
        : '';
      wrap.innerHTML = `
        <div class="w-7 h-7 rounded-full overflow-hidden shrink-0 border border-amber-400/40 mt-0.5">${AVATAR_SVG}</div>
        <div class="sr-msg-ai px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed max-w-[85%]">
          <div>${safeHtml}</div>
          ${actionsHtml}
        </div>
      `;
    }
    chatMessagesEl.appendChild(wrap);
    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
  }

  function mountGlobalWidget() {
    if (document.getElementById('sr-fab-btn')) return;
    injectStyles();
    const en = getLang() === 'en';

    // Floating Button
    const fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'sr-fab-btn';
    fab.className = 'sr-fab';
    fab.setAttribute('aria-label', 'สามเณรอาร์ AI');
    fab.innerHTML = `
      <span class="sr-fab-avatar">${AVATAR_SVG}</span>
      <span class="text-left leading-tight pr-1">
        <span class="block font-display text-xs font-semibold text-white">${en ? 'Samanera R' : 'น้องเณรอาร์'}</span>
        <span class="block text-[10px] text-amber-300 font-medium">${en ? 'AI Assistant' : 'AI ดูแลทั้งระบบ'}</span>
      </span>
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
          <div class="w-9 h-9 rounded-full overflow-hidden border border-amber-300/40 shrink-0">${AVATAR_SVG}</div>
          <div class="min-w-0">
            <p class="font-display font-semibold text-sm text-white leading-tight truncate">${en ? 'Samanera R • School AI' : 'สามเณรอาร์ • AI ประจำโรงเรียน'}</p>
            <p class="text-[10px] text-emerald-300 flex items-center gap-1 mt-0.5"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> ${en ? 'Covering all pages & live updates' : 'ดูแลครบทุกหน้า • อัปเดตข่าวอัตโนมัติ'}</p>
          </div>
        </div>
        <button type="button" id="sr-close-btn" class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 transition-colors" aria-label="Close">✕</button>
      </div>

      <div id="sr-quick-chips" class="px-3.5 py-2.5 bg-[#faf9f6] border-b border-stone-200/80 flex gap-1.5 overflow-x-auto no-scrollbar shrink-0"></div>

      <div id="sr-messages" class="flex-1 overflow-y-auto p-4 space-y-3 bg-white"></div>

      <form id="sr-chat-form" class="p-3 border-t border-stone-200/80 bg-[#faf9f6] flex items-center gap-2 shrink-0">
        <input id="sr-chat-input" type="text" autocomplete="off" class="flex-1 bg-white border border-stone-300/80 focus:border-stone-900 rounded-full px-4 py-2 text-[16px] sm:text-xs text-stone-900 outline-none" placeholder="${en ? 'Ask Samanera R anything...' : 'พิมพ์ถามน้องเณรอาร์ได้เลย...'}">
        <button type="submit" class="w-9 h-9 rounded-full bg-stone-900 hover:bg-amber-600 text-white flex items-center justify-center shrink-0 transition-colors" aria-label="Send">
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
      <div class="relative z-10 w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white rounded-[2rem] border border-stone-200 shadow-2xl p-6 sm:p-8">
        <button type="button" onclick="window.SamaneraR.closeDailyNewsModal()" class="absolute top-4 right-4 w-9 h-9 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center">✕</button>
        <div id="sr-daily-modal-body"></div>
      </div>
    `;
    document.body.appendChild(modal);

    chatMessagesEl = document.getElementById('sr-messages');
    document.getElementById('sr-close-btn').onclick = () => window.SamaneraR.closeChat();

    renderQuickChips();
    const greeting = generateSmartReply('');
    appendChatMessage('ai', greeting.text, greeting.actions);

    document.getElementById('sr-chat-form').addEventListener('submit', e => {
      e.preventDefault();
      const inp = document.getElementById('sr-chat-input');
      const val = (inp.value || '').trim();
      if (!val) return;
      inp.value = '';
      window.SamaneraR.sendUserMessage(val);
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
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
    sendUserMessage(text) {
      appendChatMessage('user', text);
      setTimeout(() => {
        const res = generateSmartReply(text);
        appendChatMessage('ai', res.text, res.actions || []);
      }, 220);
    },
    askQuick(text) {
      this.openChat();
      this.sendUserMessage(text);
    },
    nextDailyNews() {
      dailyVariationOffset += 1;
      renderHomepageHub();
      renderStudentPortalCard();
    },
    openDailyNewsModal() {
      const art = activeDailyArticle || buildDailyNewsArticle(dailyVariationOffset);
      const en = getLang() === 'en';
      const body = document.getElementById('sr-daily-modal-body');
      if (!body) return;
      body.innerHTML = `
        <div class="flex items-center gap-3 mb-4 pr-8">
          <div class="w-11 h-11 rounded-2xl overflow-hidden border border-amber-400/40 shrink-0">${AVATAR_SVG}</div>
          <div>
            <p class="font-num text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-700">${esc(art.cat)} • ${esc(art.edition)}</p>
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
          <button type="button" onclick="window.SamaneraR.nextDailyNews(); window.SamaneraR.openDailyNewsModal();" class="px-4 py-2.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold transition-colors">
            ↻ ${en ? 'Generate Another Story' : 'ให้น้องเณรอาร์เขียนเรื่องถัดไป'}
          </button>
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
    }
  };

  // Watch for TH/EN language switches on <html lang="...">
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
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
