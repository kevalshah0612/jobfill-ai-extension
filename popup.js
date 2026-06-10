'use strict';

/* ─────────────────────────────────────────────────────────────────
   POPUP STATE
───────────────────────────────────────────────────────────────── */
let resumeData = null, skills = [], profile = {}, settings = {
  apiKey: '', model: 'claude-sonnet-4-5',
  highlight: true, typeSkills: true, aiQ: true, eeo: true
}, DEFAULTS = {};

const DEFAULT_PROFILE = {
  first: 'Keval', last: 'Shah', email: 'kshah24@binghamton.edu',
  phone: '+1 (607) 235-1181', phonetype: 'Mobile',
  addr1: '265 Main Street', addr2: 'Apt 1', city: 'Binghamton',
  state: 'New York', zip: '13905', country: 'United States',
  county: 'Broome',
  linkedin: 'https://www.linkedin.com/in/keval-shah0612/',
  github: 'https://github.com/kevalshah0612',
  website: 'https://keval-portfolio.vercel.app/',
  salary: '$120,000', workauth: 'OPT', sponsorship: 'Yes',
  gender: 'Male', veteran: 'I am not a protected veteran',
  disability: 'No, I do not have a disability',
  ethnicity: 'Asian', summary: ''
};

/* ─────────────────────────────────────────────────────────────────
   INIT
───────────────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  fetch(chrome.runtime.getURL('defaults.json'))
    .then(r => r.json()).then(d => { DEFAULTS = d; })
    .catch(() => console.warn('defaults.json missing'));
  initTheme();
  chrome.storage.local.get(['resumeData','skills','profile','settings'], r => {
    if (r.resumeData) resumeData = r.resumeData;
    if (r.skills)     skills    = r.skills;
    profile  = { ...DEFAULT_PROFILE, ...(r.profile || {}) };
    if (!r.profile) chrome.storage.local.set({ profile });
    if (r.settings) settings = { ...settings, ...r.settings };
    renderAll();
  });
  bindAll();
});

function renderAll() {
  renderResume(); renderProfile(); renderSkills();
  renderSettings(); updateApiDot(); checkPage();
}
function initTheme() {
  const t = sessionStorage.getItem('jf-t') ||
    (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', t);
  updateThemeBtn(t);
}
function updateThemeBtn(t) {
  const _tt = document.getElementById('themeToggle');
  if (_tt) _tt.innerHTML = t === 'dark'
    ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>'
    : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
}

/* ─────────────────────────────────────────────────────────────────
   EVENT BINDINGS
───────────────────────────────────────────────────────────────── */
function bindAll() {
  document.getElementById('themeToggle')?.addEventListener('click', () => {
    const h = document.documentElement,
          t = h.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    h.setAttribute('data-theme', t);
    sessionStorage.setItem('jf-t', t);
    updateThemeBtn(t);
  });
  document.querySelectorAll('.tab').forEach(b =>
    b.addEventListener('click', () => switchTab(b.dataset.tab)));

  const dz = document.getElementById('dropZone'),
        fi = document.getElementById('fileInput');
  dz.addEventListener('click', () => fi.click());
  dz.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fi.click(); }
  });
  dz.addEventListener('dragover',  e => { e.preventDefault(); dz.classList.add('over'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('over'));
  dz.addEventListener('drop', e => {
    e.preventDefault(); dz.classList.remove('over');
    onFile(e.dataTransfer.files[0]);
  });
  fi.addEventListener('change', e => { onFile(e.target.files[0]); fi.value = ''; });
  document.getElementById('dzRemove').addEventListener('click', e => {
    e.stopPropagation(); removeResume();
  });

  document.getElementById('btnLoadTex').addEventListener('click',
    () => document.getElementById('texInput').click());
  document.getElementById('texInput').addEventListener('change', function () {
    if (this.files[0]) onTexFile(this.files[0]);
    this.value = '';
  });

  document.getElementById('btnFill').addEventListener('click', doFill);
  document.getElementById('btnPreview').addEventListener('click', doScan);
  document.getElementById('closePreview').addEventListener('click',
    () => document.getElementById('previewWrap').classList.add('hidden'));
  document.getElementById('btnAskAI').addEventListener('click', doAskAI);
  document.getElementById('btnApplyAI').addEventListener('click', applyAIAnswers);
  document.getElementById('closeAI').addEventListener('click',
    () => document.getElementById('aiWrap').classList.add('hidden'));

  document.getElementById('saveProfile').addEventListener('click', saveProfile);
  document.getElementById('saveSkills').addEventListener('click', saveSkills);
  document.getElementById('extractSkills').addEventListener('click', extractSkills);
  document.getElementById('saveSettings').addEventListener('click', saveSettings);
  document.getElementById('toggleKey').addEventListener('click', () => {
    const i = document.getElementById('sApiKey');
    i.type = i.type === 'password' ? 'text' : 'password';
  });
  document.getElementById('exportBtn').addEventListener('click', exportData);
  document.getElementById('clearBtn').addEventListener('click', clearAll);
}

function switchTab(t) {
  document.querySelectorAll('.tab').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === t);
    b.setAttribute('aria-selected', b.dataset.tab === t);
  });
  document.querySelectorAll('.panel').forEach(p =>
    p.classList.toggle('active', p.id === `tab-${t}`));
}

/* ─────────────────────────────────────────────────────────────────
   RESUME FILE
───────────────────────────────────────────────────────────────── */
async function onFile(file) {
  if (!file) return;
  setStatus('Saving resume...', 'loading');
  try {
    const ab = await file.arrayBuffer();
    const u8 = new Uint8Array(ab);
    let bin = '';
    for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
    const b64 = btoa(bin);
    const ex  = await chrome.storage.local.get('resumeData');
    resumeData = { ...(ex.resumeData||{}), filename: file.name, base64: b64, ts: new Date().toISOString() };
    await chrome.storage.local.set({ resumeData });
    document.getElementById('dz-name').textContent = file.name;
    document.getElementById('dropEmpty').classList.add('hidden');
    document.getElementById('dropLoaded').classList.remove('hidden');
    clearStatus(); setBtns(); toast('Resume saved');
  } catch (e) { clearStatus(); toast('Error: ' + e.message); }
}
function renderResume() {
  const empty = document.getElementById('dropEmpty'),
        loaded = document.getElementById('dropLoaded');
  if (resumeData) {
    empty.classList.add('hidden'); loaded.classList.remove('hidden');
    document.getElementById('dz-name').textContent = resumeData.filename;
  } else {
    empty.classList.remove('hidden'); loaded.classList.add('hidden');
  }
  setBtns();
}
function removeResume() {
  resumeData = null;
  chrome.storage.local.remove('resumeData');
  renderResume(); clearStatus(); toast('Resume removed');
}

/* ─────────────────────────────────────────────────────────────────
   TEX FILE
───────────────────────────────────────────────────────────────── */
async function onTexFile(file) {
  if (!file) return;
  setStatus('Parsing .tex...', 'loading');
  try {
    const text = await file.text();
    const resp = await chrome.runtime.sendMessage({ type: 'PARSE_TEX', text });
    if (resp.error) { setStatus('TEX error: ' + resp.error, 'err'); return; }
    const s  = resp.structured;
    const ex = await chrome.storage.local.get('resumeData');
    resumeData = { ...(ex.resumeData||{}), structured: s, texFilename: file.name };
    await chrome.storage.local.set({ resumeData });
    if (s.skills?.length) {
      skills = s.skills;
      await chrome.storage.local.set({ skills });
      renderSkills();
    }
    if (s.contact?.summary && !profile.summary) {
      profile.summary = s.contact.summary;
      document.getElementById('pSummary').value = s.contact.summary;
    }
    const ts = document.getElementById('texStatus');
    if (ts) {
      ts.style.display = 'block'; ts.style.color = 'var(--success)';
      ts.textContent = `✓ ${file.name} — ${s.experience.length} jobs · ${s.education.length} edu · ${s.skills.length} skills`;
    }
    clearStatus(); setBtns();
    toast(`TEX: ${s.experience.length} jobs, ${s.education.length} edu, ${s.skills.length} skills`);
  } catch (e) { clearStatus(); toast('TEX error: ' + e.message); }
}

/* ─────────────────────────────────────────────────────────────────
   PROFILE
───────────────────────────────────────────────────────────────── */
const PFIELDS = ['First','Last','Email','Phone','PhoneType','Addr1','Addr2',
  'City','State','Zip','Country','County','LinkedIn','GitHub','Website',
  'Salary','WorkAuth','Sponsorship','Gender','Veteran','Disability','Ethnicity','Summary'];

function renderProfile() {
  PFIELDS.forEach(f => {
    const el = document.getElementById('p' + f);
    if (el && profile[f.toLowerCase()] !== undefined) el.value = profile[f.toLowerCase()];
  });
}
function saveProfile() {
  PFIELDS.forEach(f => {
    const el = document.getElementById('p' + f);
    if (el) profile[f.toLowerCase()] = el.value.trim();
  });
  chrome.storage.local.set({ profile }); setBtns(); toast('Profile saved ✓');
}

/* ─────────────────────────────────────────────────────────────────
   SKILLS
───────────────────────────────────────────────────────────────── */
function extractSkills() {
  if (resumeData?.structured?.skills?.length) {
    skills = [...new Set([...skills, ...resumeData.structured.skills])];
    chrome.storage.local.set({ skills }); renderSkills();
    toast(`Extracted ${resumeData.structured.skills.length} skills ✓`);
    return;
  }
  toast('Load .tex file first');
}
function saveSkills() {
  skills = document.getElementById('skillsBox').value.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
  chrome.storage.local.set({ skills }); renderSkillChips();
  toast(`${skills.length} skills saved`);
}
function renderSkills() {
  document.getElementById('skillsBox').value = skills.join(', ');
  renderSkillChips();
}
function renderSkillChips() {
  const c = document.getElementById('skillChips');
  c.innerHTML = '';
  skills.slice(0, 20).forEach(s => {
    const d = document.createElement('div'); d.className = 'chip'; d.textContent = s; c.appendChild(d);
  });
  if (skills.length > 20) {
    const d = document.createElement('div'); d.className = 'chip';
    d.textContent = `+${skills.length - 20} more`; c.appendChild(d);
  }
}

/* ─────────────────────────────────────────────────────────────────
   SETTINGS
───────────────────────────────────────────────────────────────── */
function renderSettings() {
  document.getElementById('sApiKey').value     = settings.apiKey || '';
  document.getElementById('sModel').value      = settings.model;
  document.getElementById('sHighlight').checked  = settings.highlight !== false;
  document.getElementById('sTypeSkills').checked = settings.typeSkills !== false;
  document.getElementById('sAiQ').checked        = settings.aiQ !== false;
  document.getElementById('sEEO').checked        = settings.eeo !== false;
}
function saveSettings() {
  settings.apiKey     = document.getElementById('sApiKey').value.trim();
  settings.model      = document.getElementById('sModel').value;
  settings.highlight  = document.getElementById('sHighlight').checked;
  settings.typeSkills = document.getElementById('sTypeSkills').checked;
  settings.aiQ        = document.getElementById('sAiQ').checked;
  settings.eeo        = document.getElementById('sEEO').checked;
  chrome.storage.local.set({ settings }); updateApiDot(); toast('Settings saved ✓');
}
function updateApiDot() {
  const d = document.getElementById('apiStatus');
  if (settings.apiKey) { d.className = 'api-dot api-on'; d.title = 'API key set'; }
  else { d.className = 'api-dot api-off'; d.title = 'No API key'; }
}

