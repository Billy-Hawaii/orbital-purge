// ORBITAL PURGE — runtime localization.
// English is the source language. Static HTML text, dynamically rendered HUD
// text, alerts, titles and canvas labels are translated through this module;
// a MutationObserver handles text that the game renders after language changes.
import { STRINGS, PATTERNS } from './i18n-catalog.js';

export const LANGUAGES = [
  { id: 'en', label: 'English', htmlLang: 'en' },
  { id: 'zh-Hant', label: '繁體中文', htmlLang: 'zh-Hant' },
  { id: 'zh-Hans', label: '简体中文', htmlLang: 'zh-Hans' },
  { id: 'de', label: 'Deutsch', htmlLang: 'de' },
];
const STORAGE_KEY = 'orbital-purge-language-v1';
const ATTRS = ['title', 'aria-label', 'alt', 'placeholder'];
let currentLanguage = 'en';
let observer = null;
let docTitleSource = '';
let lowerIndex = null;
const textState = new WeakMap();
const attrState = new WeakMap();

function normalize(text) {
  return String(text).replace(/\s+/g, ' ').trim();
}

function lookup(key) {
  let row = STRINGS[key];
  if (!lowerIndex) {
    lowerIndex = new Map();
    for (const k of Object.keys(STRINGS)) if (!lowerIndex.has(k.toLowerCase())) lowerIndex.set(k.toLowerCase(), k);
  }
  if (!row) {
    const actual = lowerIndex.get(String(key).toLowerCase());
    row = actual ? STRINGS[actual] : null;
  }
  return row ? (row[currentLanguage] ?? null) : null;
}

function translateCore(core) {
  if (currentLanguage === 'en' || !core) return core;
  const direct = lookup(core);
  if (direct != null) return direct;
  for (const pattern of PATTERNS) {
    const match = core.match(pattern.re);
    if (!match) continue;
    const template = pattern[currentLanguage];
    if (!template) continue;
    return template.replace(/\$(\d+)/g, (_, number) => translateCore(match[Number(number)] ?? ''));
  }
  // Composite game labels use " // ", " · " and " + " as separators.
  const sepRe = /(\s*\/\/\s+|\s*·\s+|\s+\+\s+)/;
  if (sepRe.test(core)) {
    const parts = core.split(sepRe);
    if (parts.length > 1) {
      return parts.map((part, i) => (i % 2 ? part : translateCore(part))).join('');
    }
  }
  return core;
}

export function translateText(raw) {
  const text = String(raw ?? '');
  if (currentLanguage === 'en') return text;
  const match = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!match) return text;
  const core = normalize(match[2]);
  if (!core) return text;
  const translated = translateCore(core);
  return translated === core ? text : match[1] + translated + match[3];
}

// t() is for canvas strings and code-built labels. Placeholders use {name}.
export function t(raw, vars) {
  let out = translateText(raw);
  if (vars) for (const [key, value] of Object.entries(vars)) out = out.replaceAll(`{${key}}`, String(value));
  return out;
}

export function getLanguage() {
  return currentLanguage;
}

function skipped(node) {
  const el = node.nodeType === 1 ? node : node.parentElement;
  if (!el) return false;
  return Boolean(el.closest('script, style, noscript, option, [data-no-i18n]'));
}

function localizeTextNode(node) {
  if (!node || node.nodeType !== 3 || skipped(node)) return;
  let state = textState.get(node);
  const value = node.nodeValue;
  if (!state) {
    state = { source: value, applied: value };
    textState.set(node, state);
  } else if (value !== state.applied && value !== state.source) {
    state = { source: value, applied: value };
    textState.set(node, state);
  }
  const translated = translateText(state.source);
  state.applied = translated;
  if (value !== translated) node.nodeValue = translated;
}

function localizeAttr(element, name) {
  if (!element || element.nodeType !== 1 || skipped(element)) return;
  const value = element.getAttribute(name);
  if (value == null) return;
  let states = attrState.get(element);
  if (!states) { states = {}; attrState.set(element, states); }
  let state = states[name];
  if (!state) state = states[name] = { source: value, applied: value };
  else if (value !== state.applied && value !== state.source) state = states[name] = { source: value, applied: value };
  const translated = translateText(state.source);
  state.applied = translated;
  if (value !== translated) element.setAttribute(name, translated);
}

function localizeTree(root) {
  if (!root) return;
  if (root.nodeType === 3) { localizeTextNode(root); return; }
  if (root.nodeType === 1) {
    for (const name of ATTRS) localizeAttr(root, name);
    if (skipped(root)) return;
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let node = walker.nextNode();
  while (node) {
    if (node.nodeType === 3) localizeTextNode(node);
    else for (const name of ATTRS) localizeAttr(node, name);
    node = walker.nextNode();
  }
}

function handleMutations(mutations) {
  for (const mutation of mutations) {
    if (mutation.type === 'characterData') localizeTextNode(mutation.target);
    else if (mutation.type === 'attributes') localizeAttr(mutation.target, mutation.attributeName);
    else if (mutation.type === 'childList') {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === 1 || node.nodeType === 3) localizeTree(node);
      }
    }
  }
}

export function setLanguage(language) {
  if (!LANGUAGES.some((l) => l.id === language)) language = 'en';
  currentLanguage = language;
  try { localStorage.setItem(STORAGE_KEY, language); } catch {}
  const meta = LANGUAGES.find((l) => l.id === language);
  document.documentElement.lang = meta.htmlLang;
  document.documentElement.dataset.language = language;
  if (docTitleSource) document.title = translateText(docTitleSource);
  localizeTree(document.body);
  return language;
}

export function initI18n() {
  let saved = 'en';
  try { saved = localStorage.getItem(STORAGE_KEY) || 'en'; } catch {}
  if (!LANGUAGES.some((l) => l.id === saved)) saved = 'en';
  currentLanguage = saved;
  docTitleSource = document.title;
  const meta = LANGUAGES.find((l) => l.id === saved);
  document.documentElement.lang = meta.htmlLang;
  document.documentElement.dataset.language = saved;
  observer = new MutationObserver(handleMutations);
  observer.observe(document.body, {
    childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS,
  });
  localizeTree(document.body);
  if (saved !== 'en') document.title = translateText(docTitleSource);
  return saved;
}
