/* Academic CV Renderer — reads data strictly from cv.json, supports proof previews in src/ */

const DATA_URL = './cv.json';

const state = {
  lang: window.location.hash === '#en' ? 'en' : (window.location.hash === '#ua' ? 'ua' : (localStorage.getItem('cv_lang') || 'ua')),
  theme: localStorage.getItem('cv_theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  awardFilter: 'all',
  awardQuery: '',
  data: null,
  proofGroups: {},
  modal: {
    groupKey: null,
    index: 0,
    lastFocused: null
  }
};

const ICONS = {
  pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="15" x2="15" y2="15"/></svg>',
  image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
  request: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>'
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeAssetUrl(rawUrl) {
  const url = String(rawUrl ?? '').trim();
  if (!url) return '';
  if (/^(https?:|mailto:)/i.test(url)) return url;
  if (/^(javascript|data|vbscript):/i.test(url)) return '';
  return encodeURI(url);
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function fallbackCopy(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch (e) {
    ok = false;
  }
  document.body.removeChild(area);
  return ok;
}

function copyText(text) {
  const ui = state.data?.[state.lang]?.ui || {};
  const onSuccess = () => showToast(`${ui.copied || 'Copied'}: ${text}`);
  const onFail = () => showToast(ui.copyFail || 'Copy unavailable');

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(onSuccess).catch(() => {
      fallbackCopy(text) ? onSuccess() : onFail();
    });
  } else {
    fallbackCopy(text) ? onSuccess() : onFail();
  }
}

function setLanguage(lang) {
  state.lang = lang;
  document.documentElement.lang = lang === 'ua' ? 'uk' : 'en';
  localStorage.setItem('cv_lang', lang);
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });
  if (state.data) {
    closeProofModal(false);
    renderCV();
  }
}

function toggleTheme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', state.theme);
  localStorage.setItem('cv_theme', state.theme);
}

function setAwardFilter(cat) {
  state.awardFilter = cat;
  renderCV();
}

function setAwardQuery(val) {
  state.awardQuery = val;
  renderCV();
  const input = document.getElementById('awardSearchInput');
  if (input) {
    input.focus();
    input.setSelectionRange(val.length, val.length);
  }
}

function renderProofChips(proofs, groupKey) {
  if (!Array.isArray(proofs) || proofs.length === 0) return '';

  const previewable = [];
  const previewIndexByRawIndex = {};
  proofs.forEach((p, idx) => {
    if (p.type === 'image' || p.type === 'pdf') {
      previewIndexByRawIndex[idx] = previewable.length;
      previewable.push(p);
    }
  });
  if (previewable.length > 0) {
    state.proofGroups[groupKey] = previewable;
  }

  const email = state.data?.meta?.emailPrimary || '';
  const ui = state.data?.[state.lang]?.ui || {};
  const prefix = ui.requestSubjectPrefix || 'CV Verification Document Request';

  const chips = proofs
    .map((p, idx) => {
      const label = escapeHtml(p.label || 'Proof');
      const icon = ICONS[p.type] || ICONS.link;

      if (p.type === 'request') {
        const subject = encodeURIComponent(`${prefix}: ${p.subject || p.label || ''}`);
        const href = email ? `mailto:${encodeURIComponent(email)}?subject=${subject}` : '#';
        return `<a class="proof-chip proof-chip-request" href="${escapeHtml(href)}">${icon}<span>${label}</span></a>`;
      }

      if (p.type === 'link') {
        const href = safeAssetUrl(p.url);
        if (!href) return '';
        return `<a class="proof-chip" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${icon}<span>${label}</span></a>`;
      }

      if (p.type === 'image' || p.type === 'pdf') {
        const previewIdx = previewIndexByRawIndex[idx];
        return `<button type="button" class="proof-chip" data-proof-group="${escapeHtml(groupKey)}" data-proof-index="${previewIdx}">${icon}<span>${label}</span></button>`;
      }

      return '';
    })
    .filter(Boolean)
    .join('');

  return chips ? `<div class="proof-list no-print">${chips}</div>` : '';
}

