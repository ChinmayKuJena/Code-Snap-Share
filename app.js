/* ═══════════════════════════════════════════════════════════════
   CodeSnap v2 — app.js
   Pure vanilla JS · No frameworks · No build step
   Deployable to S3 / Netlify / GitHub Pages / Vercel
═══════════════════════════════════════════════════════════════ */

'use strict';

/* ─────────────────────────────────────────────────────────────
   CONSTANTS
───────────────────────────────────────────────────────────── */

const STORAGE_KEY = 'codesnap_v2_draft';

/** Map from select value → human-readable label */
const LANG_LABELS = {
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  markup:     'HTML',
  css:        'CSS',
  json:       'JSON',
};

/**
 * Prism CDN theme URLs per snap-card theme.
 * The link#prismThemeLink href is swapped at runtime so the
 * syntax token colours always match the card background.
 */
const PRISM_THEMES = {
  dark:     'https://cdn.jsdelivr.net/npm/prismjs@1.29.0/themes/prism-tomorrow.min.css',
  midnight: 'https://cdn.jsdelivr.net/npm/prismjs@1.29.0/themes/prism-okaidia.min.css',
  sunset:   'https://cdn.jsdelivr.net/npm/prismjs@1.29.0/themes/prism-dracula.min.css',
  light:    'https://cdn.jsdelivr.net/npm/prismjs@1.29.0/themes/prism-solarizedlight.min.css',
};

/**
 * Solid fallback background colour used as the PNG export
 * background (prevents transparent edge artefacts).
 */
const THEME_BG = {
  dark:     '#0d1117',
  midnight: '#010b18',
  sunset:   '#1a0525',
  light:    '#ffffff',
};

const DEFAULT_CODE =
`// CodeSnap — code to beautiful image
function greet(name) {
  const message = \`Hello, \${name}! 👋\`;
  console.log(message);
  return message;
}

greet("World");`;


/* ─────────────────────────────────────────────────────────────
   STATE
───────────────────────────────────────────────────────────── */

const state = {
  code:     DEFAULT_CODE,
  language: 'javascript',
  theme:    'dark',
  fontSize: 16,
  padding:  32,
};


/* ─────────────────────────────────────────────────────────────
   DOM REFERENCES
   Populated once by initDom() after DOMContentLoaded fires.
───────────────────────────────────────────────────────────── */

let dom = {};

function initDom() {
  const $ = id => document.getElementById(id);

  dom = {
    // Pages
    editorMode:       $('editorMode'),
    viewerMode:       $('viewerMode'),

    // Controls
    codeInput:        $('codeInput'),
    language:         $('language'),
    theme:            $('theme'),
    fontSize:         $('fontSize'),
    padding:          $('padding'),
    fontSizeVal:      $('fontSizeVal'),
    paddingVal:       $('paddingVal'),

    // Editor card
    capture:          $('capture'),
    snapBody:         $('snapBody'),
    codePreview:      $('codePreview'),
    snapLangLabel:    $('snapLangLabel'),
    snapFooterLang:   $('snapFooterLang'),
    editorStatus:     $('editorStatus'),

    // Viewer card
    shareCapture:     $('shareCapture'),
    viewerSnapBody:   $('viewerSnapBody'),
    sharePreview:     $('sharePreview'),
    viewerLangLabel:  $('viewerLangLabel'),
    viewerFooterLang: $('viewerFooterLang'),

    // Misc
    prismThemeLink:   $('prismThemeLink'),
    toast:            $('toast'),

    // Buttons
    copyCodeBtn:      $('copyCodeBtn'),
    copyImageBtn:     $('copyImageBtn'),
    downloadBtn:      $('downloadBtn'),
    shareBtn:         $('shareBtn'),
  };
}


/* ─────────────────────────────────────────────────────────────
   TOAST NOTIFICATION
───────────────────────────────────────────────────────────── */

let _toastTimer = null;

/**
 * Show a transient toast notification at the bottom of the screen.
 * @param {string} message
 * @param {number} [duration=2200]
 */
function showToast(message, duration = 2200) {
  const el = dom.toast;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove('show'), duration);
}


/* ─────────────────────────────────────────────────────────────
   EDITOR STATUS INDICATOR
───────────────────────────────────────────────────────────── */

let _statusTimer = null;

/**
 * Briefly update the "Ready / Copied / …" status label inside
 * the editor header, then revert to "Ready" after a delay.
 * @param {string} msg
 */
