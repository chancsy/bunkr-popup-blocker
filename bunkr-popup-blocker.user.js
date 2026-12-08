// ==UserScript==
// @name         Bunkr popup / overlay blocker
// @namespace    bunkr-popup-blocker
// @version      0.1.1
// @description  Blocks click-popunders, invisible click overlays and third-party ad scripts on Bunkr pages.
// @match        *://*.bunkr.cr/*
// @match        *://*.bunkr.si/*
// @match        *://*.bunkr.su/*
// @match        *://*.bunkr.ru/*
// @match        *://*.bunkr.la/*
// @match        *://*.bunkr.io/*
// @match        *://*.bunkr.ph/*
// @match        *://*.bunkr.red/*
// @match        *://*.bunkr.site/*
// @match        *://*.bunkr.fi/*
// @match        *://*.bunkr.ws/*
// @match        *://*.bunkr.is/*
// @match        *://*.bunkr.ac/*
// @match        *://*.bunkr.ax/*
// @match        *://*.bunkr.black/*
// @match        *://*.bunkr.media/*
// @match        *://*.bunkrr.su/*
// @match        *://*.bunkrr.ru/*
// @run-at       document-start
// @grant        none
// @sandbox      JavaScript
// @homepageURL  https://github.com/chancsy/bunkr-popup-blocker
// @updateURL    https://raw.githubusercontent.com/chancsy/bunkr-popup-blocker/main/bunkr-popup-blocker.user.js
// @downloadURL  https://raw.githubusercontent.com/chancsy/bunkr-popup-blocker/main/bunkr-popup-blocker.user.js
// ==/UserScript==

(() => {
  'use strict';
  const TAG = '[popblock]';

  // Hosts allowed to run scripts. Everything else (rotating ad domains) is blocked.
  const ALLOW = /(^|\.)(bunkrr?\.[a-z]+|scdn\.st|cdn\.cr|plyr\.io|cloudflareinsights\.com|cloudflare\.com|jsdelivr\.net)$/i;
  const isAllowed = (url) => {
    if (!url) return true;
    try {
      const u = new URL(url, location.href);
      if (!/^https?:$/.test(u.protocol)) return true;
      return u.hostname === location.hostname || ALLOW.test(u.hostname);
    } catch { return true; }
  };
  // Obfuscated inline ad loaders seen on the site.
  const BAD_INLINE = /aclib\.|decodeURI\("wd%60andp|zfgloaded|cl__abcngfg/;

  // ---- 1. Neutralise window.open (popunders) --------------------------------
  const fakeWindow = () => ({
    closed: true, opener: null, close() {}, focus() {}, blur() {}, postMessage() {},
    document: { write() {}, writeln() {}, open() {}, close() {} },
    location: { href: '', replace() {}, assign() {} },
  });
  const blockedOpen = function (url) { console.debug(TAG, 'window.open blocked:', url); return fakeWindow(); };
  const lockOpen = (win) => {
    try { Object.defineProperty(win, 'open', { value: blockedOpen, writable: false, configurable: false }); } catch {}
  };
  lockOpen(window);

  // Ad scripts grab a clean window.open from a fresh iframe; lock that too.
  const cwDesc = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'contentWindow');
  Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', {
    configurable: true, enumerable: cwDesc.enumerable,
    get() { const w = cwDesc.get.call(this); if (w) { try { lockOpen(w); } catch {} } return w; },
  });

  // ---- 2. Block synthetic clicks on external links ---------------------------
  const extAnchor = (a) => a && a.href && !isAllowed(a.href);
  const origAClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (extAnchor(this)) { console.debug(TAG, 'anchor.click blocked:', this.href); return; }
    return origAClick.call(this);
  };
  const origDispatch = EventTarget.prototype.dispatchEvent;
  EventTarget.prototype.dispatchEvent = function (ev) {
    if (ev && ev.type === 'click' && this instanceof HTMLAnchorElement && extAnchor(this)) {
      console.debug(TAG, 'dispatched click blocked:', this.href); return false;
    }
    return origDispatch.call(this, ev);
  };
  window.addEventListener('click', (e) => {
    if (e.isTrusted) return; // real user clicks on real links still work
    const a = e.target && e.target.closest && e.target.closest('a');
    if (extAnchor(a)) { e.preventDefault(); e.stopImmediatePropagation(); console.debug(TAG, 'synthetic click blocked:', a.href); }
  }, true);

  // ---- 3. Block ad scripts ---------------------------------------------------
  const killScript = (s, why) => {
    s.type = 'javascript/blocked';
    s.removeAttribute('src');
    s.textContent = '';
    if (s.parentNode) s.parentNode.removeChild(s);
    console.debug(TAG, 'script blocked:', why);
  };
  const checkScript = (s) => {
    const src = s.getAttribute('src');
    if (src) { if (!isAllowed(src)) killScript(s, src); }
    else if (BAD_INLINE.test(s.textContent || '')) killScript(s, 'inline ad loader');
  };

  // Scripts created by JS: intercept src before it loads.
  const srcDesc = Object.getOwnPropertyDescriptor(HTMLScriptElement.prototype, 'src');
  Object.defineProperty(HTMLScriptElement.prototype, 'src', {
    configurable: true, enumerable: srcDesc.enumerable, get: srcDesc.get,
    set(v) { if (!isAllowed(v)) { console.debug(TAG, 'script src blocked:', v); this.type = 'javascript/blocked'; return; } srcDesc.set.call(this, v); },
  });
  const origSetAttr = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    if (this instanceof HTMLScriptElement && String(name).toLowerCase() === 'src' && !isAllowed(value)) {
      console.debug(TAG, 'script src blocked:', value); this.type = 'javascript/blocked'; return;
    }
    return origSetAttr.call(this, name, value);
  };

  // ---- 4. Remove invisible click-catching overlays ---------------------------
  const isOverlay = (el) => {
    if (!(el instanceof HTMLElement)) return false;
    if (el.hasAttribute('data-cl-overlay')) return true;
    if (el.parentElement !== document.body || el.tagName !== 'DIV' || el.children.length) return false;
    const st = el.style;
    return (st.position === 'absolute' || st.position === 'fixed') && parseInt(st.zIndex, 10) >= 1000 &&
      /data:image\/gif|transparent/.test(st.backgroundImage + st.backgroundColor) && !el.textContent.trim();
  };
  const css = '[data-cl-overlay]{display:none!important;pointer-events:none!important}';
  const addCss = () => { const st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st); };
  if (document.documentElement) addCss(); else document.addEventListener('DOMContentLoaded', addCss);

  // Parser-inserted scripts and overlays: catch them as they are added.
  new MutationObserver((muts) => {
    for (const m of muts) {
      for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.tagName === 'SCRIPT') checkScript(n);
        else if (isOverlay(n)) { n.remove(); console.debug(TAG, 'overlay removed'); }
        else if (n.querySelectorAll) n.querySelectorAll('script').forEach(checkScript);
      }
    }
  }).observe(document, { childList: true, subtree: true });

  // Firefox only: last-chance veto before a script runs.
  document.addEventListener('beforescriptexecute', (e) => {
    const s = e.target; const src = s.getAttribute('src');
    if ((src && !isAllowed(src)) || (!src && BAD_INLINE.test(s.textContent || ''))) { e.preventDefault(); s.remove(); }
  }, true);
})();
