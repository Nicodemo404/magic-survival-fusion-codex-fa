// Persian copy: UI translation layer + right-to-left switch.
//
// The English modules render English UI text as before. This module translates it in the DOM:
// every text node and every placeholder / aria-label / title whose whole (trimmed) text is a key
// in the dictionary (js/i18n_fa.js) is replaced, on load and whenever the app renders something
// new (MutationObserver). Game names, card text and anything not in the dictionary stay English.
// Keeping the English modules untouched keeps merges from the English repo small.
//
// Language: Persian by default; the header button switches to English and back (stored on the
// device, page reloads). <html lang/dir> are set before the app renders.

import FA from './i18n_fa.js';

const LANG_KEY = 'ms_codex_fa_v1_lang';
const ATTRS = ['placeholder', 'aria-label', 'title'];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'svg', 'SVG']);
// Game text the app splits into pieces (e.g. highlighted words of a card, "<span class=mech-hl>Size</span>") is never translated.
const SKIP_SELECTOR = ['[data-no-i18n]', 'svg', ...(FA.skip || [])].join(', ');

function readLang() {
  try {
    return localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'fa';
  } catch {
    return 'fa';
  }
}

const LANG = readLang();
const root = document.documentElement;
root.lang = LANG;
root.dir = LANG === 'fa' ? 'rtl' : 'ltr';

const exact = new Map(Object.entries(FA.text));
const patterns = (FA.patterns || []).map(([re, out]) => [new RegExp(`^${re}$`), out]);
const blocks = new Map(Object.entries(FA.blocks || {}));
const blockPatterns = (FA.blockPatterns || []).map(([re, out]) => [new RegExp(`^${re}$`), out]);
const missing = new Set();

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Translate one string; null when it is not in the dictionary (left as is).
function translateString(s) {
  if (!s) return null;
  const key = s.replace(/\s+/g, ' ').trim();
  if (!key || !/[A-Za-z]/.test(key)) return null;
  let out = exact.get(key);
  if (out === undefined) {
    for (const [re, tpl] of patterns) {
      const m = key.match(re);
      if (m) {
        out = tpl.replace(/\$(\d)/g, (_, i) => translateString(m[i]) ?? m[i]);
        break;
      }
    }
  }
  if (out === undefined) {
    missing.add(key);
    return null;
  }
  const lead = s.match(/^\s*/)[0];
  const trail = s.match(/\s*$/)[0];
  return lead + out + trail;
}

function skipped(el) {
  return !el || SKIP_TAGS.has(el.tagName) || el.closest(SKIP_SELECTOR);
}

const PERSIAN = /[\u0600-\u06FF]/;
const NUMERIC_ONLY = /^[\s\d.,:/%×x+\-−–~()]*\d[\s\d.,:/%×x+\-−–~()]*$/;

// Bidi marks used by i18n.css: data-fa = Persian text (paragraph is RTL even when it starts with an
// English name); data-ltr = a number expression such as "0 / 169" or "+15%" (kept left-to-right).
function markDirection(el) {
  if (!el || el === root || el === document.body) return;
  const text = el.textContent;
  if (PERSIAN.test(text)) {
    if (!el.hasAttribute('data-fa')) el.setAttribute('data-fa', '');
  } else if (NUMERIC_ONLY.test(text)) {
    if (!el.hasAttribute('data-ltr')) el.setAttribute('data-ltr', '');
  }
}

function translateTextNode(node) {
  const parent = node.parentElement;
  if (skipped(parent)) return;
  const out = translateString(node.nodeValue);
  if (out !== null && out !== node.nodeValue) node.nodeValue = out;
  markDirection(parent);
}

function translateAttrs(el) {
  if (skipped(el)) return;
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v) {
      const out = translateString(v);
      if (out !== null && out !== v) el.setAttribute(a, out);
    }
  }
}

// A sentence split by markup ("<strong>X:</strong> rest") is translated as one block, so the
// Persian word order is right. Only elements that mix text with child elements are checked.
function translateBlock(el) {
  if (!el.firstElementChild || !blocks.size && !blockPatterns.length) return false;
  // Only the element that holds the sentence itself (a direct text child with letters), not a wrapper around it.
  if (![...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && /[A-Za-z]/.test(n.nodeValue))) return false;
  const text = el.textContent.replace(/\s+/g, ' ').trim();
  if (!text || text.length > 700 || !/[A-Za-z]/.test(text)) return false;
  let html = blocks.get(text);
  if (html === undefined) {
    for (const [re, tpl] of blockPatterns) {
      const m = text.match(re);
      if (m) {
        html = tpl.replace(/\$(\d)/g, (_, i) => (m[i] === undefined ? '' : escapeHtml(translateString(m[i]) ?? m[i])));
        break;
      }
    }
  }
  if (html === undefined) return false;
  el.innerHTML = html;
  el.setAttribute('data-fa', '');
  return true;
}

function translateTree(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    translateTextNode(node);
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE || skipped(node)) return;
  translateAttrs(node);
  if (translateBlock(node)) return;
  for (const child of [...node.childNodes]) translateTree(child);
}

function addLanguageButton() {
  const header = document.querySelector('header');
  if (!header || document.getElementById('btn-lang')) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'btn-lang';
  btn.className = 'header-lang-btn';
  btn.setAttribute('data-no-i18n', '');
  btn.textContent = LANG === 'fa' ? 'EN' : 'فا';
  btn.setAttribute('aria-label', LANG === 'fa' ? 'English' : 'فارسی');
  btn.title = btn.getAttribute('aria-label');
  btn.addEventListener('click', () => {
    try {
      localStorage.setItem(LANG_KEY, LANG === 'fa' ? 'en' : 'fa');
    } catch { /* storage blocked: stays on the current language */ }
    location.reload();
  });
  header.appendChild(btn);
}

function start() {
  addLanguageButton();
  if (LANG !== 'fa') return;
  translateTree(root);
  new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') translateTextNode(r.target);
      else if (r.type === 'attributes') translateAttrs(r.target);
      else r.addedNodes.forEach(translateTree);
    }
  }).observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

// Module scripts run after the document is parsed, before DOMContentLoaded (when main.js renders).
start();

// For tests and for growing the dictionary: English UI strings seen on screen that have no entry.
window.__i18nMissing = () => [...missing].sort();

export { LANG, translateString as t };