function renderModalItem() {
  const { groupKey, index } = state.modal;
  const items = state.proofGroups[groupKey];
  if (!items || !items[index]) return;

  const item = items[index];
  const ui = state.data?.[state.lang]?.ui || {};
  const url = safeAssetUrl(item.url);

  const titleEl = document.getElementById('proofModalTitle');
  const counterEl = document.getElementById('proofModalCounter');
  const bodyEl = document.getElementById('proofModalBody');
  const captionEl = document.getElementById('proofModalCaption');
  const openBtn = document.getElementById('proofOpenBtn');
  const downloadBtn = document.getElementById('proofDownloadBtn');
  const prevBtn = document.getElementById('proofPrevBtn');
  const nextBtn = document.getElementById('proofNextBtn');

  titleEl.textContent = item.label || 'Proof';
  document.getElementById('proofOpenLabel').textContent = ui.openNewTab || 'Open';
  document.getElementById('proofDownloadLabel').textContent = ui.download || 'Download';
  document.getElementById('proofPrevLabel').textContent = ui.prev || 'Previous';
  document.getElementById('proofNextLabel').textContent = ui.next || 'Next';
  document.getElementById('proofCloseBtn').setAttribute('aria-label', ui.close || 'Close');

  if (items.length > 1) {
    counterEl.textContent = `${index + 1} / ${items.length}`;
    counterEl.hidden = false;
    prevBtn.hidden = false;
    nextBtn.hidden = false;
    prevBtn.disabled = index === 0;
    nextBtn.disabled = index === items.length - 1;
  } else {
    counterEl.hidden = true;
    prevBtn.hidden = true;
    nextBtn.hidden = true;
  }

  openBtn.href = url;
  downloadBtn.href = url;
  const rawFilename = String(item.url || '').split('/').pop() || 'proof';
  downloadBtn.setAttribute('download', rawFilename);

  if (item.type === 'pdf') {
    bodyEl.innerHTML = `
      <iframe class="proof-preview-pdf" src="${escapeHtml(url)}" title="${escapeHtml(item.label || 'PDF proof')}" loading="lazy"></iframe>
      <p class="pdf-mobile-hint">${escapeHtml(ui.pdfMobileHint || '')}</p>
    `;
  } else {
    bodyEl.innerHTML = `
      <img class="proof-preview-img" src="${escapeHtml(url)}" alt="${escapeHtml(item.caption || item.label || 'Proof image')}" loading="lazy" />
    `;
  }

  captionEl.textContent = item.caption || '';
}

function openProofModal(groupKey, index, triggerEl) {
  const items = state.proofGroups[groupKey];
  if (!items || !items[index]) return;

  state.modal.groupKey = groupKey;
  state.modal.index = index;
  state.modal.lastFocused = triggerEl || document.activeElement;

  renderModalItem();

  const modal = document.getElementById('proofModal');
  modal.hidden = false;
  document.body.classList.add('modal-open');
  document.getElementById('proofCloseBtn').focus();
}

function closeProofModal(restoreFocus = true) {
  const modal = document.getElementById('proofModal');
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.body.classList.remove('modal-open');
  document.getElementById('proofModalBody').innerHTML = '';
  if (restoreFocus && state.modal.lastFocused && typeof state.modal.lastFocused.focus === 'function') {
    state.modal.lastFocused.focus();
  }
  state.modal.groupKey = null;
  state.modal.index = 0;
  state.modal.lastFocused = null;
}

function stepProofModal(delta) {
  const items = state.proofGroups[state.modal.groupKey];
  if (!items) return;
  const next = state.modal.index + delta;
  if (next < 0 || next >= items.length) return;
  state.modal.index = next;
  renderModalItem();
}