/* ─────────────────────────────────────────────────────────────────
   PAGE CHECK
───────────────────────────────────────────────────────────────── */
async function checkPage() {
  try {
    const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
    document.getElementById('pageHost').textContent = new URL(t.url).hostname.replace('www.', '');
  } catch { document.getElementById('pageHost').textContent = '—'; }
}

/* ─────────────────────────────────────────────────────────────────
   SCAN / PREVIEW
───────────────────────────────────────────────────────────────── */
async function doScan() {
  setStatus('Scanning...', 'loading');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const res = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: scanAllFields });
    renderPreview(res?.[0]?.result || []);
    setStatus(`${res?.[0]?.result?.length || 0} fields`, 'ok');
  } catch { setStatus('Cannot scan', 'err'); }
}

/* ─────────────────────────────────────────────────────────────────
   ASK AI
───────────────────────────────────────────────────────────────── */
async function doAskAI() {
  if (!settings.apiKey) { toast('Add API key in Settings'); switchTab('settings'); return; }
  setStatus('Asking AI...', 'loading');
  document.getElementById('btnAskAI').disabled = true;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const res = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const qs = [];
        document.querySelectorAll('label,legend,[class*="question"],h3,h4,p,[data-automation-id="richText"]').forEach(el => {
          const t = el.textContent.trim();
          if (t.length > 8 && t.length < 300 && (t.includes('?') || t.endsWith('*') || el.tagName === 'LEGEND')) qs.push(t);
        });
        return [...new Set(qs)].slice(0, 18).join('\n');
      }
    });
    const pageQ = res?.[0]?.result || '';
    if (!pageQ.trim()) { setStatus('No questions found', 'err'); return; }
    const aiMap = await askAI(pageQ, buildFillMap());
    const count = Object.keys(aiMap).length;
    if (!count) { setStatus('AI found nothing', 'ok'); return; }
    renderAIResults(aiMap);
    setStatus(`${count} AI answers`, 'ok');
  } catch { setStatus('AI error', 'err'); }
  finally { document.getElementById('btnAskAI').disabled = false; }
}

function renderAIResults(aiMap) {
  document.getElementById('previewWrap').classList.add('hidden');
  const grid = document.getElementById('aiGrid'), count = document.getElementById('aiCount');
  grid.innerHTML = '';
  const entries = Object.entries(aiMap);
  count.textContent = `${entries.length} AI answer${entries.length !== 1 ? 's' : ''}`;
  entries.forEach(([q, a]) => {
    const c = document.createElement('div'); c.className = 'ai-card';
    c.innerHTML = `<div class="ai-question">${esc(q)}</div><div class="ai-answer">${esc(a)}</div>`;
    grid.appendChild(c);
  });
  window.pendingAI = aiMap;
  document.getElementById('aiWrap').classList.remove('hidden');
}

async function applyAIAnswers() {
  if (!window.pendingAI || !Object.keys(window.pendingAI).length) return;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const res = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: injectFill,
      args: [window.pendingAI, { highlight: settings.highlight, skipFilled: true, delay: 80 }]
    });
    toast(`Applied ${res?.[0]?.result?.filled || 0} answers`);
  } catch { toast('Could not apply'); }
}

/* ─────────────────────────────────────────────────────────────────
   FILL
───────────────────────────────────────────────────────────────── */


/* ═══════════════════════════════════════════════════════════════════════════
   WORKDAY FILL ENGINE  –  popup.js (fill section only, drop-in replacement)
   All fill functions: wdText, wdDropdown, wdMultiSelect, wdDate,
   wdRadio, wdCheckbox, wdSkills, fillPage1-5
   ═══════════════════════════════════════════════════════════════════════════ */

/* ─────────────────────────────────────────────────────── INJECT & RUN ── */
async function doFill() {
  setStatus('Filling…', 'loading');
  document.getElementById('btnFill').disabled = true;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const opts   = buildFillMap();
    const result = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func:   workdayFillEngine,
      args:   [opts]
    });
    const r = result?.[0]?.result || {};
    setStatus(`✓ ${r.filled ?? 0} filled · ${r.skipped ?? 0} skipped`, 'ok');
    if (r.log?.length) console.log('JobFill log:', r.log.join('\n'));
  } catch (e) {
    setStatus('Fill error: ' + e.message, 'err');
    console.error(e);
  } finally {
    document.getElementById('btnFill').disabled = false;
  }
}

/* ─────────────────────────────────────────────────────── BUILD FILL MAP ── */

// Parse "August 2022" / "May 2020 -- Present" style strings from TEX parser
function parseMonthYear(dateStr) {
  if (!dateStr) return { month: '', year: '' };
  const months = { jan:'1',feb:'2',mar:'3',apr:'4',may:'5',jun:'6',
                   jul:'7',aug:'8',sep:'9',oct:'10',nov:'11',dec:'12' };
  const yearM = dateStr.match(/20\d{2}|19\d{2}/);
  const monM  = dateStr.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i);
  return {
    month: monM ? months[monM[1].toLowerCase()] : '',
    year:  yearM ? yearM[0] : ''
  };
}