function setStatus(msg) {
  if (!dom.editorStatus) return;
  dom.editorStatus.textContent = msg;
  clearTimeout(_statusTimer);
  _statusTimer = setTimeout(() => {
    if (dom.editorStatus) dom.editorStatus.textContent = 'Ready';
  }, 2000);
}


/* ─────────────────────────────────────────────────────────────
   RENDER PREVIEW
───────────────────────────────────────────────────────────── */

/**
 * Sync state → snap card DOM and run Prism highlighting.
 * Called on every control change.
 */
function renderPreview() {
  const { code, language, fontSize, padding, theme } = state;

  /* Code content & language class */
  dom.codePreview.textContent = code;
  dom.codePreview.className   = `language-${language}`;

  /* Font size on the code element */
  dom.codePreview.style.fontSize = `${fontSize}px`;

  /* Padding on the snap body wrapper (the coloured region around code) */
  dom.snapBody.style.padding = `${padding}px`;

  /* Language labels */
  const label = LANG_LABELS[language] || language;
  dom.snapLangLabel.textContent  = label;
  dom.snapFooterLang.textContent = label;

  /* Update controls display values */
  dom.fontSizeVal.textContent = `${fontSize}px`;
  dom.paddingVal.textContent  = `${padding}px`;

  /* Snap card theme (body data-theme drives CSS) */
  document.documentElement.dataset.theme = theme;
  document.body.dataset.theme            = theme;

  /* Swap Prism CSS theme */
  const themeUrl = PRISM_THEMES[theme];
  if (themeUrl && dom.prismThemeLink.href !== themeUrl) {
    dom.prismThemeLink.href = themeUrl;
  }

  /* Syntax highlight — guard against Prism not ready yet */
  highlightElement(dom.codePreview);
}

/**
 * Safe wrapper around Prism.highlightElement that retries once
 * if Prism hasn't finished loading (edge case on very fast DOMContentLoaded).
 * @param {HTMLElement} el
 */
function highlightElement(el) {
  if (window.Prism) {
    Prism.highlightElement(el);
  } else {
    /* One-shot retry after Prism loads */
    window.addEventListener('load', () => {
      if (window.Prism) Prism.highlightElement(el);
    }, { once: true });
  }
}


/* ─────────────────────────────────────────────────────────────
   SYNC STATE FROM CONTROLS
───────────────────────────────────────────────────────────── */

/**
 * Read all control values into state, then re-render + save draft.
 * Wired to every `input` / `change` event on the control elements.
 */
function syncFromControls() {
  state.code     = dom.codeInput.value;
  state.language = dom.language.value;
  state.theme    = dom.theme.value;
  state.fontSize = parseInt(dom.fontSize.value, 10);
  state.padding  = parseInt(dom.padding.value, 10);

  renderPreview();
  saveDraft();
}


/* ─────────────────────────────────────────────────────────────
   LOCAL STORAGE — DRAFT PERSISTENCE
───────────────────────────────────────────────────────────── */

function saveDraft() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (_) {
    /* Quota exceeded or private-mode — silently skip */
  }
}

function loadDraft() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const saved = JSON.parse(raw);
    /* Only copy known keys to avoid prototype pollution */
    const allowed = ['code', 'language', 'theme', 'fontSize', 'padding'];
    allowed.forEach(k => {
      if (k in saved) state[k] = saved[k];
    });
    return true;
  } catch (_) {
    return false;
  }
}

/** Mirror state object back to form controls */
function applyStateToDom() {
  dom.codeInput.value  = state.code;
  dom.language.value   = state.language;
  dom.theme.value      = state.theme;
  dom.fontSize.value   = String(state.fontSize);
  dom.padding.value    = String(state.padding);
}


/* ─────────────────────────────────────────────────────────────
   URL ENCODE / DECODE
   Uses URL-safe Base64 (RFC 4648 §5) + TextEncoder for Unicode.
───────────────────────────────────────────────────────────── */

/**
 * Encode a plain object to a URL-safe Base64 string.
 * @param {object} payload
 * @returns {string}
 */
function encode(payload) {
  try {
    const json   = JSON.stringify(payload);
    const bytes  = new TextEncoder().encode(json);
    let   binary = '';
    bytes.forEach(b => (binary += String.fromCharCode(b)));
    return btoa(binary)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  } catch (_) {
    return '';
  }
}

