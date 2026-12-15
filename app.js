/* ==========================================================================
   Academic CV Renderer & Generator Engine (app.js)
   Loads data from cv.json, renders interactive CV, and exports updated cv.json
   ========================================================================== */

const DATA_URL = './cv.json';
const DRAFT_STORAGE_KEY = 'kyrylo_cv_draft_v1';

const state = {
  lang: window.location.hash === '#en' ? 'en' : (localStorage.getItem('cv_lang') || 'ua'),
  theme: localStorage.getItem('cv_theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  awardFilter: 'all',
  awardQuery: '',
  isDraft: false,
  baseData: null,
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

function persistDraft() {
  state.isDraft = true;
  updateSourceIndicator();
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(state.data));
  } catch (e) {}
}

function updateSourceIndicator() {
  const dot = document.getElementById('statusDot');
  const tag = document.getElementById('sourceTag');
  if (!state.data) return;
  const baseTag = state.data[state.lang].ui.sourceTag || 'cv.json';
  if (state.isDraft) {
    dot.classList.add('draft');
    tag.textContent = `${baseTag} (draft)`;
  } else {
    dot.classList.remove('draft');
    tag.textContent = baseTag;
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
    renderCV();
    if (document.getElementById('editorBackdrop').classList.contains('open')) {
      renderEditor();
    }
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

/* ==========================================================================
   Main CV Renderer
   ========================================================================== */
function renderCV() {
  if (!state.data) return;

  const langData = state.data[state.lang];
  const meta = state.data.meta;
  const ui = langData.ui;

  updateSourceIndicator();
  document.title = `${langData.profile.name} — Academic CV`;
  document.getElementById('themeLabel').textContent = ui.themeBtn;
  document.getElementById('printLabel').textContent = ui.printBtn;
  document.getElementById('editLabel').textContent = ui.editBtn;
  document.getElementById('drawerTitle').textContent = ui.drawerTitle;
  document.getElementById('drawerSubtitle').textContent = ui.drawerSubtitle;
  document.getElementById('downloadJsonLabel').textContent = ui.downloadJson;
  document.getElementById('cvFooter').textContent = ui.footerNote;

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

  // Bind dynamic events inside #cvRoot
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

/* ==========================================================================
   vCard Export
   ========================================================================== */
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

/* ==========================================================================
   Pure CV Generator / Editor Drawer
   ========================================================================== */
function openEditor() {
  if (!state.data) return;
  renderEditor();
  document.getElementById('editorBackdrop').classList.add('open');
}

function closeEditor() {
  document.getElementById('editorBackdrop').classList.remove('open');
}

function updateMeta(key, val) {
  state.data.meta[key] = val;
  persistDraft();
  renderCV();
}

function updateProfile(key, val) {
  state.data[state.lang].profile[key] = val;
  persistDraft();
  renderCV();
}

function updateInterests(val) {
  state.data[state.lang].interests = val
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  persistDraft();
  renderCV();
}

function updateArrayItem(section, idx, field, val) {
  if (section === 'experience' && field === 'bullets') {
    state.data[state.lang][section][idx][field] = val
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);
  } else {
    state.data[state.lang][section][idx][field] = val;
  }
  persistDraft();
  renderCV();
}

function addArrayItem(section) {
  const templates = {
    education: { institution: 'New Institution', degree: 'Degree', period: '2026', details: '' },
    scholarships: { title: 'New Grant / Scholarship', period: '2026', description: '' },
    awards: { title: 'New Olympiad / Award', subtitle: '', period: '2026', badge: 'Prize', badgeType: 'honor', category: 'olympiad' },
    experience: { role: 'Role', organization: 'Organization', period: '2026', bullets: ['Key contribution'] },
    projects: { name: 'Project Name', tech: 'C++ / Python', link: 'https://github.com/sukhorukovkyrylo', description: 'Short summary.' },
    skills: { category: 'Category', items: 'Skill 1, Skill 2' }
  };
  state.data[state.lang][section].unshift(templates[section]);
  persistDraft();
  renderCV();
  renderEditor();
}

function removeArrayItem(section, idx) {
  state.data[state.lang][section].splice(idx, 1);
  persistDraft();
  renderCV();
  renderEditor();
}

function moveArrayItem(section, idx, dir) {
  const arr = state.data[state.lang][section];
  const target = idx + dir;
  if (target < 0 || target >= arr.length) return;
  [arr[idx], arr[target]] = [arr[target], arr[idx]];
  persistDraft();
  renderCV();
  renderEditor();
}

function renderEditor() {
  const m = state.data.meta;
  const d = state.data[state.lang];
  const langLabel = state.lang.toUpperCase();

  document.getElementById('editorBody').innerHTML = `
    <div class="editor-group">
      <div class="editor-group-header">
        <span class="editor-group-title">1. Контакти та посилання (Спільні для UA/EN)</span>
      </div>
      <div class="field-row">
        <div><label class="field-label">Primary Email</label><input class="input" data-meta="emailPrimary" value="${escapeHtml(m.emailPrimary)}" /></div>
        <div><label class="field-label">Secondary Email</label><input class="input" data-meta="emailSecondary" value="${escapeHtml(m.emailSecondary)}" /></div>
      </div>
      <div class="field-row">
        <div><label class="field-label">Phone</label><input class="input" data-meta="phone" value="${escapeHtml(m.phone)}" /></div>
        <div><label class="field-label">Telegram (without @)</label><input class="input" data-meta="telegram" value="${escapeHtml(m.telegram)}" /></div>
      </div>
      <div class="field-row">
        <div><label class="field-label">GitHub URL</label><input class="input" data-meta="github" value="${escapeHtml(m.github)}" /></div>
        <div><label class="field-label">Codeforces URL</label><input class="input" data-meta="codeforces" value="${escapeHtml(m.codeforces)}" /></div>
      </div>
      <div class="field-full">
        <label class="field-label">LinkedIn URL</label>
        <input class="input" data-meta="linkedin" value="${escapeHtml(m.linkedin)}" />
      </div>
    </div>

    <div class="editor-group">
      <div class="editor-group-header">
        <span class="editor-group-title">2. Профіль та інтереси (${langLabel})</span>
      </div>
      <div class="field-row">
        <div><label class="field-label">Ім'я та прізвище</label><input class="input" data-profile="name" value="${escapeHtml(d.profile.name)}" /></div>
        <div><label class="field-label">Локація</label><input class="input" data-profile="location" value="${escapeHtml(d.profile.location)}" /></div>
      </div>
      <div class="field-full">
        <label class="field-label">Заголовок (Headline)</label>
        <input class="input" data-profile="headline" value="${escapeHtml(d.profile.headline)}" />
      </div>
      <div class="field-full">
        <label class="field-label">Академічні інтереси (через кому)</label>
        <textarea class="textarea" id="interestsInput">${escapeHtml(d.interests.join(', '))}</textarea>
      </div>
    </div>

    ${renderArrayEditorGroup('3. Освіта', 'education', d.education, langLabel, [
      { key: 'institution', label: 'Заклад' },
      { key: 'period', label: 'Період' },
      { key: 'degree', label: 'Спеціальність / Ступінь', full: true },
      { key: 'details', label: 'Деталі (GPA, НМТ, грант)', type: 'textarea', full: true }
    ])}

    ${renderArrayEditorGroup('4. Гранти та стипендії', 'scholarships', d.scholarships, langLabel, [
      { key: 'title', label: 'Назва' },
      { key: 'period', label: 'Період' },
      { key: 'description', label: 'Опис', type: 'textarea', full: true }
    ])}

    ${renderArrayEditorGroup('5. Олімпіади та відзнаки', 'awards', d.awards, langLabel, [
      { key: 'title', label: 'Назва змагання / нагороди' },
      { key: 'period', label: 'Дата' },
      { key: 'badge', label: 'Бейдж' },
      {
        key: 'category',
        label: 'Категорія',
        type: 'select',
        options: [
          { value: 'icpc', label: 'ICPC' },
          { value: 'olympiad', label: 'Olympiad' }
        ]
      },
      { key: 'subtitle', label: 'Підзаголовок / етап', full: true }
    ])}

    ${renderArrayEditorGroup('6. Досвід', 'experience', d.experience, langLabel, [
      { key: 'role', label: 'Роль' },
      { key: 'period', label: 'Період' },
      { key: 'organization', label: 'Організація', full: true },
      { key: 'bullets', label: 'Пункти опису (кожен з нового рядка)', type: 'bullets', full: true }
    ])}

    ${renderArrayEditorGroup('7. Проєкти', 'projects', d.projects, langLabel, [
      { key: 'name', label: 'Назва проєкту' },
      { key: 'tech', label: 'Технології' },
      { key: 'link', label: 'Посилання', full: true },
      { key: 'description', label: 'Опис', type: 'textarea', full: true }
    ])}

    ${renderArrayEditorGroup('8. Навички', 'skills', d.skills, langLabel, [
      { key: 'category', label: 'Категорія' },
      { key: 'items', label: 'Список' }
    ])}
  `;

  // Bind Editor Events
  document.querySelectorAll('#editorBody [data-meta]').forEach(el => {
    el.addEventListener('input', e => updateMeta(el.dataset.meta, e.target.value));
  });

  document.querySelectorAll('#editorBody [data-profile]').forEach(el => {
    el.addEventListener('input', e => updateProfile(el.dataset.profile, e.target.value));
  });

  const interestsEl = document.getElementById('interestsInput');
  if (interestsEl) {
    interestsEl.addEventListener('input', e => updateInterests(e.target.value));
  }

  document.querySelectorAll('#editorBody [data-add]').forEach(btn => {
    btn.addEventListener('click', () => addArrayItem(btn.dataset.add));
  });

  document.querySelectorAll('#editorBody [data-remove]').forEach(btn => {
    btn.addEventListener('click', () => removeArrayItem(btn.dataset.remove, Number(btn.dataset.idx)));
  });

  document.querySelectorAll('#editorBody [data-move]').forEach(btn => {
    btn.addEventListener('click', () =>
      moveArrayItem(btn.dataset.move, Number(btn.dataset.idx), Number(btn.dataset.dir))
    );
  });

  document.querySelectorAll('#editorBody [data-section]').forEach(el => {
    el.addEventListener('input', e =>
      updateArrayItem(el.dataset.section, Number(el.dataset.idx), el.dataset.field, e.target.value)
    );
  });
}

function renderArrayEditorGroup(title, section, items, langLabel, fields) {
  return `
    <div class="editor-group">
      <div class="editor-group-header">
        <span class="editor-group-title">${title} (${langLabel})</span>
        <button type="button" class="btn btn-sm" data-add="${section}">+ Додати</button>
      </div>
      ${items
        .map(
          (item, i) => `
        <div class="sub-card">
          <div class="sub-card-actions">
            <button type="button" class="btn btn-sm" data-move="${section}" data-idx="${i}" data-dir="-1">↑</button>
            <button type="button" class="btn btn-sm" data-move="${section}" data-idx="${i}" data-dir="1">↓</button>
            <button type="button" class="btn btn-sm btn-danger" data-remove="${section}" data-idx="${i}">✕</button>
          </div>
          ${renderFieldsGrid(section, i, item, fields)}
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

function renderFieldsGrid(section, idx, item, fields) {
  let html = '';
  let rowBuffer = [];

  const flushRow = () => {
    if (!rowBuffer.length) return;
    html += `<div class="field-row">${rowBuffer.join('')}</div>`;
    rowBuffer = [];
  };

  fields.forEach(f => {
    const rawVal = f.type === 'bullets' ? (item[f.key] || []).join('\n') : (item[f.key] ?? '');
    let control = '';

    if (f.type === 'textarea' || f.type === 'bullets') {
      control = `<textarea class="textarea" data-section="${section}" data-idx="${idx}" data-field="${f.key}">${escapeHtml(rawVal)}</textarea>`;
    } else if (f.type === 'select') {
      control = `<select class="select" data-section="${section}" data-idx="${idx}" data-field="${f.key}">
        ${f.options.map(opt => `<option value="${opt.value}" ${rawVal === opt.value ? 'selected' : ''}>${opt.label}</option>`).join('')}
      </select>`;
    } else {
      control = `<input class="input" data-section="${section}" data-idx="${idx}" data-field="${f.key}" value="${escapeHtml(rawVal)}" />`;
    }

    const fieldBlock = `<div><label class="field-label">${f.label}</label>${control}</div>`;

    if (f.full) {
      flushRow();
      html += `<div class="field-full"><label class="field-label">${f.label}</label>${control}</div>`;
    } else {
      rowBuffer.push(fieldBlock);
      if (rowBuffer.length === 2) flushRow();
    }
  });

  flushRow();
  return html;
}

/* ==========================================================================
   JSON Export / Import / Reset
   ========================================================================== */
function downloadCvJson() {
  if (!state.data) return;
  const blob = new Blob([JSON.stringify(state.data, null, 2) + '\n'], {
    type: 'application/json;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cv.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('cv.json exported!');
}

function handleJsonFileLoad(file, fromFallback = false) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (parsed.meta && parsed.ua && parsed.en) {
        state.data = parsed;
        if (fromFallback) {
          state.baseData = structuredClone(parsed);
          state.isDraft = false;
          document.getElementById('fallbackBanner').hidden = true;
        } else {
          persistDraft();
        }
        renderCV();
        if (document.getElementById('editorBackdrop').classList.contains('open')) {
          renderEditor();
        }
        showToast('cv.json loaded!');
      } else {
        alert('Некоректна структура cv.json (очікуються ключі meta, ua, en).');
      }
    } catch (err) {
      alert('Помилка читання JSON-файлу.');
    }
  };
  reader.readAsText(file);
}

function resetToSourceJson() {
  localStorage.removeItem(DRAFT_STORAGE_KEY);
  if (state.baseData) {
    state.data = structuredClone(state.baseData);
    state.isDraft = false;
    renderCV();
    renderEditor();
    showToast('Відновлено оригінальний cv.json');
  } else {
    window.location.reload();
  }
}

/* ==========================================================================
   Bootstrap
   ========================================================================== */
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
  document.getElementById('openEditorBtn').addEventListener('click', openEditor);
  document.getElementById('closeEditorBtn').addEventListener('click', closeEditor);
  document.getElementById('editorBackdrop').addEventListener('click', e => {
    if (e.target.id === 'editorBackdrop') closeEditor();
  });
  document.getElementById('downloadJsonBtn').addEventListener('click', downloadCvJson);
  document.getElementById('resetBtn').addEventListener('click', resetToSourceJson);
  document.getElementById('importJsonInput').addEventListener('change', e => {
    handleJsonFileLoad(e.target.files[0], false);
  });
  document.getElementById('fallbackFileInput').addEventListener('change', e => {
    handleJsonFileLoad(e.target.files[0], true);
  });

  try {
    const response = await fetch(DATA_URL, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const fetchedData = await response.json();
    state.baseData = structuredClone(fetchedData);

    const savedDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (savedDraft) {
      state.data = JSON.parse(savedDraft);
      state.isDraft = true;
    } else {
      state.data = fetchedData;
      state.isDraft = false;
    }
    renderCV();
  } catch (err) {
    // Fallback if opened directly via file:// without a local HTTP server
    const savedDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (savedDraft) {
      state.data = JSON.parse(savedDraft);
      state.isDraft = true;
      renderCV();
    } else {
      document.getElementById('fallbackBanner').hidden = false;
    }
  }
}

document.addEventListener('DOMContentLoaded', init);