function buildFillMap() {
  const p = profile;
  const tex = resumeData?.structured;
  return {
    // Page 1 – My Information
    first:     p.first,
    last:      p.last,
    addr1:     p.addr1,
    addr2:     p.addr2,
    city:      p.city,
    state:     p.state,
    zip:       p.zip,
    country:   p.country || 'United States of America',
    phone:     p.phone,
    phonetype: p.phonetype || 'Mobile',
    linkedin:  p.linkedin,
    github:    p.github,
    website:   p.website,
    // Page 2 – My Experience (TEX parser gives startDate/endDate strings & isCurrent/bullets)
    workExperience: tex?.experience?.map(e => {
      const start = parseMonthYear(e.startDate);
      const end   = parseMonthYear(e.endDate);
      return {
        title:       e.title    || '',
        company:     e.company  || '',
        location:    e.location || '',
        startMonth:  start.month,
        startYear:   start.year,
        endMonth:    end.month,
        endYear:     end.year,
        current:     e.isCurrent || false,
        description: Array.isArray(e.bullets)
          ? e.bullets.slice(0, 3).join('\n')
          : (e.description || ''),
      };
    }) || [],
    education: tex?.education?.map(e => {
      const start = parseMonthYear(e.startDate);
      const end   = parseMonthYear(e.endDate);
      return {
        school:    e.school || '',
        degree:    e.degree || '',
        major:     e.major  || '',
        gpa:       e.gpa    || '',
        startYear: start.year,
        endYear:   end.year,
      };
    }) || [],
    skills: skills || [],
    resumeB64:      resumeData?.base64    || null,
    resumeFilename: resumeData?.filename  || 'resume.pdf',
    // Page 3 – Application questions
    workedForIBM:       'No',
    workAuthOutside:    'No',
    requireSponsorship: /OPT|H1B|CPT/i.test(p.workauth || '') ? 'Yes' : 'No',
    willingToRelocate:  'No',
    certifyInfo:        'Yes',
    // Page 4 – EEO
    gender:           p.gender,
    ethnicity:        p.ethnicity,
    veteran:          p.veteran,
    hispanicOrLatino: /hispanic|latino/i.test(p.ethnicity || '') ? 'Yes' : 'No',
    // Page 5 – Disability
    disability: p.disability,
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
   WORKDAY FILL ENGINE  —  injected into the page via executeScript
   Handles all 5 standard Workday apply-flow pages generically (any company).
   ═══════════════════════════════════════════════════════════════════════════ */
function workdayFillEngine(opts) {
  let filled = 0, skipped = 0;
  const log = [];

  const wait = ms => new Promise(r => setTimeout(r, ms));

  function hl(el) {
    if (!el) return;
    const old = el.style.outline;
    el.style.outline = '2px solid #22c55e';
    setTimeout(() => { el.style.outline = old; }, 2500);
  }

  function reactSet(inp, val) {
    const v = String(val);
    try {
      const setter = Object.getOwnPropertyDescriptor(
        inp.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
        'value'
      ).set;
      setter.call(inp, v);
    } catch { inp.value = v; }
    // React 17+ needs InputEvent with inputType so its synthetic event system registers the change
    inp.dispatchEvent(new InputEvent('input',  { bubbles: true, inputType: 'insertText', data: v }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function closeDropdown() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
  }

  /* ── isDropdownFilled ─────────────────────────────────────────────────────
     Check VISUAL state only — Workday sets hidden GUIDs on inputs internally
     even when the field still visually shows "Select One".
     Checking those GUIDs causes us to wrongly skip unfilled dropdowns.
  */
  function isDropdownFilled(container) {
    if (!container) return false;
    // Multi-select chip already present
    if (container.querySelector('[data-automation-id="selectedItem"]')) return true;
    // Multi-select aria count > 0
    const aria = container.querySelector('[data-automation-id="promptAriaInstruction"]');
    if (aria && aria.textContent && !/^0 item/i.test(aria.textContent.trim())) return true;
    // Simple dropdown: button text is a real selection, not a placeholder
    const btn = container.querySelector('button');
    if (btn) {
      const txt = btn.textContent.trim();
      if (txt && !/^(select one|select|\-\-)$/i.test(txt)) return true;
    }
    return false;
    // NOTE: hidden input GUIDs deliberately NOT checked here.
  }

  function isTextFilled(inp) {
    return !!(inp && inp.value.trim());
  }

  /* ── waitForOptions ───────────────────────────────────────────────────────
     Polls for Workday's shared dropdown list — supports both:
       1. role=listbox → role=option  (simple dropdowns, EEO fields)
       2. [data-automation-id="promptOption"]  (typeahead/search fields)
  */
  async function waitForOptions(maxMs = 3500) {
    const step = 120;
    for (let e = 0; e < maxMs; e += step) {
      // Listbox (simple dropdowns, EEO fields)
      const lb = document.querySelector(
        '[role="listbox"]:not([aria-hidden="true"]),[data-automation-id="listBox"]:not([aria-hidden="true"])'
      );
      if (lb) {
        const opts = [...lb.querySelectorAll('[role="option"],[data-automation-id="option"]')]
          .filter(o => o.offsetParent !== null && o.textContent.trim());
        if (opts.length) return opts;
      }
      // Typeahead / multiselect promptOptions (may be portaled to document root)
      const po = [...document.querySelectorAll(
        '[data-automation-id="promptOption"],[data-automation-id="menuItem"]'
      )].filter(o => o.offsetParent !== null);
      if (po.length) return po;
      await wait(step);
    }
    return [];
  }

  function findBestOption(options, value) {
    if (!value || !options.length) return null;
    const v = value.toLowerCase().trim();
    return options.find(o => o.textContent.trim().toLowerCase() === v)
      || options.find(o => o.textContent.trim().toLowerCase().startsWith(v))
      || options.find(o => o.textContent.trim().toLowerCase().includes(v))
      || options.find(o => v.includes(o.textContent.trim().toLowerCase()) && o.textContent.trim().length > 4);
  }

  function getField(id) {
    return document.querySelector(`[data-automation-id="${id}"]`);
  }

  /* ═══════════════════════════════════════════════════════
     PRIMITIVE FILL FUNCTIONS
  ═══════════════════════════════════════════════════════ */

  /* wdText — fill a plain text / textarea (skip if already has content) */
  async function wdText(container, value) {
    if (!container || !value) return;
    const inp = container.querySelector(
      'input[type="text"],input[type="tel"],input[type="email"],input[type="url"],textarea'
    );
    if (!inp) { log.push(`wdText: no input in ${container.getAttribute('data-automation-id')}`); return; }
    if (isTextFilled(inp)) {
      skipped++; log.push(`SKIP text: "${inp.value.trim().slice(0, 30)}"`); return;
    }
    const id = container.getAttribute('data-automation-id') || '?';
    inp.focus(); inp.click(); await wait(60);

    // Attempt 1: React native setter + InputEvent
    reactSet(inp, String(value));
    await wait(80);
    if (inp.value.trim()) {
      inp.dispatchEvent(new FocusEvent('blur',     { bubbles: true }));
      inp.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      hl(inp); filled++; log.push(`TEXT ${id} = "${String(value).slice(0, 50)}"`); return;
    }

    // Attempt 2: char-by-char execCommand (simulates real keystrokes)
    try { document.execCommand('selectAll', false); document.execCommand('delete', false); } catch {}
    for (const ch of String(value)) {
      try { document.execCommand('insertText', false, ch); }
      catch {
        reactSet(inp, inp.value + ch);
      }
      await wait(15);
    }
    await wait(80);
    inp.dispatchEvent(new FocusEvent('blur',     { bubbles: true }));
    inp.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    hl(inp); filled++; log.push(`TEXT ${id} = "${String(value).slice(0, 50)}" (char-by-char)`);
  }

  /* wdDropdown — Workday simple dropdown (button → role=option listbox) */
  async function wdDropdown(container, value, fallbacks = []) {
    if (!container || (!value && !fallbacks.length)) return;
    const id = container.getAttribute('data-automation-id') || '?';
    if (isDropdownFilled(container)) { skipped++; log.push(`SKIP dropdown ${id}`); return; }
    const btn = container.querySelector('button');
    if (!btn) { log.push(`wdDropdown: no button in ${id}`); return; }
    for (const tryVal of [...new Set([value, ...fallbacks].filter(Boolean))]) {
      btn.click();
      await wait(500);
      const options = await waitForOptions(3500);
      if (!options.length) { log.push(`${id}: no options for "${tryVal}"`); closeDropdown(); await wait(300); continue; }
      const realOpts = options.filter(o => !/^select one$/i.test(o.textContent.trim()));
      const match = findBestOption(realOpts, tryVal);
      if (match) {
        match.click(); await wait(500);
        hl(container); filled++;
        log.push(`DROPDOWN ${id} = "${match.textContent.trim().slice(0, 50)}"`);
        return;
      }
      closeDropdown(); await wait(300);
    }
    log.push(`${id}: no match for "${[value, ...fallbacks].join(', ')}"`);
  }

  /* wdSearchSelect — Workday typeahead dropdown (type → promptOption results) */
  async function wdSearchSelect(container, value, fallbacks = []) {
    if (!container || (!value && !fallbacks.length)) return;
    const id = container.getAttribute('data-automation-id') || '?';
    if (container.querySelector('[data-automation-id="selectedItem"]')) {
      skipped++; log.push(`SKIP search-select ${id}: has selection`); return;
    }
    const trigger = container.querySelector('[data-automation-id="multiselectInputContainer"]') || container;
    for (const tryVal of [value, ...fallbacks].filter(Boolean)) {
      trigger.click();
      await wait(400);
      let searchInp = container.querySelector('input[placeholder="Search"]')
        || [...document.querySelectorAll('input[placeholder="Search"]')].find(i => i.offsetParent !== null);
      if (!searchInp) { log.push(`${id}: no search input for "${tryVal}"`); closeDropdown(); await wait(200); continue; }
      searchInp.focus();
      try { document.execCommand('selectAll', false); document.execCommand('delete', false); }
      catch { reactSet(searchInp, ''); searchInp.dispatchEvent(new Event('input', { bubbles: true })); }
      await wait(80);
      for (const ch of String(tryVal)) {
        try { document.execCommand('insertText', false, ch); }
        catch {
          reactSet(searchInp, searchInp.value + ch);
          searchInp.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: ch }));
        }
        await wait(25);
      }
      await wait(900);
      const options = await waitForOptions(3000);
      const realOpts = options.filter(o => !/no items/i.test(o.textContent));
      if (!realOpts.length) {
        log.push(`${id}: no results for "${tryVal}"`);
        closeDropdown(); await wait(300);
        try { reactSet(searchInp, ''); searchInp.dispatchEvent(new Event('input', { bubbles: true })); } catch {}
        await wait(200); continue;
      }
      const match = findBestOption(realOpts, tryVal);
      if (match) {
        match.click(); await wait(500);
        hl(container); filled++;
        log.push(`SEARCH ${id} = "${match.textContent.trim().slice(0, 50)}"`);
        return;
      }
      closeDropdown(); await wait(300);
    }
    log.push(`${id}: no match for "${[value, ...fallbacks].join(', ')}"`);
  }

  /* wdDate — fill Workday date spinbuttons (Month / Day / Year) */
  async function wdDate(container, month, year, day) {
    if (!container || (!month && !year && !day)) return;
    const id = container.getAttribute('data-automation-id') || container.getAttribute('data-fkit-id') || '?';
    const wrapper = container.querySelector('[data-automation-id="dateInputWrapper"]') || container;
    const yearDisp = wrapper.querySelector('[data-automation-id="dateSectionYear-display"]');
    if (yearDisp) {
      const yt = yearDisp.textContent.trim();
      if (yt && yt !== 'YYYY' && yt !== '0001') { skipped++; log.push(`SKIP date ${id}: "${yt}"`); return; }
    }
    async function typeSpinner(aid, val) {
      const inp = wrapper.querySelector(`[data-automation-id="${aid}"]`);
      if (!inp || !val) return;
      inp.focus(); await wait(60);
      reactSet(inp, String(parseInt(val)));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
      await wait(100);
    }
    if (month) await typeSpinner('dateSectionMonth-input', month);
    if (day)   await typeSpinner('dateSectionDay-input',   day);
    if (year)  await typeSpinner('dateSectionYear-input',  year);
    hl(wrapper); filled++;
    log.push(`DATE ${id} = ${month || ''}/${day || ''}/${year || ''}`);
  }

  /* wdRadio — select a radio button by matching label text */
  async function wdRadio(container, value) {
    if (!container || !value) return;
    const id = container.getAttribute('data-automation-id') || '?';
    const radios = [...container.querySelectorAll('input[type="radio"]')];
    if (!radios.length) { log.push(`wdRadio: no radios in ${id}`); return; }
    if (radios.some(r => r.checked)) { skipped++; log.push(`SKIP radio ${id}: already checked`); return; }
    const v = value.toLowerCase();
    for (const r of radios) {
      const lbl = r.labels?.[0]
        || document.querySelector(`label[for="${CSS.escape(r.id)}"]`)
        || r.closest('label');
      const txt = (lbl?.textContent || r.value || r.getAttribute('aria-label') || '').toLowerCase().trim();
      if (!txt) continue;
      if (txt.includes(v.slice(0, 20)) || v.includes(txt.slice(0, 20))) {
        (lbl || r).click();
        r.dispatchEvent(new Event('change', { bubbles: true }));
        await wait(200);
        hl(container); filled++;
        log.push(`RADIO ${id} = "${txt.slice(0, 50)}"`);
        return;
      }
    }
    // Last-resort: match first radio containing "no" for negative values
    if (/\bno\b|not a/i.test(value)) {
      for (const r of radios) {
        const lbl = r.labels?.[0] || document.querySelector(`label[for="${CSS.escape(r.id)}"]`) || r.closest('label');
        const txt = (lbl?.textContent || r.value || '').toLowerCase();
        if (/\bno\b|not/.test(txt)) {
          (lbl || r).click(); await wait(200);
          hl(container); filled++;
          log.push(`RADIO ${id} = "${txt.slice(0, 40)}" (no-fallback)`);
          return;
        }
      }
    }
    log.push(`RADIO ${id}: no match for "${value.slice(0, 40)}"`);
  }

  /* wdSkills — type each skill and pick from dropdown or press Enter */
  async function wdSkills(container, skillList) {
    if (!container || !skillList?.length) return;
    const id = container.getAttribute('data-automation-id') || '?';
    const trigger = container.querySelector('[data-automation-id="multiselectInputContainer"]') || container;
    for (const skill of skillList) {
      if ([...container.querySelectorAll('[data-automation-id="selectedItem"]')]
          .some(el => el.textContent.trim().toLowerCase() === skill.toLowerCase())) continue;
      trigger.click();
      await wait(400);
      let searchInp = container.querySelector('input[placeholder="Search"]')
        || [...document.querySelectorAll('input[placeholder="Search"]')].find(i => i.offsetParent !== null);
      if (!searchInp) { log.push(`${id}: no search for skill "${skill}"`); break; }
      searchInp.focus();
      try { document.execCommand('selectAll', false); document.execCommand('delete', false); }
      catch { reactSet(searchInp, ''); searchInp.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: '' })); }
      await wait(80);
      for (const ch of skill) {
        try { document.execCommand('insertText', false, ch); }
        catch {
          reactSet(searchInp, searchInp.value + ch);
          searchInp.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: ch }));
        }
        await wait(20);
      }
      // Fire an extra input event after typing to ensure React search is triggered
      searchInp.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: searchInp.value }));
      await wait(1000);
      const opts = await waitForOptions(2500);
      const po = opts.filter(o => !/no items/i.test(o.textContent));
      const match = findBestOption(po, skill);
      if (match) {
        match.click(); await wait(400);
        log.push(`SKILL "${match.textContent.trim().slice(0, 40)}"`); filled++;
      } else {
        searchInp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
        await wait(400);
        const added = [...container.querySelectorAll('[data-automation-id="selectedItem"]')]
          .some(el => el.textContent.trim().toLowerCase().includes(skill.toLowerCase().slice(0, 10)));
        if (added) { filled++; log.push(`SKILL Enter "${skill}"`); }
        else log.push(`SKILL no-match "${skill}"`);
      }
      await wait(300);
    }
  }

  /* ═══════════════════════════════════════════════════════
     PAGE FILLS
  ═══════════════════════════════════════════════════════ */

  /* Page 1 — My Information */
  async function fillPage1() {
    log.push('=== Page 1: My Information ===');

    // Text fields (skip if already filled)
    await wdText(getField('formField-legalName--firstName'), opts.first);
    await wdText(getField('formField-legalName--lastName'),  opts.last);
    await wdText(getField('formField-addressLine1'), opts.addr1);
    await wdText(getField('formField-addressLine2'), opts.addr2);
    await wdText(getField('formField-city'),         opts.city);
    await wdText(getField('formField-postalCode'),   opts.zip);

    // Phone: strip all non-digits, then remove leading US country code "1"
    const rawPhone = (opts.phone || '').replace(/\D/g, '');
    const phone10  = rawPhone.length === 11 && rawPhone.startsWith('1') ? rawPhone.slice(1) : rawPhone;
    await wdText(getField('formField-phoneNumber'), phone10);

    // Country — typeahead (MUST come before state — state list reloads after country change)
    const countryCtr = getField('formField-country');
    if (countryCtr && !isDropdownFilled(countryCtr)) {
      await wdSearchSelect(countryCtr, opts.country || 'United States',
        ['United States of America', 'United States']);
      await wait(2000); // wait for state AJAX reload after country change
    }

    // State — typeahead search (depends on country)
    const stateCtr = getField('formField-countryRegion');
    if (stateCtr && !isDropdownFilled(stateCtr) && opts.state) {
      await wdSearchSelect(stateCtr, opts.state,
        [opts.state.split(' ')[0], opts.state.split(' ').pop()]);
    }

    // Phone Device Type — simple dropdown (role=option)
    const phoneTypeCtr = getField('formField-phoneType');
    if (phoneTypeCtr && !isDropdownFilled(phoneTypeCtr)) {
      await wdDropdown(phoneTypeCtr, opts.phonetype || 'Mobile', ['Cell', 'Home', 'Work', 'Landline']);
    }

    // How Did You Hear About Us — typeahead multi-select (skip if already selected)
    const sourceCtr = getField('formField-source');
    if (sourceCtr && !isDropdownFilled(sourceCtr)) {
      await wdSearchSelect(sourceCtr, 'LinkedIn',
        ['Job Board', 'Career Site', 'Social Media', 'Professional Network', 'Referral']);
    }

    // Previous worker — radio "No"
    const prevWorkerCtr = getField('formField-candidateIsPreviousWorker');
    if (prevWorkerCtr) await wdRadio(prevWorkerCtr, 'No');

    log.push(`--- Page 1 done: filled=${filled} skipped=${skipped} ---`);
  }

  /* Page 2 — My Experience */
  async function fillPage2() {
    log.push('=== Page 2: My Experience ===');
    log.push(`WE: ${opts.workExperience?.length ?? 0}, Edu: ${opts.education?.length ?? 0}, Skills: ${opts.skills?.length ?? 0}`);

    /* Find the Add button for a section by proximity to its heading */
    function findAddBtn(keywords) {
      const kws = keywords.map(k => k.toLowerCase());
      for (const h of document.querySelectorAll(
        'h2,h3,h4,h5,[data-automation-id*="Header"],[data-automation-id*="header"],[data-automation-id*="title"]'
      )) {
        if (!kws.some(kw => h.textContent.trim().toLowerCase().includes(kw))) continue;
        let node = h;
        for (let d = 0; d < 10; d++) {
          if (!node?.parentElement) break;
          node = node.parentElement;
          const btn = node.querySelector('[data-automation-id="add-button"]')
            || [...node.querySelectorAll('button')].find(b =>
                /^\+?\s*add\b/i.test(b.textContent.trim()) && b.offsetParent);
          if (btn && btn.offsetParent) return btn;
        }
      }
      return null;
    }

    async function waitForNewField(fieldId, prevCount) {
      for (let e = 0; e < 5000; e += 200) {
        if (document.querySelectorAll(`[data-automation-id="${fieldId}"]`).length > prevCount) return true;
        await wait(200);
      }
      return false;
    }

    /* After Add, scope fills to the newest (last empty) panel */
    function lastEmptyContainer(fieldId) {
      const all = [...document.querySelectorAll(`[data-automation-id="${fieldId}"]`)];
      for (let i = all.length - 1; i >= 0; i--) {
        const inp = all[i].querySelector('input[type="text"],textarea');
        if (!inp || !inp.value.trim()) return all[i];
      }
      return all[all.length - 1] || null;
    }

    /* Walk up from seed until we find a panel that contains exactly ONE of uniqueFieldId */
    function findPanel(seed, uniqueFieldId) {
      let node = seed;
      for (let d = 0; d < 12; d++) {
        if (!node?.parentElement) break;
        node = node.parentElement;
        if (node.querySelectorAll(`[data-automation-id="${uniqueFieldId}"]`).length === 1) return node;
      }
      return seed;
    }

    /* ── Work Experience ── */
    for (let i = 0; i < (opts.workExperience?.length || 0); i++) {
      const we = opts.workExperience[i];
      const prevCount = document.querySelectorAll('[data-automation-id="formField-jobTitle"]').length;
      const addBtn = findAddBtn(['work experience', 'experience'])
        || ([...document.querySelectorAll('[data-automation-id="add-button"]')].filter(b => b.offsetParent)[0]);
      if (!addBtn) { log.push(`⚠ WE Add btn not found (entry ${i})`); break; }
      addBtn.click();
      if (!await waitForNewField('formField-jobTitle', prevCount)) { log.push(`⚠ WE form didn't open (entry ${i})`); continue; }
      const seed  = lastEmptyContainer('formField-jobTitle');
      if (!seed)  { log.push(`⚠ WE panel not found (entry ${i})`); continue; }
      const panel = findPanel(seed, 'formField-jobTitle');
      const pf    = fid => panel.querySelector(`[data-automation-id="${fid}"]`);
      if (we.title)    await wdText(pf('formField-jobTitle'),    we.title);
      if (we.company)  await wdText(pf('formField-companyName'), we.company);
      if (we.location) await wdText(pf('formField-location'),    we.location);
      if (we.current) {
        const cb = pf('formField-currentlyWorkHere')?.querySelector('input[type="checkbox"]');
        if (cb && !cb.checked) { cb.click(); await wait(300); filled++; log.push('Currently work here ✓'); }
      }
      if (we.startMonth && we.startYear)
        await wdDate(pf('formField-startDate'), we.startMonth, we.startYear);
      if (!we.current && we.endMonth && we.endYear)
        await wdDate(pf('formField-endDate'), we.endMonth, we.endYear);
      if (we.description)
        await wdText(pf('formField-roleDescription'), we.description);
      await wait(600);
    }

    /* ── Education ── */
    for (let i = 0; i < (opts.education?.length || 0); i++) {
      const edu = opts.education[i];
      const prevCount = document.querySelectorAll('[data-automation-id="formField-school"]').length;
      const addBtn = findAddBtn(['education'])
        || ([...document.querySelectorAll('[data-automation-id="add-button"]')].filter(b => b.offsetParent)[1]);
      if (!addBtn) { log.push(`⚠ Edu Add btn not found (entry ${i})`); break; }
      addBtn.click();
      if (!await waitForNewField('formField-school', prevCount)) { log.push(`⚠ Edu form didn't open (entry ${i})`); continue; }
      const seed  = lastEmptyContainer('formField-school');
      if (!seed)  { log.push(`⚠ Edu panel not found (entry ${i})`); continue; }
      const panel = findPanel(seed, 'formField-school');
      const pf    = fid => panel.querySelector(`[data-automation-id="${fid}"]`);

      if (edu.school) {
        const stop = /^(university|college|institute|of|the|at|in|and|for|state|school|technology|science|management|business|engineering|national|international|academy|faculty)$/i;
        const words = edu.school.replace(/[,.()\-]/g, ' ').split(/\s+/).filter(w => w.length >= 4 && !stop.test(w));
        const kw = words[0] || edu.school.slice(0, 12);
        log.push(`School search: "${kw}" for "${edu.school}"`);
        await wdSearchSelect(pf('formField-school'), kw, [edu.school.slice(0, 10), edu.school]);
      }

      if (edu.degree) {
        const dl = edu.degree.toLowerCase();
        let dv = edu.degree;
        if (dl.includes('master') || dl.includes('m.s') || dl.includes('m.e')) dv = "Master's Degree";
        else if (dl.includes('bachelor') || dl.includes('b.s') || dl.includes('b.e') || dl.includes('btech')) dv = "Bachelor's Degree";
        else if (dl.includes('phd') || dl.includes('doctor')) dv = 'Doctorate';
        else if (dl.includes('associate')) dv = "Associate's Degree";
        await wdDropdown(pf('formField-degree'), dv, ["Master's Degree", "Bachelor's Degree"]);
      }

      if (edu.major) {
        const fosCtr = pf('formField-fieldOfStudy');
        if (fosCtr) {
          if (fosCtr.querySelector('[data-automation-id="multiselectInputContainer"]'))
            await wdSearchSelect(fosCtr, edu.major, ['Computer Science', 'Computer Engineering']);
          else if (!isDropdownFilled(fosCtr))
            await wdDropdown(fosCtr, edu.major);
        }
      }

      if (edu.gpa)      await wdText(pf('formField-gradeAverage'),      edu.gpa);
      if (edu.startYear) await wdDate(pf('formField-firstYearAttended'), null, edu.startYear);
      if (edu.endYear)   await wdDate(pf('formField-lastYearAttended'),  null, edu.endYear);
      await wait(600);
    }

    /* ── Skills ── */
    const skillsCtr = getField('formField-skills');
    if (skillsCtr && opts.skills?.length) await wdSkills(skillsCtr, opts.skills);

    /* ── LinkedIn ── */
    const linkedinCtr = getField('formField-linkedInAccount');
    if (linkedinCtr) await wdText(linkedinCtr, opts.linkedin);

    /* ── Resume upload ── */
    if (opts.resumeB64) {
      function makeResumeFile() {
        const bin = atob(opts.resumeB64), u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        return new File([u8], opts.resumeFilename || 'resume.pdf', { type: 'application/pdf' });
      }
      function injectResume(inp) {
        const dt = new DataTransfer();
        dt.items.add(makeResumeFile());
        inp.files = dt.files;
        const rk = Object.keys(inp).find(k => k.startsWith('__reactProps'));
        if (rk && inp[rk].onChange) {
          inp[rk].onChange({ target: inp, currentTarget: inp, type: 'change',
                             bubbles: true, preventDefault() {}, stopPropagation() {} });
        }
        inp.dispatchEvent(new Event('change', { bubbles: true }));
        hl(inp); filled++; log.push('Resume uploaded');
      }
      let rfi = document.querySelector('[data-automation-id="attachments-FileUpload"] input[type="file"]')
              || document.querySelector('input[type="file"]');
      if (rfi) { injectResume(rfi); }
      else {
        const selBtn = document.querySelector('[data-automation-id="select-files"]');
        if (selBtn) {
          selBtn.click(); await wait(800);
          rfi = document.querySelector('input[type="file"]');
          if (rfi) injectResume(rfi);
        }
        if (!rfi) log.push('Resume: no file input found');
      }
    }

    log.push(`--- Page 2 done: filled=${filled} skipped=${skipped} ---`);
  }

  /* Page 3 — Application Questions (GUID-based dynamic field IDs) */
  async function fillPage3() {
    log.push('=== Page 3: Application Questions ===');

    const patterns = [
      [/worked.*ibm|subsidiary.*ibm/i,                              opts.workedForIBM    || 'No'],
      [/work auth.*outside|authoriz.*outside/i,                     opts.workAuthOutside || 'No'],
      [/require.*work auth|require.*sponsor|need.*visa/i,           opts.requireSponsorship || 'No'],
      [/work.*authoriz.*country|authoriz.*country.*origin/i,        opts.requireSponsorship || 'No'],
      [/willing.*relocat/i,                                         opts.willingToRelocate || 'No'],
      [/certif|acknowledg|by selecting.*yes|i certify/i,           'Yes'],
      [/18 years|18\+|legal age/i,                                  'Yes'],
      [/background check/i,                                          'Yes'],
      [/currently.*authoriz|legal.*right.*work|eligible.*work/i,    'Yes'],
      [/sponsorship.*now|will.*require.*sponsor/i,                  opts.requireSponsorship || 'No'],
    ];

    // MUST use for...of — forEach does not await async callbacks
    for (const container of document.querySelectorAll('[data-automation-id^="formField-"]')) {
      if (isDropdownFilled(container)) { skipped++; continue; }
      const qEl   = container.querySelector('[data-automation-id="richText"]')
        || container.querySelector('label,legend');
      const qText = qEl?.textContent?.trim() || '';
      if (!qText) continue;
      let answer = null;
      for (const [pat, ans] of patterns) {
        if (pat.test(qText)) { answer = ans; break; }
      }
      if (!answer) { log.push(`⚠ No answer for: "${qText.slice(0, 60)}"`); continue; }
      if      (container.querySelector('input[type="radio"]'))
        await wdRadio(container, answer);
      else if (container.querySelector('[data-automation-id="multiselectInputContainer"]'))
        await wdSearchSelect(container, answer, ['Yes', 'No']);
      else if (container.querySelector('button'))
        await wdDropdown(container, answer, ['Yes', 'No']);
      else {
        const inp = container.querySelector('input[type="text"],textarea');
        if (inp && !isTextFilled(inp)) {
          reactSet(inp, answer);
          inp.dispatchEvent(new Event('input', { bubbles: true }));
          hl(inp); filled++;
        }
      }
      await wait(400);
    }
    log.push(`--- Page 3 done: filled=${filled} skipped=${skipped} ---`);
  }

  /* Page 4 — EEO / Voluntary Disclosures
     KEY: All 4 EEO dropdowns share ONE Workday listbox — all options for all
     four fields appear together. We scope by filtering to field-specific terms. */
  async function fillPage4() {
    log.push('=== Page 4: EEO Disclosures ===');

    const eeoFields = [
      {
        id: 'formField-gender',
        value: opts.gender || '',
        terms: ['female', 'male'],
        preferNot: ['not wish', 'prefer not', 'choose not'],
      },
      {
        id: 'formField-ethnicity',
        value: opts.ethnicity || '',
        terms: ['alaska native', 'asian', 'black or african', 'hispanic or latino', 'native hawaiian', 'two or more', 'white', 'not wish'],
        preferNot: ['not wish', 'prefer not', 'choose not'],
      },
      {
        id: 'formField-hispanicOrLatino',
        value: /hispanic|latino/i.test(opts.ethnicity || '') ? 'Yes' : 'No',
        terms: ['yes', 'no'],
        preferNot: [],
      },
      {
        id: 'formField-veteranStatus',
        value: opts.veteran || '',
        terms: ['protected veteran', 'not a protected', 'not a veteran', 'do not wish'],
        preferNot: ['not wish', 'prefer not'],
      },
    ];

    for (const field of eeoFields) {
      const container = getField(field.id);
      if (!container) { log.push(`${field.id} not found`); continue; }
      if (isDropdownFilled(container)) { skipped++; log.push(`SKIP ${field.id}`); continue; }
      const btn = container.querySelector('button');
      if (!btn) { log.push(`${field.id}: no button`); continue; }
      btn.click();
      await wait(500);
      const allOpts = await waitForOptions(3500);
      if (!allOpts.length) { log.push(`${field.id}: no options`); closeDropdown(); continue; }
      const scoped = allOpts.filter(o => {
        const t = o.textContent.trim().toLowerCase();
        return field.terms.some(term => t.includes(term));
      });
      const useOpts = scoped.length
        ? scoped
        : allOpts.filter(o => !/^select one$/i.test(o.textContent.trim()));
      let match = field.value ? findBestOption(useOpts, field.value) : null;
      if (!match && field.preferNot.length) {
        match = useOpts.find(o => field.preferNot.some(t => o.textContent.toLowerCase().includes(t)));
      }
      if (match) {
        match.click(); await wait(500);
        hl(container); filled++;
        log.push(`EEO ${field.id} = "${match.textContent.trim().slice(0, 60)}"`);
      } else {
        closeDropdown();
        log.push(`EEO ${field.id}: no match for "${field.value}"`);
      }
      await wait(400);
    }
    log.push(`--- Page 4 done: filled=${filled} skipped=${skipped} ---`);
  }

  /* Page 5 — Disability Self-Identification */
  async function fillPage5() {
    log.push('=== Page 5: Disability ===');
    const nameCtr = getField('formField-name');
    if (nameCtr) await wdText(nameCtr, [opts.first, opts.last].filter(Boolean).join(' '));
    const today   = new Date();
    const dateCtr = getField('formField-dateSignedOn');
    if (dateCtr) await wdDate(dateCtr, String(today.getMonth() + 1), String(today.getFullYear()), String(today.getDate()));
    const disCtr  = getField('formField-disabilityStatus');
    if (disCtr)   await wdRadio(disCtr, opts.disability || 'No, I do not have a disability');
    log.push(`--- Page 5 done: filled=${filled} skipped=${skipped} ---`);
  }

  /* ── ROUTER — detect Workday page and dispatch ── */
  async function run() {
    log.push(`JobFill — ${document.title}`);
    const hf = id => !!document.querySelector(`[data-automation-id="${id}"]`);
    try {
      if      (document.querySelector('[data-automation-id="applyFlowMyInfoPage"]'))              await fillPage1();
      else if (document.querySelector('[data-automation-id="applyFlowMyExpPage"]'))               await fillPage2();
      else if (document.querySelector('[data-automation-id="applyFlowPrimaryQuestionsPage"]'))    await fillPage3();
      else if (document.querySelector('[data-automation-id="applyFlowVoluntaryDisclosuresPage"]')) await fillPage4();
      else if (document.querySelector('[data-automation-id="applyFlowSelfIdentifyPage"]'))         await fillPage5();
      // Fallback: field-presence detection (non-standard Workday tenants)
      else if (hf('formField-legalName--firstName') || hf('formField-phoneType')) await fillPage1();
      else if (hf('formField-gender') || hf('formField-ethnicity'))                await fillPage4();
      else if (hf('formField-disabilityStatus'))                                    await fillPage5();
      else if (hf('formField-linkedInAccount') || hf('formField-skills'))          await fillPage2();
      else                                                                           await fillPage3();
    } catch (err) {
      log.push(`ERROR: ${err.message}`);
      console.error('JobFill error:', err);
    }
    log.push(`=== Done: ${filled} filled, ${skipped} skipped ===`);
    return { filled, skipped, log };
  }

  return run();
}



