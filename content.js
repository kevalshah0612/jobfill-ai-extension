'use strict';

let lastUrl = location.href;

new MutationObserver(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
        chrome.runtime.sendMessage({ type: 'PAGE_NAVIGATED', url: lastUrl }).catch(() => {});
      }
    } catch (e) {}
  }
}).observe(document.body || document.documentElement, { childList: true, subtree: true });
