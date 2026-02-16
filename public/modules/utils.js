// utils.js — Formatting utilities
'use strict';

const Utils = {
  formatBytes(bytes, decimals = 1) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    const val = bytes / Math.pow(k, i);
    if (i === 0) return Math.round(val) + ' B';
    return val.toFixed(decimals) + ' ' + units[i];
  },

  formatBytesRate(bytes, decimals = 1) {
    return this.formatBytes(bytes, decimals) + '/s';
  },

  formatUptime(seconds) {
    const d = Math.floor(seconds / 86400);
    const h = Math.floor((seconds % 86400) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (d > 0) return `${d}d ${h}h ${m}m`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  },

  formatPercent(value, decimals = 1) {
    return value.toFixed(decimals) + '%';
  },

  // Schedule DOM update via rAF batching
  _pendingUpdates: [],
  _rafScheduled: false,

  scheduleUpdate(fn) {
    this._pendingUpdates.push(fn);
    if (!this._rafScheduled) {
      this._rafScheduled = true;
      requestAnimationFrame(() => {
        const fns = this._pendingUpdates;
        this._pendingUpdates = [];
        this._rafScheduled = false;
        for (const f of fns) f();
      });
    }
  },
};