/* ─────────────────────────────────────────────────────────────────
   SCAN ALL FIELDS (injected)
───────────────────────────────────────────────────────────────── */
function scanAllFields() {
  const results = [];
  function getLabel(el) {
    if (el.id) {
      const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (l) return l.textContent.trim();
    }
    const fp = el.closest('[data-automation-id^="formField-"]');
    if (fp) { const l = fp.querySelector('label'); if (l) return l.textContent.trim(); }
    return el.getAttribute('aria-label') || el.placeholder || el.name;
  }
  document.querySelectorAll(
    'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="file"]),' +
    'textarea, select'
  ).forEach(el => {
    if (!el.offsetParent && el.type !== 'radio' && el.type !== 'checkbox') return;
    const label = getLabel(el);
    if (!label) return;
    results.push({
      label, type: el.tagName === 'SELECT' ? 'select' : el.tagName === 'TEXTAREA' ? 'textarea' : el.type,
      name: el.name || el.id, required: el.required || label.includes('*'), value: el.value
    });
  });
  return results.slice(0, 40);
}

function mapFieldValue(label, name, type, fm) {
  const l = (label || name || '').toLowerCase();
  if (/first.?name|given/i.test(l))                              return fm.first    || '';
  if (/last.?name|surname|family/i.test(l))                     return fm.last     || '';
  if (/email/i.test(l))                                          return profile.email || '';
  if (/phone|mobile|cell/i.test(l))                             return fm.phone    || '';
  if (/address.*(1|one|line|street)|^street$|^address$/i.test(l)) return fm.addr1  || '';
  if (/address.*(2|two|apt|suite|unit)/i.test(l))               return fm.addr2    || '';
  if (/\bcity\b/i.test(l))                                       return fm.city     || '';
  if (/state|province/i.test(l))                                 return fm.state    || '';
  if (/zip|postal/i.test(l))                                     return fm.zip      || '';
  if (/country/i.test(l))                                        return fm.country  || '';
  if (/linkedin/i.test(l))                                       return fm.linkedin || '';
  if (/github/i.test(l))                                         return fm.github   || '';
  if (/website|portfolio/i.test(l))                              return fm.website  || '';
  if (/salary|compensation/i.test(l))                           return profile.salary || '';
  if (/work.?auth|visa|sponsor/i.test(l))                       return profile.workauth || '';
  if (/gender/i.test(l))                                         return fm.gender    || '';
  if (/ethnicity|race/i.test(l))                                 return fm.ethnicity || '';
  if (/veteran/i.test(l))                                        return fm.veteran   || '';
  if (/disability/i.test(l))                                     return fm.disability || '';
  return '';
}

