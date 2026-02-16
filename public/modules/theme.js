// theme.js — Color gradients and theme definitions
'use strict';

const Theme = {
  gradients: {},

  // Gradient definitions: [start, mid, end]
  GRADIENT_DEFS: {
    cpu:       ['#77ca9b', '#cbc06c', '#dc4c4c'],
    temp:      ['#4897d4', '#5474e8', '#ff40b6'],
    free:      ['#384f21', '#b5e685', '#dcff85'],
    cached:    ['#163350', '#74e6fc', '#26c5ff'],
    available: ['#4e3f0e', '#ffd77a', '#ffb814'],
    used:      ['#592b26', '#d9626d', '#ff4769'],
    download:  ['#291f75', '#4f43a3', '#b0a9de'],
    upload:    ['#620665', '#7d4180', '#dcafde'],
    process:   ['#80d0a3', '#dcd179', '#d45454'],
    disk:      ['#556d59', '#a0c080', '#dc4c4c'],
  },

  hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  },

  rgbToHex(r, g, b) {
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  },

  rgbToCss(r, g, b) {
    return `rgb(${r},${g},${b})`;
  },

  computeGradient(startHex, midHex, endHex) {
    const start = this.hexToRgb(startHex);
    const mid = midHex ? this.hexToRgb(midHex) : null;
    const end = this.hexToRgb(endHex);
    const gradient = new Array(101);

    if (mid) {
      for (let i = 0; i <= 50; i++) {
        const t = i / 50;
        gradient[i] = this.rgbToCss(
          Math.round(start[0] + t * (mid[0] - start[0])),
          Math.round(start[1] + t * (mid[1] - start[1])),
          Math.round(start[2] + t * (mid[2] - start[2]))
        );
      }
      for (let i = 51; i <= 100; i++) {
        const t = (i - 50) / 50;
        gradient[i] = this.rgbToCss(
          Math.round(mid[0] + t * (end[0] - mid[0])),
          Math.round(mid[1] + t * (end[1] - mid[1])),
          Math.round(mid[2] + t * (end[2] - mid[2]))
        );
      }
    } else {
      for (let i = 0; i <= 100; i++) {
        const t = i / 100;
        gradient[i] = this.rgbToCss(
          Math.round(start[0] + t * (end[0] - start[0])),
          Math.round(start[1] + t * (end[1] - start[1])),
          Math.round(start[2] + t * (end[2] - start[2]))
        );
      }
    }
    return gradient;
  },

  init() {
    for (const [name, [start, mid, end]] of Object.entries(this.GRADIENT_DEFS)) {
      this.gradients[name] = this.computeGradient(start, mid, end);
    }
  },

  // Get color from gradient for a value 0-100
  getColor(gradientName, value) {
    const g = this.gradients[gradientName];
    if (!g) return '#cccccc';
    const idx = Math.max(0, Math.min(100, Math.round(value)));
    return g[idx];
  },
};

Theme.init();
