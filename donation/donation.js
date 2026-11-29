(async () => {
  const C = window.DonationCommon;
  const db = C.db;
  let dashboard = { periods: {}, latest: [] };
  let activePeriod = 'all';
  let nikornAutoTimer = null;

  function isEn() {
    return window.WNW_DONATION_LANG === 'en';
  }

  function nikornImageUrl(x) {
    const raw = String(x?.image_url || '').trim();
    const m = raw.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || raw.match(/[?&]id=([a-zA-Z0-9_-]+)/) || raw.match(/\/thumbnail\?id=([a-zA-Z0-9_-]+)/);
    return m?.[1] ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(m[1])}&sz=w1600` : raw;
  }

  const periodLabels = {
    th: { today: 'วันนี้', month: 'เดือนนี้', year: 'ปีนี้', all: 'ทั้งหมด' },
    en: { today: 'Today', month: 'This Month', year: 'This Year', all: 'All Time' }
  };

  function renderPeriod() {
    const stats = dashboard?.periods?.[activePeriod] || {};
    const en = isEn();
    const label = (en ? periodLabels.en : periodLabels.th)[activePeriod] || (en ? 'All Time' : 'ทั้งหมด');

    const amtEl = document.getElementById('stat-amount');
    const donorsEl = document.getElementById('stat-donors');
    const countEl = document.getElementById('stat-count');
    if (amtEl) amtEl.textContent = en
      ? `${new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(stats.totalAmount || 0))} THB`
      : C.formatTHB(stats.totalAmount || 0);
    if (donorsEl) donorsEl.textContent = Number(stats.donorCount || 0).toLocaleString(en ? 'en-US' : 'th-TH') + (en ? ' donors' : ' คน');
    if (countEl) countEl.textContent = Number(stats.donationCount || 0).toLocaleString(en ? 'en-US' : 'th-TH') + (en ? ' records' : ' รายการ');

    const amtLbl = document.getElementById('stat-amount-label');
    const donorsLbl = document.getElementById('stat-donors-label');
    const countLbl = document.getElementById('stat-count-label');
    if (amtLbl) amtLbl.textContent = en ? `Total Donated (${label})` : `ยอดร่วมบุญ${label}`;
    if (donorsLbl) donorsLbl.textContent = en ? `Verified Donors (${label})` : `ผู้บริจาค${label}`;
    if (countLbl) countLbl.textContent = en ? `Transactions (${label})` : `รายการ${label}`;

    document.querySelectorAll('.period-btn').forEach(b => {
      const on = b.dataset.period === activePeriod;
      b.className = `period-btn px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${on ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-600 hover:text-stone-950 hover:bg-stone-100'}`;
    });
  }

  window.onDonationLangChange = () => {
    renderPeriod();
  };

  document.querySelectorAll('.period-btn').forEach(b => b.addEventListener('click', () => {
    activePeriod = b.dataset.period || 'all';
    renderPeriod();
  }));

  function renderNikornGallery(items) {
    const section = document.getElementById('nikorn-gallery-section');
    const track = document.getElementById('nikorn-gallery-track');
    const dots = document.getElementById('nikorn-gallery-dots');
    if (!section || !track || !dots) return;
    if (!items?.length) { section.classList.add('hidden'); return; }
    section.classList.remove('hidden');

    track.innerHTML = items.map(x => `
      <article class="nikorn-slide rounded-[1.5rem] border border-stone-200/80 bg-[#faf9f6] p-3">
        <img src="${C.escapeHtml(nikornImageUrl(x))}" alt="${C.escapeHtml(x.donor_name || 'ผู้ร่วมบุญ')}" loading="lazy">
        <div class="pt-3 px-1">
          <p class="font-display font-semibold text-sm text-stone-900 truncate">${C.escapeHtml(x.donor_name || 'ผู้ไม่ประสงค์ออกนาม')}</p>
          <p class="text-[11px] text-stone-500 mt-0.5 truncate">${x.campaign_name ? C.escapeHtml(x.campaign_name) + ' • ' : ''}${C.formatDateTH(x.generated_at || new Date().toISOString())}</p>
          <p class="font-num mt-2 text-xs font-bold text-amber-800">${x.amount == null ? 'ร่วมอนุโมทนา' : C.formatTHB(x.amount)}</p>
        </div>
      </article>
    `).join('');

    dots.innerHTML = items.map((_, i) => `<button type="button" class="nikorn-dot w-2 h-2 rounded-full transition-all ${i === 0 ? 'bg-stone-900 w-5' : 'bg-stone-300'}" data-index="${i}" aria-label="Slide ${i + 1}"></button>`).join('');

    let current = 0;
    const apply = () => {
      const step = track.children[0]?.getBoundingClientRect().width || 284;
      track.style.transform = `translateX(-${current * (step + 16)}px)`;
      [...dots.children].forEach((d, idx) => {
        d.className = `nikorn-dot h-2 rounded-full transition-all ${idx === current ? 'bg-stone-900 w-5' : 'bg-stone-300 w-2'}`;
      });
    };
    [...dots.children].forEach(d => {
      d.onclick = () => { current = Number(d.dataset.index || 0); apply(); restart(); };
    });
    function restart() {
      if (nikornAutoTimer) clearInterval(nikornAutoTimer);
      nikornAutoTimer = setInterval(() => { current = (current + 1) % items.length; apply(); }, 3400);
    }
    apply();
    restart();
  }

  try { C.applyBranding(await C.loadBranding()); } catch (_) {}
  if (!db) {
    document.getElementById('latest-list').innerHTML = '<div class="p-5 rounded-2xl bg-stone-100 text-stone-600 text-xs text-center">ยังไม่ได้เชื่อมต่อ Supabase</div>';
    lucide.createIcons();
    return;
  }

  try {
    const [settings, dashboardRes, nikornRes] = await Promise.all([
      C.loadDonationSettings(),
      db.rpc('get_donation_dashboard_v2'),
      db.rpc('get_donation_nikorn_gallery', { p_limit: 8 })
    ]);
    if (dashboardRes.error) throw dashboardRes.error;
    dashboard = dashboardRes.data || { periods: {}, latest: [] };
    if (!nikornRes.error) renderNikornGallery(Array.isArray(nikornRes.data) ? nikornRes.data : []);

    if (settings) {
      document.getElementById('campaign-title').textContent = settings.campaign_title || 'ร่วมทำบุญเพื่อการศึกษา';
      document.getElementById('campaign-description').textContent = settings.campaign_description || '';
      if (settings.banner_url) {
        const img = document.getElementById('banner-image');
        img.src = settings.banner_url;
        img.classList.remove('hidden');
        img.onerror = () => img.classList.add('hidden');
      }
      document.getElementById('bank-name').textContent = settings.bank_name || '—';
      document.getElementById('bank-account-name').textContent = settings.bank_account_name || '—';
      document.getElementById('bank-account-no').textContent = settings.bank_account_no || '—';
      if (settings.promptpay) {
        document.getElementById('promptpay').textContent = settings.promptpay;
        document.getElementById('promptpay-row').classList.remove('hidden');
      }
      if (settings.qr_image_url) {
        const img = document.getElementById('qr-image');
        const box = document.getElementById('qr-preview-box');
        if (img) {
          img.src = settings.qr_image_url;
          img.classList.remove('hidden');
          img.onerror = () => { img.classList.add('hidden'); box?.classList.add('hidden'); };
        }
        if (box) box.classList.remove('hidden');
        document.getElementById('qr-empty')?.classList.add('hidden');
      }
      if (settings.donation_note) {
        const note = document.getElementById('donation-note');
        note.textContent = settings.donation_note;
        note.classList.remove('hidden');
      }
    }

    renderPeriod();
    const latest = Array.isArray(dashboard.latest) ? dashboard.latest : [];
    const box = document.getElementById('latest-list');
    if (!latest.length) {
      box.innerHTML = '<div class="rounded-2xl bg-[#f6f5f1] border border-stone-200/70 p-8 text-center text-xs text-stone-400">ยังไม่มีรายนามผู้ร่วมบุญที่ยืนยันแล้ว</div>';
    } else {
      box.innerHTML = latest.map((x, i) => `
        <div class="flex items-center gap-3 rounded-2xl border border-stone-200/70 bg-[#faf9f6] hover:bg-white hover:border-stone-300 p-3.5 transition-colors">
          <div class="font-num w-9 h-9 rounded-xl bg-stone-900 text-amber-300 flex items-center justify-center text-xs font-bold shrink-0">${i + 1}</div>
          <div class="min-w-0 flex-1">
            <p class="font-display font-semibold text-sm text-stone-900 truncate">${C.escapeHtml(x.name || 'ผู้ไม่ประสงค์ออกนาม')}</p>
            <p class="text-[11px] text-stone-500 mt-0.5 truncate">${C.formatDateTH(x.date)}${x.campaignName ? ' • ' + C.escapeHtml(x.campaignName) : ''}</p>
          </div>
          <p class="font-num text-xs sm:text-sm font-bold text-amber-800 shrink-0">${x.amount == null ? 'ร่วมอนุโมทนา' : C.formatTHB(x.amount)}</p>
        </div>
      `).join('');
    }
  } catch (err) {
    console.error(err);
    document.getElementById('latest-list').innerHTML = `<div class="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">โหลดระบบบริจาคไม่สำเร็จ: ${C.escapeHtml(err.message || err)}<br><span class="opacity-75">กรุณาตรวจว่าได้รัน Donation V15 SQL แล้ว</span></div>`;
  }
  lucide.createIcons();
})();