function renderPreview(fields) {
  document.getElementById('aiWrap').classList.add('hidden');
  const grid = document.getElementById('fieldGrid'), count = document.getElementById('fieldCount');
  grid.innerHTML = '';
  const fm      = buildFillMap();
  const missing = fields.filter(f => f.required && !mapFieldValue(f.label, f.name, f.type, fm)).length;
  count.textContent = `${fields.length} fields${missing ? ` · ${missing} required empty` : ''}`;
  fields.forEach(f => {
    const val      = f.value || mapFieldValue(f.label, f.name, f.type, fm);
    const reqMiss  = f.required && !val;
    const card     = document.createElement('div');
    card.className = 'field-card' + (reqMiss ? ' req-missing' : '');
    const tc = f.type === 'select' ? 'select' : f.type === 'radio' ? 'radio' :
               f.type === 'checkbox' ? 'checkbox' : f.type === 'textarea' ? 'textarea' : 'text';
    card.innerHTML = `<div class="fc-type-badge">${tc}</div>
      <div class="fc-label">${esc(f.label)}${f.required ? '<span class="req-star">*</span>' : ''}</div>
      <div class="fc-value">${val ? esc(val) : reqMiss ? '<em class="req-empty">req-empty</em>' : '<em>empty</em>'}</div>`;
    grid.appendChild(card);
  });
  document.getElementById('previewWrap').classList.remove('hidden');
}