function renderCV() {
  if (!state.data) return;

  state.proofGroups = {};
  const langData = state.data[state.lang];
  const meta = state.data.meta;
  const ui = langData.ui;

  document.title = `${langData.profile.name} — Academic CV`;
  document.getElementById('topbarName').textContent = langData.profile.name;
  document.getElementById('themeLabel').textContent = ui.themeBtn;
  document.getElementById('printLabel').textContent = ui.printBtn;

  const q = state.awardQuery.trim().toLowerCase();
  const filteredAwards = langData.awards
    .map((item, rawIdx) => ({ item, rawIdx }))
    .filter(({ item }) => {
      const matchesCat = state.awardFilter === 'all' || item.category === state.awardFilter;
      const hay = `${item.title || ''} ${item.subtitle || ''} ${item.period || ''}`.toLowerCase();
      const matchesQ = !q || hay.includes(q);
      return matchesCat && matchesQ;
    });

  const contactChips = [
    meta.emailPrimary
      ? `<button type="button" class="contact-chip" data-copy="${escapeHtml(meta.emailPrimary)}" title="Click to copy">✉️ ${escapeHtml(meta.emailPrimary)}</button>`
      : '',
    meta.emailSecondary
      ? `<button type="button" class="contact-chip" data-copy="${escapeHtml(meta.emailSecondary)}" title="Click to copy">📧 ${escapeHtml(meta.emailSecondary)}</button>`
      : '',
    meta.phone
      ? `<button type="button" class="contact-chip" data-copy="${escapeHtml(meta.phone)}" title="Click to copy">📞 ${escapeHtml(meta.phone)}</button>`
      : '',
    meta.telegram
      ? `<a class="contact-chip" href="https://t.me/${escapeHtml(meta.telegram.replace('@', ''))}" target="_blank" rel="noopener noreferrer">✈️ @${escapeHtml(meta.telegram.replace('@', ''))}</a>`
      : '',
    meta.github
      ? `<a class="contact-chip" href="${escapeHtml(meta.github)}" target="_blank" rel="noopener noreferrer">💻 GitHub</a>`
      : '',
    meta.codeforces
      ? `<a class="contact-chip" href="${escapeHtml(meta.codeforces)}" target="_blank" rel="noopener noreferrer">📊 Codeforces</a>`
      : '',
    meta.linkedin
      ? `<a class="contact-chip" href="${escapeHtml(meta.linkedin)}" target="_blank" rel="noopener noreferrer">🔗 LinkedIn</a>`
      : ''
  ]
    .filter(Boolean)
    .join('');

  document.getElementById('cvRoot').innerHTML = `
    <header class="cv-header">
      <h1 class="cv-name">${escapeHtml(langData.profile.name)}</h1>
      <div class="cv-subtitle">${escapeHtml(langData.profile.headline)}</div>
      <div class="cv-location">📍 ${escapeHtml(langData.profile.location)}</div>
      <div class="contact-grid">${contactChips}</div>
    </header>

    <section class="cv-section">
      <div class="section-header">
        <h2 class="section-title">${escapeHtml(ui.interests)}</h2>
      </div>
      <div class="interests-list">
        ${langData.interests.map(i => `<span class="pill">${escapeHtml(i)}</span>`).join('')}
      </div>
    </section>

    <section class="cv-section">
      <div class="section-header">
        <h2 class="section-title">${escapeHtml(ui.education)}</h2>
      </div>
      <div class="entry-list">
        ${langData.education
          .map(
            (edu, idx) => `
          <div class="entry-item">
            <div class="entry-top">
              <div>
                <span class="entry-title">${escapeHtml(edu.institution)}</span>
                <span class="entry-org"> — ${escapeHtml(edu.degree)}</span>
              </div>
              <span class="entry-date">${escapeHtml(edu.period)}</span>
            </div>
            ${edu.details ? `<div class="entry-desc">${escapeHtml(edu.details)}</div>` : ''}
            ${renderProofChips(edu.proofs, `edu-${idx}`)}
          </div>
        `
          )
          .join('')}
      </div>
    </section>

    <section class="cv-section">
      <div class="section-header">
        <h2 class="section-title">${escapeHtml(ui.scholarships)}</h2>
      </div>
      <div class="entry-list">
        ${langData.scholarships
          .map(
            (sch, idx) => `
          <div class="entry-item">
            <div class="entry-top">
              <span class="entry-title">${escapeHtml(sch.title)}</span>
              <span class="entry-date">${escapeHtml(sch.period)}</span>
            </div>
            <div class="entry-desc">${escapeHtml(sch.description)}</div>
            ${renderProofChips(sch.proofs, `sch-${idx}`)}
          </div>
        `
          )
          .join('')}
      </div>
    </section>

    <section class="cv-section">
      <div class="section-header">
        <h2 class="section-title">${escapeHtml(ui.awards)}</h2>
        <div class="filter-controls no-print">
          <button type="button" class="filter-pill ${state.awardFilter === 'all' ? 'active' : ''}" data-filter="all">${escapeHtml(ui.filterAll)}</button>
          <button type="button" class="filter-pill ${state.awardFilter === 'icpc' ? 'active' : ''}" data-filter="icpc">${escapeHtml(ui.filterIcpc)}</button>
          <button type="button" class="filter-pill ${state.awardFilter === 'olympiad' ? 'active' : ''}" data-filter="olympiad">${escapeHtml(ui.filterOlympiad)}</button>
          <input type="search" id="awardSearchInput" class="search-input" placeholder="${escapeHtml(ui.searchPlaceholder)}" value="${escapeHtml(state.awardQuery)}" />
        </div>
      </div>
      <div class="entry-list">
        ${
          filteredAwards.length
            ? filteredAwards
                .map(
                  ({ item: aw, rawIdx }) => `
          <div class="award-row">
            <div class="award-main">
              <div class="award-title-line">
                <span class="entry-title">${escapeHtml(aw.title)}</span>
                ${aw.badge ? `<span class="medal-badge medal-${escapeHtml(aw.badgeType || 'honor')}">${escapeHtml(aw.badge)}</span>` : ''}
              </div>
              ${aw.subtitle ? `<div class="award-sub">${escapeHtml(aw.subtitle)}</div>` : ''}
              ${renderProofChips(aw.proofs, `aw-${rawIdx}`)}
            </div>
            <span class="entry-date">${escapeHtml(aw.period)}</span>
          </div>
        `
                )
                .join('')
            : `<p class="empty-state">${escapeHtml(ui.noMatches || 'No awards match.')}</p>`
        }
      </div>
    </section>

    <section class="cv-section">
      <div class="section-header">
        <h2 class="section-title">${escapeHtml(ui.experience)}</h2>
      </div>
      <div class="entry-list">
        ${langData.experience
          .map(
            (exp, idx) => `
          <div class="entry-item">
            <div class="entry-top">
              <div>
                <span class="entry-title">${escapeHtml(exp.role)}</span>
                <span class="entry-org"> | ${escapeHtml(exp.organization)}</span>
              </div>
              <span class="entry-date">${escapeHtml(exp.period)}</span>
            </div>
            ${
              exp.bullets && exp.bullets.length
                ? `<ul class="entry-bullets">${exp.bullets.map(b => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
                : ''
            }
            ${renderProofChips(exp.proofs, `exp-${idx}`)}
          </div>
        `
          )
          .join('')}
      </div>
    </section>

    ${
      langData.projects && langData.projects.length
        ? `
    <section class="cv-section">
      <div class="section-header">
        <h2 class="section-title">${escapeHtml(ui.projects)}</h2>
      </div>
      <div class="entry-list">
        ${langData.projects
          .map(
            (proj, idx) => `
          <div class="entry-item">
            <div class="entry-top">
              <div>
                <span class="entry-title">${escapeHtml(proj.name)}</span>
                ${proj.tech ? `<span class="entry-org"> — ${escapeHtml(proj.tech)}</span>` : ''}
              </div>
              ${proj.link ? `<a class="entry-date" href="${escapeHtml(proj.link)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>` : ''}
            </div>
            <div class="entry-desc">${escapeHtml(proj.description)}</div>
            ${renderProofChips(proj.proofs, `proj-${idx}`)}
          </div>
        `
          )
          .join('')}
      </div>
    </section>`
        : ''
    }

    <section class="cv-section">
      <div class="section-header">
        <h2 class="section-title">${escapeHtml(ui.skills)}</h2>
      </div>
      <div class="skills-grid">
        ${langData.skills
          .map(
            sk => `
          <div class="skill-card">
            <div class="skill-cat">${escapeHtml(sk.category)}</div>
            <div class="skill-items">${escapeHtml(sk.items)}</div>
          </div>
        `
          )
          .join('')}
      </div>
    </section>

    ${ui.proofFooter ? `<footer class="cv-footer-note">${escapeHtml(ui.proofFooter)}</footer>` : ''}
  `;

  document.querySelectorAll('#cvRoot [data-copy]').forEach(btn => {
    btn.addEventListener('click', () => copyText(btn.dataset.copy));
  });

  document.querySelectorAll('#cvRoot [data-filter]').forEach(btn => {
    btn.addEventListener('click', () => setAwardFilter(btn.dataset.filter));
  });

  document.querySelectorAll('#cvRoot [data-proof-group]').forEach(btn => {
    btn.addEventListener('click', () => {
      openProofModal(btn.dataset.proofGroup, Number(btn.dataset.proofIndex), btn);
    });
  });

  const searchInput = document.getElementById('awardSearchInput');
  if (searchInput) {
    searchInput.addEventListener('input', e => setAwardQuery(e.target.value));
  }
}

function downloadVCard() {
  if (!state.data) return;
  const m = state.data.meta;
  const p = state.data.en.profile;
  const vcard = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${p.name}`,
    'N:Sukhorukov;Kyrylo;;;',
    'ORG:Kyiv School of Economics (KSE)',
    'TITLE:B.Sc. Software Engineering Student',
    `TEL;TYPE=CELL:${m.phone}`,
    `EMAIL;TYPE=INTERNET,WORK:${m.emailPrimary}`,
    `EMAIL;TYPE=INTERNET,HOME:${m.emailSecondary}`,
    m.github ? `URL:${m.github}` : '',
    m.codeforces ? `URL:${m.codeforces}` : '',
    'END:VCARD'
  ]
    .filter(Boolean)
    .join('\r\n');

  const blob = new Blob([vcard], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Kyrylo_Sukhorukov.vcf';
  a.click();
  URL.revokeObjectURL(url);
}