/**
 * Decode a URL-safe Base64 string back to an object.
 * Returns null on any parse error.
 * @param {string} str
 * @returns {object|null}
 */
function decode(str) {
  try {
    const base64  = str.replace(/-/g, '+').replace(/_/g, '/');
    const padded  = base64 + '='.repeat((4 - base64.length % 4) % 4);
    const binary  = atob(padded);
    const bytes   = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (_) {
    return null;
  }
}


/* ─────────────────────────────────────────────────────────────
   ACTION: COPY CODE
───────────────────────────────────────────────────────────── */

async function copyCode() {
  try {
    await navigator.clipboard.writeText(state.code);
    setStatus('Copied!');
    showToast('✓  Code copied to clipboard');
  } catch (_) {
    showToast('Copy failed — please select and copy manually');
  }
}


/* ─────────────────────────────────────────────────────────────
   ACTION: COPY IMAGE
───────────────────────────────────────────────────────────── */

async function copyImage() {
  if (!window.htmlToImage) {
    showToast('Export library not ready — try again in a moment');
    return;
  }
  setStatus('Exporting…');
  try {
    const blob = await htmlToImage.toBlob(dom.capture, {
      pixelRatio:      2,
      backgroundColor: THEME_BG[state.theme] || '#0d1117',
    });
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': blob }),
    ]);
    setStatus('Copied!');
    showToast('✓  Image copied to clipboard');
  } catch (err) {
    setStatus('Error');
    showToast('Image copy failed — try Download PNG instead');
    console.error('[CodeSnap] copyImage:', err);
  }
}


/* ─────────────────────────────────────────────────────────────
   ACTION: DOWNLOAD PNG
───────────────────────────────────────────────────────────── */

async function downloadImage() {
  if (!window.htmlToImage) {
    showToast('Export library not ready — try again in a moment');
    return;
  }
  setStatus('Exporting…');
  try {
    const dataUrl = await htmlToImage.toPng(dom.capture, {
      pixelRatio:      2,
      backgroundColor: THEME_BG[state.theme] || '#0d1117',
    });
    const a      = document.createElement('a');
    a.href       = dataUrl;
    a.download   = `codesnap-${Date.now()}.png`;
    a.click();
    setStatus('Downloaded!');
    showToast('✓  PNG downloaded');
  } catch (err) {
    setStatus('Error');
    showToast('Download failed — please try again');
    console.error('[CodeSnap] downloadImage:', err);
  }
}


/* ─────────────────────────────────────────────────────────────
   ACTION: SHARE URL
   Encodes full app state to ?snap=<base64> and copies URL.
───────────────────────────────────────────────────────────── */

async function shareSnap() {
  const payload = {
    code:     state.code,
    language: state.language,
    fontSize: state.fontSize,
    padding:  state.padding,
    theme:    state.theme,
  };

  const encoded = encode(payload);
  if (!encoded) {
    showToast('Failed to encode state — try again');
    return;
  }

  const url = `${window.location.origin}${window.location.pathname}?snap=${encoded}`;

  try {
    await navigator.clipboard.writeText(url);
    setStatus('URL copied!');
    showToast('✓  Share URL copied to clipboard');
  } catch (_) {
    /* Clipboard API blocked (non-HTTPS dev) — fall back to prompt */
    window.prompt('Copy this shareable link:', url);
  }
}


/* ─────────────────────────────────────────────────────────────
   VIEWER MODE
   Activated when the page URL contains ?snap=<data>.
   Hides the editor and renders a clean share page.
───────────────────────────────────────────────────────────── */

/**
 * Detect ?snap= in the URL, decode it, and render viewer mode.
 * @returns {boolean} true if viewer mode was activated
 */