/* ─────────────────────────────────────────────────────────────────
   INJECT FILL  — runs inside the page via executeScript
   ALL helper functions must be defined INSIDE this function
   because executeScript serialises it as a standalone function.
───────────────────────────────────────────────────────────────── */
function injectFill(fillMap, opts) {
  const HIGHLIGHT  = opts.highlight !== false;
  const SKIP       = opts.skipFilled !== false;
  const log        = [];
  let   filled     = 0;

  /* ── utilities ──────────────────────────────────────────────── */
  const wait = ms => new Promise(r => setTimeout(r, ms));

  function hl(el) {
    if (!HIGHLIGHT || !el) return;
    el.style.transition = 'box-shadow .3s';
    el.style.boxShadow  = '0 0 0 2px rgba(99,102,241,.7)';
    setTimeout(() => { el.style.boxShadow = ''; }, 2500);
  }

  /* Trigger React-controlled input properly.
     Uses the native value setter so React's onChange fires. */
  function reactSet(inp, val) {
    const proto = inp.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) {
      setter.call(inp, val);
    } else {
      inp.value = val;
    }
  }

  /* Type text into an input – tries React native setter first,
     falls back to execCommand character-by-character */
  async function wdType(inp, val) {
    if (!inp || val === null || val === undefined || val === '') return false;
    if (SKIP && inp.value.trim()) return false;

    inp.focus();
    inp.click();
    await wait(50);

    // Clear
    try { document.execCommand('selectAll', false); document.execCommand('delete', false); }
    catch (e) { reactSet(inp, ''); inp.dispatchEvent(new Event('input', { bubbles: true })); }
    await wait(30);

    // Set via React native setter (most reliable for Workday)
    try {
      reactSet(inp, String(val));
      inp.dispatchEvent(new InputEvent('input',  { bubbles: true, inputType: 'insertText', data: String(val) }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
      await wait(50);
      // Verify it stuck – if not, fall through to char-by-char
      if (inp.value.trim()) {
        inp.dispatchEvent(new FocusEvent('blur',    { bubbles: true }));
        inp.dispatchEvent(new FocusEvent('focusout',{ bubbles: true }));
        hl(inp); filled++;
        return true;
      }
    } catch (e) { /* fall through */ }

    // Fallback: character by character
    reactSet(inp, '');
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    for (const ch of String(val)) {
      try { document.execCommand('insertText', false, ch); }
      catch (e2) {
        reactSet(inp, inp.value + ch);
        inp.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: ch }));
      }
      await wait(12);
    }
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    inp.dispatchEvent(new FocusEvent('blur',    { bubbles: true }));
    inp.dispatchEvent(new FocusEvent('focusout',{ bubbles: true }));
    hl(inp); filled++;
    return true;
  }

  /* Get currently visible promptOption elements */
  function getPromptOptions() {
    return [...document.querySelectorAll('[data-automation-id="promptOption"]')]
      .filter(o => o.offsetParent !== null);
  }

  /* Fuzzy option match */
  function findOption(options, value) {
    const vl = value.toLowerCase();
    return options.find(o => o.textContent.trim().toLowerCase() === vl)
      || options.find(o => o.textContent.trim().toLowerCase().startsWith(vl))
      || options.find(o => o.textContent.trim().toLowerCase().includes(vl))
      || options.find(o => vl.includes(o.textContent.trim().toLowerCase()));
  }

  /* Close any open dropdown */
  function closeDropdown() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
  }

  /* Poll for promptOptions to appear (max ~3 s) */
  async function waitForOptions(maxMs = 3000) {
    const step = 150;
    for (let elapsed = 0; elapsed < maxMs; elapsed += step) {
      const opts = getPromptOptions();
      if (opts.length > 0) return opts;
      await wait(step);
    }
    return [];
  }

  /* ── Find Add button by section heading (dynamic across tenants) ── */
  function findSectionAddBtn(keywords, fallbackIndex = 0) {
    const kws = (Array.isArray(keywords) ? keywords : [keywords]).map(k => k.toLowerCase());
    const selectors = ['h2','h3','h4','h5','legend',
      '[data-automation-id*="sectionHeader"]',
      '[data-automation-id*="headerTitle"]',
      '[data-automation-id*="Header"]',
      '[class*="section-title"]','[class*="sectionTitle"]'];

    for (const sel of selectors) {
      for (const el of document.querySelectorAll(sel)) {
        const txt = el.textContent.trim().toLowerCase();
        if (!kws.some(kw => txt.includes(kw))) continue;
        let node = el.parentElement;
        for (let d = 0; d < 15; d++) {
          if (!node) break;
          const btn = node.querySelector('[data-automation-id="add-button"]');
          if (btn && btn.offsetParent !== null) return btn;
          node = node.parentElement;
        }
      }
    }
    // Positional fallback
    const allVisible = [...document.querySelectorAll('[data-automation-id="add-button"]')]
      .filter(b => b.offsetParent !== null);
    return allVisible[fallbackIndex] || null;
  }

  /* ── TEXT field by automation ID ──────────────────────────────── */
  async function wdText(formFieldId, value) {
    if (!value) return;
    const container = document.querySelector(`[data-automation-id="${formFieldId}"]`);
    if (!container) { log.push(`${formFieldId} not found`); return; }
    const inp = container.querySelector('input[type="text"],input[type="email"],input[type="tel"],textarea');
    if (!inp) { log.push(`no input in ${formFieldId}`); return; }
    if (SKIP && inp.value.trim()) { log.push(`SKIP ${formFieldId}`); return; }
    const ok = await wdType(inp, value);
    if (ok) log.push(`${formFieldId} = "${String(value).slice(0, 50)}"`);
  }

  /* ── DROPDOWN (button → promptOption list) ────────────────────── */
  async function wdDropdown(formFieldId, value, fallbacks = []) {
    if (!value && !fallbacks.length) return;
    const container = document.querySelector(`[data-automation-id="${formFieldId}"]`);
    if (!container) { log.push(`${formFieldId} not found`); return; }

    if (SKIP) {
      const already = container.querySelector('[aria-selected="true"]') ||
                      container.querySelector('[data-automation-id="selectedItem"]');
      const btn     = container.querySelector('button');
      const btnTxt  = btn?.textContent.trim() || '';
      if (already || (btnTxt && !/select one/i.test(btnTxt) && btn?.getAttribute('aria-expanded') !== 'true')) {
        log.push(`SKIP ${formFieldId} already filled`);
        return;
      }
    }

    const btn = container.querySelector('button');
    if (!btn) { log.push(`no button in ${formFieldId}`); return; }

    for (const tryVal of [value, ...fallbacks].filter(Boolean)) {
      btn.click();
      const options = await waitForOptions(3000);
      const match   = findOption(options, tryVal);
      if (match) {
        match.click();
        await wait(500);
        hl(container); filled++;
        log.push(`${formFieldId} = "${tryVal}"`);
        return;
      }
      closeDropdown();
      await wait(400);
    }
    log.push(`${formFieldId}: no match for [${[value, ...fallbacks].join(', ')}]`);
  }

  /* ── MULTI-SELECT (search box → promptOption) ─────────────────── */
  async function wdMultiSelect(formFieldId, value, fallbacks = []) {
    if (!value && !fallbacks.length) return;
    const container = document.querySelector(`[data-automation-id="${formFieldId}"]`);
    if (!container) { log.push(`${formFieldId} not found`); return; }

    if (SKIP) {
      const aria = container.querySelector('[data-automation-id="promptAriaInstruction"]');
      if (aria && aria.textContent && !/^0 items/i.test(aria.textContent)) {
        log.push(`SKIP ${formFieldId} ${aria.textContent.trim()}`);
        return;
      }
    }

    const trigger = container.querySelector('[data-automation-id="multiselectInputContainer"]') || container;

    for (const tryVal of [value, ...fallbacks].filter(Boolean)) {
      trigger.click();
      await wait(600);

      // Search input may appear as a portal outside the container
      const searchInp = document.querySelector('input[placeholder="Search"]')
        || [...document.querySelectorAll('input[type="text"]')]
            .find(i => i.offsetParent !== null && i.placeholder.toLowerCase().includes('search'));

      if (!searchInp) { log.push(`${formFieldId}: no search input`); break; }

      searchInp.focus();
      searchInp.click();
      await wait(100);

      // Clear and type
      try { document.execCommand('selectAll', false); document.execCommand('delete', false); }
      catch (e) { reactSet(searchInp, ''); searchInp.dispatchEvent(new Event('input', { bubbles: true })); }

      for (const ch of String(tryVal)) {
        try { document.execCommand('insertText', false, ch); }
        catch (e) {
          reactSet(searchInp, searchInp.value + ch);
          searchInp.dispatchEvent(new InputEvent('input', { bubbles: true, data: ch }));
        }
        await wait(18);
      }

      const options = await waitForOptions(2500);
      const sl      = tryVal.toLowerCase();
      const match   = options.find(o => o.textContent.trim().toLowerCase() === sl)
        || options.find(o => o.textContent.trim().toLowerCase().startsWith(sl))
        || options.find(o => o.textContent.trim().toLowerCase().includes(sl));

      if (match) {
        match.click();
        await wait(400);
        closeDropdown();
        await wait(300);
        hl(container); filled++;
        log.push(`${formFieldId} = "${match.textContent.trim()}"`);
        return;
      }

      // No match: try Enter (adds free-text in some fields) then close
      searchInp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
      searchInp.dispatchEvent(new KeyboardEvent('keyup',   { key: 'Enter', keyCode: 13, bubbles: true }));
      await wait(300);
      closeDropdown();
      await wait(400);
      reactSet(searchInp, '');
      searchInp.dispatchEvent(new Event('input', { bubbles: true }));
    }
    log.push(`${formFieldId}: no match for [${[value, ...fallbacks].join(', ')}]`);
  }

  /* ── DATE field ───────────────────────────────────────────────── */
  async function wdDate(formFieldId, dateStr, format = 'MY') {
    if (!dateStr) return;
    const container = document.querySelector(`[data-automation-id="${formFieldId}"]`);
    if (!container) { log.push(`${formFieldId} date not found`); return; }

    const months = { jan:'01',feb:'02',mar:'03',apr:'04',may:'05',jun:'06',
                     jul:'07',aug:'08',sep:'09',oct:'10',nov:'11',dec:'12' };

    const yearM = dateStr.match(/20\d{2}|19\d{2}/);
    const year  = yearM?.[0];
    const monM  = dateStr.match(/jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/i);
    let month   = monM ? months[monM[0].toLowerCase()] : null;
    if (!month) {
      const numM = dateStr.match(/\b(1[0-2]|0?[1-9])\b/);
      if (numM) month = numM[1].padStart(2, '0');
    }

    async function typeDate(inputAid, val) {
      const inp = container.querySelector(`[data-automation-id="${inputAid}"]`);
      if (!inp) return;
      inp.focus(); inp.click(); await wait(50);
      try { document.execCommand('selectAll', false); document.execCommand('delete', false); }
      catch (e) { reactSet(inp, ''); }
      for (const ch of String(val)) {
        try { document.execCommand('insertText', false, ch); }
        catch (e) {
          reactSet(inp, inp.value + ch);
          inp.dispatchEvent(new InputEvent('input', { bubbles: true }));
        }
        await wait(18);
      }
      inp.dispatchEvent(new Event('change', { bubbles: true }));
      await wait(50);
    }

    if (format === 'Y') {
      if (year) {
        await typeDate('dateSectionYear-input', year);
        const y = container.querySelector('[data-automation-id="dateSectionYear-input"]');
        if (y) y.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
        hl(container); filled++;
        log.push(`${formFieldId} = ${year}`);
      }
    } else if (format === 'MY') {
      if (month) await typeDate('dateSectionMonth-input', month);
      await wait(100);
      if (year)  await typeDate('dateSectionYear-input', year);
      await wait(100);
      if (year || month) { hl(container); filled++; log.push(`${formFieldId} = ${dateStr}`); }
    } else if (format === 'MDY') {
      const today = new Date();
      const m = String(today.getMonth() + 1).padStart(2, '0');
      const d = String(today.getDate()).padStart(2, '0');
      const y = String(today.getFullYear());
      await typeDate('dateSectionMonth-input', m);
      await wait(100);
      await typeDate('dateSectionDay-input', d);
      await wait(100);
      await typeDate('dateSectionYear-input', y);
      hl(container); filled++; log.push(`${formFieldId} = today`);
    }
  }

  /* ── RADIO field ──────────────────────────────────────────────── */
  async function wdRadio(formFieldId, value) {
    const container = document.querySelector(`[data-automation-id="${formFieldId}"]`);
    if (!container) { log.push(`radio ${formFieldId} not found`); return; }
    const radios = [...container.querySelectorAll('input[type="radio"]')];
    if (!radios.length) { log.push(`no radios in ${formFieldId}`); return; }
    if (SKIP && radios.some(r => r.checked)) { log.push(`SKIP radio ${formFieldId}`); return; }

    const wantTrue  = /^(yes|true|1)$/i.test(value);
    const wantFalse = /^(no|false|0)$/i.test(value);
    let target = wantTrue  ? radios.find(r => r.value === 'true')
               : wantFalse ? radios.find(r => r.value === 'false')
               : null;

    if (!target) {
      const vl = value.toLowerCase();
      for (const r of radios) {
        const lbl = document.querySelector(`label[for="${CSS.escape(r.id)}"]`);
        if (lbl?.textContent.toLowerCase().includes(vl) || r.value.toLowerCase().includes(vl)) {
          target = r; break;
        }
      }
    }
    if (!target) { log.push(`no option "${value}" in ${formFieldId}`); return; }
    const clickEl = document.querySelector(`label[for="${CSS.escape(target.id)}"]`) || target.closest('label') || target;
    clickEl.click();
    await wait(200);
    hl(container); filled++;
    log.push(`radio ${formFieldId} = "${value}"`);
  }

  /* ── RESUME UPLOAD ────────────────────────────────────────────── */
  async function wdUploadResume() {
    if (!opts.resumeB64) return;
    function makeFile() {
      const cat = atob(opts.resumeB64), a = new Uint8Array(cat.length);
      for (let i = 0; i < cat.length; i++) a[i] = cat.charCodeAt(i);
      return new File([a], opts.resumeFilename || 'resume.pdf', { type: 'application/pdf' });
    }
    function inject(inp) {
      const dt = new DataTransfer();
      dt.items.add(makeFile());
      inp.files = dt.files;
      const pk = Object.keys(inp).find(k => k.startsWith('__reactProps'));
      if (pk) {
        const e = { target: inp, currentTarget: inp, type: 'change', bubbles: true,
                    preventDefault() {}, stopPropagation() {} };
        if (inp[pk].onChange) inp[pk].onChange(e);
      }
      inp.dispatchEvent(new Event('change', { bubbles: true }));
      hl(inp); filled++;
      log.push('Resume uploaded');
    }
    let fi = document.querySelector('[data-automation-id="attachments-FileUpload"] input[type="file"]')
           || document.querySelector('input[type="file"]');
    if (fi) { inject(fi); return; }
    const btn = document.querySelector('[data-automation-id="select-files"]');
    if (btn) {
      btn.click(); await wait(800);
      fi = document.querySelector('input[type="file"]');
      if (fi) { inject(fi); return; }
    }
    log.push('resume: no file input found');
  }

  /* ═══════════════════════════════════════════════════════════════
     PAGE 1 — My Information
  ═══════════════════════════════════════════════════════════════ */
  async function fillPage1() {
    log.push('--- Page 1: My Information ---');

    // Name fields
    await wdText('formField-legalName--firstName', fillMap['first name']);
    await wdText('formField-legalName--lastName',  fillMap['last name']);
    await wdText('formField-legalName--middleName', '');   // intentionally blank

    // Address
    await wdText('formField-addressLine1', fillMap['address line 1']);
    await wdText('formField-addressLine2', fillMap['address line 2']);
    await wdText('formField-city',         fillMap['city']);
    await wdText('formField-postalCode',   fillMap['zip']);

    // Phone — Workday wants 10 digits with no country code
    const rawPhone = (fillMap['phone'] || '').replace(/\D/g, '');
    const phone10  = rawPhone.length === 11 && rawPhone.startsWith('1')
      ? rawPhone.slice(1) : rawPhone;
    await wdText('formField-phoneNumber', phone10);
    await wdText('formField-extension', '');

    // Country dropdown (button type) — MUST come before State
    await wdDropdown('formField-country', 'United States', ['United States of America']);
    // Wait for State options to load via AJAX after country change
    await wait(2500);

    // State dropdown
    await wdDropdown('formField-countryRegion', fillMap['state'] || 'New York', []);

    // Phone Device Type
    await wdDropdown('formField-phoneType', fillMap['phone device type'] || 'Mobile',
      ['Mobile', 'Landline', 'Personal', 'Home']);

    // How Did You Hear About Us (multi-select)
    await wdMultiSelect('formField-source', 'LinkedIn',
      ['Red Hat Jobs Site', 'Career Site', 'Social Media', 'Job Boards Website', 'Professional Network']);

    // Have you ever worked for Red Hat? (radio: true/false)
    await wdRadio('formField-candidateIsPreviousWorker', 'No');
  }

  /* ═══════════════════════════════════════════════════════════════
     PAGE 2 — My Experience
  ═══════════════════════════════════════════════════════════════ */
  async function fillPage2() {
    log.push('--- Page 2: My Experience ---');

    /* ── Work Experience ─────────────────────────────────────── */
    const weEntries = opts.workExperience || [];
    if (weEntries.length) {
      for (let i = 0; i < weEntries.length; i++) {
        const entry = weEntries[i];

        // Re-query every iteration — after 1st entry the button is a new DOM node
        const addBtn = findSectionAddBtn(['work experience', 'experience'], 0);
        if (!addBtn) { log.push(`⚠ Work Exp Add btn not found (entry ${i})`); break; }

        addBtn.click();
        await wait(1800);

        // Confirm form opened
        const jt = document.querySelector('[data-automation-id="formField-jobTitle"]');
        if (!jt) { log.push(`⚠ WE form did not open (entry ${i})`); break; }

        await wdText('formField-jobTitle',   entry.title    || '');
        await wdText('formField-companyName', entry.company  || '');
        await wdText('formField-location',    entry.location || '');

        // "Currently work here" checkbox
        if (entry.isCurrent) {
          const cbField = document.querySelector('[data-automation-id="formField-currentlyWorkHere"]');
          if (cbField) {
            const cb = cbField.querySelector('input[type="checkbox"]') || cbField.querySelector('input');
            if (cb && !cb.checked) { cb.click(); await wait(300); filled++; log.push('Currently work here ✓'); }
          }
        }

        await wdDate('formField-startDate', entry.startDate, 'MY');
        if (!entry.isCurrent) await wdDate('formField-endDate', entry.endDate, 'MY');

        if (entry.bullets?.length) {
          await wdText('formField-roleDescription', entry.bullets.slice(0, 3).join('\n'));
        }

        await wait(700);   // let Workday register the row before clicking Add again
      }
    } else {
      log.push('⚠ Work Experience: no structured data');
    }

    /* ── Education ───────────────────────────────────────────── */
    const eduEntries = opts.education || [];
    if (eduEntries.length) {
      for (let i = 0; i < eduEntries.length; i++) {
        const entry = eduEntries[i];

        // Re-query every iteration
        const addBtn = findSectionAddBtn(['education'], 1);
        if (!addBtn) { log.push(`⚠ Education Add btn not found (entry ${i})`); break; }

        addBtn.click();
        await wait(1800);

        const sf = document.querySelector('[data-automation-id="formField-school"]');
        if (!sf) { log.push(`⚠ Education form did not open (entry ${i})`); break; }

        // School multi-select — strip noise words for the search query
        const schoolSearch = (entry.school || '')
          .replace(/,/g, '')
          .replace(/\b(university|college|institute|of technology)\b/gi, '')
          .trim().slice(0, 20) || entry.school;
        await wdMultiSelect('formField-school', schoolSearch,
          [entry.school, 'Binghamton', 'Gujarat']);

        // Degree dropdown
        const degMap = {
          'master':   "Master's Degree", 'ms ': "Master's Degree", 'm.s': "Master's Degree",
          'bachelor': "Bachelor's Degree", 'b.e': "Bachelor's Degree", 'b.s': "Bachelor's Degree",
          'btech':    "Bachelor's Degree", 'be ': "Bachelor's Degree",
          'phd':      'Doctorate',          'doctor': 'Doctorate',
        };
        const dl = (entry.degree || '').toLowerCase();
        let degVal;
        for (const [k, v] of Object.entries(degMap)) { if (dl.includes(k)) { degVal = v; break; } }
        if (degVal) await wdDropdown('formField-degree', degVal,
          ["Master's Degree", "Bachelor's Degree", 'Doctorate']);

        if (entry.major) await wdMultiSelect('formField-fieldOfStudy', entry.major,
          ['Computer Science', 'Computer Engineering']);

        if (entry.gpa)       await wdText('formField-gradeAverage',     entry.gpa);
        if (entry.startDate) await wdDate('formField-firstYearAttended', entry.startDate, 'Y');
        if (entry.endDate)   await wdDate('formField-lastYearAttended',  entry.endDate,   'Y');

        await wait(700);
      }
    } else {
      log.push('⚠ Education: no structured data');
    }

    /* ── Skills multi-select ─────────────────────────────────── */
    const allSkills = (fillMap['skills'] || '').split(',').map(s => s.trim()).filter(Boolean);
    if (allSkills.length) {
      const skillsField = document.querySelector('[data-automation-id="formField-skills"]');
      if (skillsField) {
        const trigger = skillsField.querySelector('[data-automation-id="multiselectInputContainer"]')
          || skillsField;
        for (const skill of allSkills.slice(0, 15)) {
          trigger.click();
          await wait(600);
          const searchInp = document.querySelector('input[placeholder="Search"]')
            || [...document.querySelectorAll('input[type="text"]')]
                .find(i => i.offsetParent !== null && i.placeholder.toLowerCase().includes('search'));
          if (!searchInp) { log.push('⚠ Skills search not found'); break; }

          searchInp.focus(); searchInp.click(); await wait(100);
          try { document.execCommand('selectAll', false); document.execCommand('delete', false); }
          catch (e) { reactSet(searchInp, ''); searchInp.dispatchEvent(new Event('input', { bubbles: true })); }

          for (const ch of skill) {
            try { document.execCommand('insertText', false, ch); }
            catch (e) {
              reactSet(searchInp, searchInp.value + ch);
              searchInp.dispatchEvent(new InputEvent('input', { bubbles: true, data: ch }));
            }
            await wait(18);
          }

          const options = await waitForOptions(2000);
          const sl      = skill.toLowerCase();
          const match   = options.find(o => o.textContent.trim().toLowerCase() === sl)
            || options.find(o => o.textContent.trim().toLowerCase().startsWith(sl))
            || options.find(o => o.textContent.trim().toLowerCase().includes(sl));

          if (match) {
            match.click(); await wait(300); filled++;
            log.push(`Skill: "${skill}" → "${match.textContent.trim()}"`);
          } else if (options.length) {
            options[0].click(); await wait(300); filled++;
            log.push(`Skill (closest): "${skill}" → "${options[0].textContent.trim()}"`);
          } else {
            searchInp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
            searchInp.dispatchEvent(new KeyboardEvent('keyup',   { key: 'Enter', keyCode: 13, bubbles: true }));
            await wait(200);
            log.push(`⚠ Skill not in DB: "${skill}"`);
          }
          closeDropdown(); await wait(350);
        }
      } else {
        log.push('formField-skills not found');
      }
    }

    /* ── Resume upload ───────────────────────────────────────── */
    await wdUploadResume();

    /* ── LinkedIn ────────────────────────────────────────────── */
    await wdText('formField-linkedInAccount', fillMap['linkedin']);
  }

  /* ═══════════════════════════════════════════════════════════════
     PAGE 3 — Application Questions (dynamic IDs)
  ═══════════════════════════════════════════════════════════════ */
  async function fillPage3() {
    log.push('--- Page 3: Application Questions ---');
    const container = document.querySelector('[data-automation-id="applyFlowPrimaryQuestionsPage"]');
    if (!container) return;

    // Build a lowercase lookup map (skip override keys starting with !)
    const dm = {};
    Object.entries(fillMap).forEach(([k, v]) => { if (!k.startsWith('!') && v) dm[k.toLowerCase()] = v; });

    for (const field of container.querySelectorAll('[data-automation-id^="formField-"]')) {
      const aid     = field.getAttribute('data-automation-id');
      const richEl  = field.querySelector('[data-automation-id="richText"]');
      if (!richEl) continue;

      const question = richEl.textContent.trim().toLowerCase().replace(/\?/g, '').trim();
      let answer     = dm[question];

      // Fuzzy match against fill map keys
      if (!answer) {
        for (const [k, v] of Object.entries(dm)) {
          if (k.length >= 6 && (question.includes(k) || k.includes(question.slice(0, 20)))) {
            answer = v; break;
          }
        }
      }

      // Pattern-based fallbacks for common questions
      if (!answer) {
        if (/certif|acknowledg|by selecting yes/i.test(question))            answer = 'Yes';
        else if (/reloca/i.test(question))                                    answer = 'Yes';
        else if (/require.*sponsor|need.*visa|work.*authoriz.*country/i.test(question))
          answer = fillMap['require sponsorship'] || 'No';
        else if (/worked.*ibm|previously.*ibm|former.*employ/i.test(question)) answer = 'No';
        else if (/18 years|18\+|legal age/i.test(question))                   answer = 'Yes';
        else if (/background check/i.test(question))                          answer = 'Yes';
      }

      if (!answer) { log.push(`⚠ No answer for: "${richEl.textContent.trim().slice(0, 60)}"`); continue; }

      const hasRadio = !!field.querySelector('input[type="radio"]');
      const hasMulti = !!field.querySelector('[data-automation-id="multiselectInputContainer"]');
      const hasBtn   = !!field.querySelector('button');

      if (hasRadio)      await wdRadio(aid, answer);
      else if (hasMulti) await wdMultiSelect(aid, answer, ['Yes', 'No']);
      else if (hasBtn)   await wdDropdown(aid, answer, ['Yes', 'No', 'Select One']);
      else {
        const inp = field.querySelector('input[type="text"],textarea');
        if (inp) await wdType(inp, answer);
      }
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     PAGE 4 — Voluntary Disclosures
  ═══════════════════════════════════════════════════════════════ */
  async function fillPage4() {
    log.push('--- Page 4: Voluntary Disclosures ---');

    const genderMap = {
      'male':       'Male',
      'female':     'Female',
      'non-binary': 'Non-binary or Third Gender',
      'prefer not': 'I choose not to self-identify',
    };
    const gKey = (fillMap['gender'] || '').toLowerCase();
    let gVal = Object.entries(genderMap).find(([k]) => gKey.includes(k))?.[1]
      || fillMap['gender'] || 'I choose not to self-identify';
    await wdDropdown('formField-gender', gVal,
      ['Male', 'Female', 'I choose not to self-identify']);

    const ethMap = {
      'asian':       'Asian (Not Hispanic or Latino)',
      'white':       'White (Not Hispanic or Latino)',
      'black':       'Black or African American',
      'hispanic':    'Hispanic or Latino',
      'two or more': 'Two or More Races',
      'prefer not':  'I choose not to self-identify',
    };
    const eKey = (fillMap['ethnicity'] || '').toLowerCase();
    let ethVal = Object.entries(ethMap).find(([k]) => eKey.includes(k))?.[1]
      || fillMap['ethnicity'] || 'I choose not to self-identify';
    await wdDropdown('formField-ethnicity', ethVal,
      ['Asian (Not Hispanic or Latino)', 'I choose not to self-identify']);

    const isHispanic = /hispanic/i.test(fillMap['ethnicity'] || '') ? 'Yes' : 'No';
    await wdDropdown('formField-hispanicOrLatino', isHispanic, ['No', 'Yes', 'I choose not to self-identify']);

    const vetMap = {
      'not a protected': 'I am not a protected veteran',
      'protected veteran': 'I am a protected veteran',
      'prefer not':       'I choose not to self-identify',
      'not a veteran':    'I am not a protected veteran',
    };
    const vKey = ((fillMap['veteran status'] || fillMap['veteran'] || '')).toLowerCase();
    let vetVal = Object.entries(vetMap).find(([k]) => vKey.includes(k))?.[1]
      || 'I am not a protected veteran';
    await wdDropdown('formField-veteranStatus', vetVal,
      ['I am not a protected veteran', 'I choose not to self-identify']);
  }

  /* ═══════════════════════════════════════════════════════════════
     PAGE 5 — Self-Identify Disability
  ═══════════════════════════════════════════════════════════════ */
  async function fillPage5() {
    log.push('--- Page 5: Self-Identify Disability ---');

    const fullName = [fillMap['first name'], fillMap['last name']].filter(Boolean).join(' ');
    await wdText('formField-name', fullName);

    // Today's date in MM/DD/YYYY format
    await wdDate('formField-dateSignedOn', '', 'MDY');

    const disabilityField = document.querySelector('[data-automation-id="disabilityStatus-CheckboxGroup"]')
      || document.querySelector('[data-automation-id="formField-disabilityStatus"]');
    if (disabilityField) {
      const disVal = fillMap['disability'] || fillMap['disability status'] || 'No, I do not have a disability';
      const isNo   = /^(no|i do not|i don)/i.test(disVal) || !/yes/i.test(disVal);
      const inputs = [...disabilityField.querySelectorAll('input[type="radio"],input[type="checkbox"]')];
      let target   = null;
      for (const inp of inputs) {
        const lbl = document.querySelector(`label[for="${CSS.escape(inp.id)}"]`);
        const txt = (lbl?.textContent || inp.value).toLowerCase();
        if ((isNo && txt.includes('no')) || (!isNo && txt.includes('yes'))) { target = inp; break; }
      }
      if (target) {
        const clickEl = document.querySelector(`label[for="${CSS.escape(target.id)}"]`) || target;
        clickEl.click();
        await wait(200); filled++;
        log.push(`disability = "${disVal.slice(0, 40)}"`);
      }
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     GENERIC FILL (non-Workday sites)
  ═══════════════════════════════════════════════════════════════ */
  async function fillGeneric() {
    log.push('Generic fill (non-Workday)');
    const dm = {};
    Object.entries(fillMap).forEach(([k, v]) => { if (!k.startsWith('!') && v) dm[k.toLowerCase()] = v; });
    for (const inp of document.querySelectorAll('input[type="text"],input[type="email"],input[type="tel"],textarea')) {
      if (!inp.offsetParent) continue;
      const lbl = document.querySelector(`label[for="${CSS.escape(inp.id)}"]`);
      const lt  = (lbl?.textContent?.trim() || inp.placeholder || inp.name || '').toLowerCase();
      let val = dm[lt];
      if (!val) {
        for (const [k, v] of Object.entries(dm)) {
          if (v && lt.includes(k)) { val = String(v); break; }
        }
      }
      if (val) await wdType(inp, val);
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     MAIN RUN — detect page and dispatch
  ═══════════════════════════════════════════════════════════════ */
  async function run() {
    const isWorkday = (location.href.includes('myworkdayjobs.com')
      || location.href.includes('workday.com')
      || !!document.querySelector('[data-automation-id^="applyFlow"]'));

    if (!isWorkday) { await fillGeneric(); return { filled, log }; }

    log.push(`Workday detected: ${location.href}`);

    if      (document.querySelector('[data-automation-id="applyFlowMyInfoPage"]'))
      await fillPage1();
    else if (document.querySelector('[data-automation-id="applyFlowMyExpPage"]'))
      await fillPage2();
    else if (document.querySelector('[data-automation-id="applyFlowPrimaryQuestionsPage"]'))
      await fillPage3();
    else if (document.querySelector('[data-automation-id="applyFlowVoluntaryDisclosuresPage"]'))
      await fillPage4();
    else if (document.querySelector('[data-automation-id="applyFlowSelfIdentifyPage"]'))
      await fillPage5();
    else
      log.push('⚠ Unknown page — no known applyFlow container found');

    log.push(`Done — ${filled} fields filled`);
    return { filled, log };
  }

  return run();
}

/* ─────────────────────────────────────────────────────────────────
   GET PAGE QUESTIONS
───────────────────────────────────────────────────────────────── */
async function getPageQuestions(tabId) {
  try {
    const res = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const qs = [];
        document.querySelectorAll('label,legend,[data-automation-id="richText"],h3,h4').forEach(el => {
          const t = el.textContent.trim();
          if (t.length > 6 && t.length < 300 && (t.includes('?') || t.includes('*'))) qs.push(t);
        });
        return [...new Set(qs)].slice(0, 15).join('\n');
      }
    });
    return res?.[0]?.result || '';
  } catch { return ''; }
}

/* ─────────────────────────────────────────────────────────────────
   ASK AI
───────────────────────────────────────────────────────────────── */
async function askAI(pageText, fm) {
  if (!settings.apiKey || !pageText.trim()) return {};
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key':        settings.apiKey,
        'anthropic-version': '2023-06-01',
        'content-type':     'application/json',
      },
      body: JSON.stringify({
        model: settings.model, max_tokens: 800,
        system: 'Job application assistant. Use applicant background only, never invent. Return only valid JSON.',
        messages: [{
          role: 'user',
          content: `Applicant: ${fm['full name'] || fm['first name']}. Location: ${fm['city']} ${fm['state']}. ` +
            `Work auth: ${fm['work authorization'] || 'OPT'}. Needs sponsorship: ${fm['require sponsorship'] || 'No'}. ` +
            `Skills: ${fm['skills'] || ''}. Summary: ${fm['summary'] || ''}.\n\n` +
            `QUESTIONS:\n${pageText}\n\n` +
            `Skip name/email/phone/address/LinkedIn. For open-ended, write 2-3 specific sentences using summary. ` +
            `Return ONLY JSON {"question_lowercased": "answer"}. {} if nothing.`
        }]
      })
    });
    if (!res.ok) return {};
    const d  = await res.json();
    const m  = d.content?.[0]?.text.match(/\{[\s\S]*\}/);
    return m ? JSON.parse(m[0]) : {};
  } catch { return {}; }
}

