/* ==========================================================================
   WNW Unified Admin Suite Switcher Bar
   Provides 1-click navigation across all 6 School Manager Dashboards
   ========================================================================== */

(() => {
  if (window.__WNW_ADMIN_SHELL__) return;
  window.__WNW_ADMIN_SHELL__ = true;

  const script = document.currentScript || [...document.scripts].find(s => /wnw-admin-shell\.js/i.test(s.src || ''));
  const base = (script?.dataset?.base || '../..').replace(/\/+$/, '');
  const p = location.pathname.replace(/\\/g, '/').toLowerCase();

  let current = 'website';
  if (p.includes('/admission/manager/')) current = 'admission';
  else if (p.includes('/alumni/manager/')) current = 'alumni';
  else if (p.includes('/donation/manager/')) current = 'donation';
  else if (p.includes('/student-portal/manager/')) current = 'student';
  else if (p.includes('/university-admission/manager/')) current = 'university';

  const items = [
    { key: 'website', label: 'Website', href: `${base}/manager/index.html` },
    { key: 'admission', label: 'Admission', href: `${base}/admission/manager/index.html` },
    { key: 'alumni', label: 'Alumni', href: `${base}/alumni/manager/index.html` },
    { key: 'donation', label: 'Donation', href: `${base}/donation/manager/index.html` },
    { key: 'student', label: 'Student Portal', href: `${base}/student-portal/manager/index.html` },
    { key: 'university', label: 'University', href: `${base}/university-admission/manager/index.html` }
  ];

  function mount() {
    if (document.getElementById('wnw-admin-suite-bar')) return;
    const bar = document.createElement('div');
    bar.id = 'wnw-admin-suite-bar';
    bar.className = 'no-print';
    bar.innerHTML = `
      <div class="wnw-suite-inner">
        <div class="flex items-center gap-3 min-w-0">
          <span style="font-family:'Plus Jakarta Sans',sans-serif;font-size:10px;font-weight:800;letter-spacing:0.18em;color:#f5c66c;white-space:nowrap;">WNW ADMIN SUITE</span>
          <nav class="wnw-suite-links" aria-label="Admin Suite Switcher">
            ${items.map(it => `<a href="${it.href}" class="wnw-suite-pill${it.key === current ? ' is-current' : ''}">${it.label}</a>`).join('')}
          </nav>
        </div>
        <a href="${base}/index.html" target="_blank" rel="noopener" class="wnw-suite-pill" style="border:1px solid rgba(255,255,255,0.16);color:#ffffff;">หน้าเว็บไซต์จริง ↗</a>
      </div>
    `;
    document.body.insertBefore(bar, document.body.firstChild);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