function openShareMode() {
  const params = new URLSearchParams(window.location.search);
  const snap   = params.get('snap');
  if (!snap) return false;

  const data = decode(snap);
  if (!data || typeof data.code !== 'string') return false;

  /* Sanitise decoded values with safe defaults */
  const d = {
    code:     data.code,
    language: LANG_LABELS[data.language] ? data.language : 'javascript',
    fontSize: Number.isFinite(data.fontSize) ? Math.max(12, Math.min(28, data.fontSize)) : 16,
    padding:  Number.isFinite(data.padding)  ? Math.max(16, Math.min(80, data.padding))  : 32,
    theme:    PRISM_THEMES[data.theme]       ? data.theme : 'dark',
  };

  /* Switch pages */
  dom.editorMode.classList.add('hidden');
  dom.viewerMode.classList.remove('hidden');

  /* Theme */
  document.body.dataset.theme = d.theme;
  const themeUrl = PRISM_THEMES[d.theme];
  if (themeUrl) dom.prismThemeLink.href = themeUrl;

  /* Populate viewer snap card */
  dom.sharePreview.textContent   = d.code;
  dom.sharePreview.className     = `language-${d.language}`;
  dom.sharePreview.style.fontSize = `${d.fontSize}px`;
  dom.viewerSnapBody.style.padding = `${d.padding}px`;

  const label = LANG_LABELS[d.language] || d.language;
  dom.viewerLangLabel.textContent  = label;
  dom.viewerFooterLang.textContent = label;

  /* Prism highlight (defer one tick so swapped CSS has time to parse) */
  setTimeout(() => highlightElement(dom.sharePreview), 80);

  return true;
}

/** Navigate back to the editor (strips ?snap= from URL). */
function goEditor() {
  window.location.href = window.location.pathname;
}


/* ─────────────────────────────────────────────────────────────
   VIEWER ACTIONS
───────────────────────────────────────────────────────────── */

async function copySharedCode() {
  try {
    await navigator.clipboard.writeText(dom.sharePreview.textContent);
    showToast('✓  Code copied to clipboard');
  } catch (_) {
    showToast('Copy failed — please select and copy manually');
  }
}

async function downloadSharedImage() {
  if (!window.htmlToImage) {
    showToast('Export library not ready — try again in a moment');
    return;
  }
  try {
    const theme   = document.body.dataset.theme || 'dark';
    const dataUrl = await htmlToImage.toPng(dom.shareCapture, {
      pixelRatio:      2,
      backgroundColor: THEME_BG[theme] || '#0d1117',
    });
    const a    = document.createElement('a');
    a.href     = dataUrl;
    a.download = `codesnap-shared-${Date.now()}.png`;
    a.click();
    showToast('✓  PNG downloaded');
  } catch (err) {
    showToast('Download failed — please try again');
    console.error('[CodeSnap] downloadSharedImage:', err);
  }
}


/* ─────────────────────────────────────────────────────────────
   EVENT BINDING
───────────────────────────────────────────────────────────── */

function bindEvents() {
  /* Control changes → re-render */
  dom.codeInput.addEventListener('input',  syncFromControls);
  dom.language.addEventListener('change',  syncFromControls);
  dom.theme.addEventListener('change',     syncFromControls);
  dom.fontSize.addEventListener('input',   syncFromControls);
  dom.padding.addEventListener('input',    syncFromControls);

  /* Buttons */
  dom.copyCodeBtn.addEventListener('click', copyCode);
  dom.copyImageBtn.addEventListener('click', copyImage);
  dom.downloadBtn.addEventListener('click',  downloadImage);
  dom.shareBtn.addEventListener('click',     shareSnap);

  /* Tab key → insert two spaces in code editor */
  dom.codeInput.addEventListener('keydown', e => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const el    = e.target;
      const start = el.selectionStart;
      const end   = el.selectionEnd;
      el.value    = el.value.substring(0, start) + '  ' + el.value.substring(end);
      el.selectionStart = el.selectionEnd = start + 2;
      syncFromControls();
    }
  });

  /* Re-highlight when Prism theme CSS finishes loading */
  dom.prismThemeLink.addEventListener('load', () => {
    if (window.Prism) {
      Prism.highlightElement(dom.codePreview);
    }
  });
}


/* ─────────────────────────────────────────────────────────────
   INITIALISATION
───────────────────────────────────────────────────────────── */

function init() {
  initDom();

  /* Viewer mode takes priority — if ?snap= is present we never
     show the editor, so skip the rest of init entirely. */
  if (openShareMode()) return;

  /* Load saved draft, falling back to defaults */
  loadDraft();

  /* Mirror state into form controls */
  applyStateToDom();

  /* Render initial snap card */
  renderPreview();

  /* Wire up interactivity */
  bindEvents();
}

/* Run after all deferred scripts (Prism, html-to-image, this file)
   have executed, which is guaranteed for defer-ordered scripts by
   the DOMContentLoaded event. */
document.addEventListener('DOMContentLoaded', init);