/* ─────────────────────────────────────────────────────────────────
   UI HELPERS
───────────────────────────────────────────────────────────────── */
function setBtns(on) {
  const en = on !== undefined ? on : !!resumeData || Object.values(profile).some(v => v);
  ['btnFill','btnPreview','btnAskAI'].forEach(id => {
    document.getElementById(id).disabled = !en;
  });
}
function setBtnsLoading(loading) {
  const b1 = document.getElementById('btnFill'), b2 = document.getElementById('btnPreview');
  b1.disabled = loading; b2.disabled = loading;
  if (!loading) {
    b1.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13,2 13,9 20,9"/><path d="M8 13h8M8 17h5"/></svg>Fill This Page';
    b2.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>Scan';
  } else {
    b1.textContent = 'Filling...'; b2.textContent = '...';
  }
}
function setStatus(msg, type) {
  const w = document.getElementById('statusWrap'), s = document.getElementById('statusMsg');
  w.className = 'status-wrap'; s.textContent = msg; w.classList.remove('hidden');
  if (type === 'ok')  w.classList.add('ok');
  if (type === 'err') w.classList.add('err');
}
function clearStatus() { document.getElementById('statusWrap').classList.add('hidden'); }
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 2500);
}
function esc(s) {
  if (!s) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function exportData() {
  const d = { profile, skills, resumeFilename: resumeData?.filename, ts: new Date().toISOString() };
  const a = document.createElement('a');
  a.href     = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
  a.download = 'jobfill-data.json'; a.click();
  toast('Exported');
}
function clearAll() {
  if (!confirm('Clear all data?')) return;
  resumeData = null; skills = []; profile = {};
  chrome.storage.local.clear(); renderAll(); toast('Cleared');
}