function renderLoadError() {
  const isEn = state.lang === 'en';
  const title = isEn ? 'Failed to load cv.json' : 'Не вдалося завантажити cv.json';
  const body = isEn
    ? 'Make sure cv.json is placed next to index.html and served over HTTP (not opened directly via file://).'
    : 'Переконайтеся, що файл cv.json знаходиться поруч з index.html і сторінка відкрита через HTTP-сервер (а не file://).';
  document.getElementById('cvRoot').innerHTML = `
    <div class="load-error">
      <h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(body)}</p>
    </div>
  `;
}

function initModalEvents() {
  const modal = document.getElementById('proofModal');
  document.getElementById('proofCloseBtn').addEventListener('click', () => closeProofModal(true));
  document.getElementById('proofPrevBtn').addEventListener('click', () => stepProofModal(-1));
  document.getElementById('proofNextBtn').addEventListener('click', () => stepProofModal(1));

  modal.addEventListener('click', e => {
    if (e.target === modal) closeProofModal(true);
  });

  document.addEventListener('keydown', e => {
    if (modal.hidden) return;
    if (e.key === 'Escape') closeProofModal(true);
    else if (e.key === 'ArrowLeft') stepProofModal(-1);
    else if (e.key === 'ArrowRight') stepProofModal(1);
  });
}

async function init() {
  document.documentElement.setAttribute('data-theme', state.theme);
  document.documentElement.lang = state.lang === 'ua' ? 'uk' : 'en';
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === state.lang);
    btn.addEventListener('click', () => setLanguage(btn.dataset.lang));
  });

  document.getElementById('themeBtn').addEventListener('click', toggleTheme);
  document.getElementById('vcardBtn').addEventListener('click', downloadVCard);
  document.getElementById('printBtn').addEventListener('click', () => window.print());

  initModalEvents();

  window.addEventListener('hashchange', () => {
    if (window.location.hash === '#en') setLanguage('en');
    else if (window.location.hash === '#ua') setLanguage('ua');
  });

  try {
    const response = await fetch(DATA_URL, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    state.data = await response.json();
    renderCV();
  } catch (err) {
    renderLoadError();
  }
}

document.addEventListener('DOMContentLoaded', init);
