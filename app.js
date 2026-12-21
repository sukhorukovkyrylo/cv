/* Academic CV Renderer — reads data strictly from cv.json */

const DATA_URL = './cv.json';

const state = {
  lang: window.location.hash === '#en' ? 'en' : (window.location.hash === '#ua' ? 'ua' : (localStorage.getItem('cv_lang') || 'ua')),
  theme: localStorage.getItem('cv_theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  awardFilter: 'all',
  awardQuery: '',
  data: null
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function copyText(text) {
  navigator.clipboard.writeText(text).then(() => {
    const label = state.data?.[state.lang]?.ui?.copied || 'Copied';
    showToast(`${label}: ${text}`);
  });
}

function setLanguage(lang) {
  state.lang = lang;
  document.documentElement.lang = lang === 'ua' ? 'uk' : 'en';
  localStorage.setItem('cv_lang', lang);
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });
  if (state.data) {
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

function renderCV() {
  if (!state.data) return;

  const langData = state.data[state.lang];
  const meta = state.data.meta;
  const ui = langData.ui;

  document.title = `${langData.profile.name} — Academic CV`;
  document.getElementById('topbarName').textContent = langData.profile.name;
  document.getElementById('themeLabel').textContent = ui.themeBtn;
  document.getElementById('printLabel').textContent = ui.printBtn;

  const q = state.awardQuery.trim().toLowerCase();
  const filteredAwards = langData.awards.filter(item => {
    const matchesCat = state.awardFilter === 'all' || item.category === state.awardFilter;
    const matchesQ =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      item.period.toLowerCase().includes(q);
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
      ? `<a class="contact-chip" href="https://t.me/${escapeHtml(meta.telegram.replace('@', ''))}" target="_blank" rel="noopener">✈️ @${escapeHtml(meta.telegram.replace('@', ''))}</a>`
      : '',
    meta.github
      ? `<a class="contact-chip" href="${escapeHtml(meta.github)}" target="_blank" rel="noopener">💻 GitHub</a>`
      : '',
    meta.codeforces
      ? `<a class="contact-chip" href="${escapeHtml(meta.codeforces)}" target="_blank" rel="noopener">📊 Codeforces</a>`
      : '',
    meta.linkedin
      ? `<a class="contact-chip" href="${escapeHtml(meta.linkedin)}" target="_blank" rel="noopener">🔗 LinkedIn</a>`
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
            edu => `
          <div class="entry-item">
            <div class="entry-top">
              <div>
                <span class="entry-title">${escapeHtml(edu.institution)}</span>
                <span class="entry-org"> — ${escapeHtml(edu.degree)}</span>
              </div>
              <span class="entry-date">${escapeHtml(edu.period)}</span>
            </div>
            ${edu.details ? `<div class="entry-desc">${escapeHtml(edu.details)}</div>` : ''}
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
            sch => `
          <div class="entry-item">
            <div class="entry-top">
              <span class="entry-title">${escapeHtml(sch.title)}</span>
              <span class="entry-date">${escapeHtml(sch.period)}</span>
            </div>
            <div class="entry-desc">${escapeHtml(sch.description)}</div>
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
        ${filteredAwards
          .map(
            aw => `
          <div class="award-row">
            <div class="award-main">
              <div class="award-title-line">
                <span class="entry-title">${escapeHtml(aw.title)}</span>
                ${aw.badge ? `<span class="medal-badge medal-${escapeHtml(aw.badgeType || 'honor')}">${escapeHtml(aw.badge)}</span>` : ''}
              </div>
              ${aw.subtitle ? `<div class="award-sub">${escapeHtml(aw.subtitle)}</div>` : ''}
            </div>
            <span class="entry-date">${escapeHtml(aw.period)}</span>
          </div>
        `
          )
          .join('')}
      </div>
    </section>

    <section class="cv-section">
      <div class="section-header">
        <h2 class="section-title">${escapeHtml(ui.experience)}</h2>
      </div>
      <div class="entry-list">
        ${langData.experience
          .map(
            exp => `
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
            proj => `
          <div class="entry-item">
            <div class="entry-top">
              <div>
                <span class="entry-title">${escapeHtml(proj.name)}</span>
                ${proj.tech ? `<span class="entry-org"> — ${escapeHtml(proj.tech)}</span>` : ''}
              </div>
              ${proj.link ? `<a class="entry-date" href="${escapeHtml(proj.link)}" target="_blank" rel="noopener">GitHub ↗</a>` : ''}
            </div>
            <div class="entry-desc">${escapeHtml(proj.description)}</div>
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
  `;

  document.querySelectorAll('#cvRoot [data-copy]').forEach(btn => {
    btn.addEventListener('click', () => copyText(btn.dataset.copy));
  });

  document.querySelectorAll('#cvRoot [data-filter]').forEach(btn => {
    btn.addEventListener('click', () => setAwardFilter(btn.dataset.filter));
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
