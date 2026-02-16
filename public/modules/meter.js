// meter.js — Simple meter bar updates
'use strict';

const Meter = {
  update(element, percent) {
    if (!element) return;
    element.style.width = Math.max(0, Math.min(100, percent)) + '%';
  }
};
