// graph.js — Canvas-based graph renderer with braille-like rendering
'use strict';

class Graph {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.gradientName = options.gradient || 'cpu';
    this.history = [];
    this.maxHistory = options.maxHistory || 300;
    this.bgColor = options.bgColor || '#0a0a0a';
    this.invert = options.invert || false;
    this.filled = options.filled !== false; // default true (area graph)

    // Handle resize
    this._resizeObserver = new ResizeObserver(() => this._onResize());
    this._resizeObserver.observe(canvas.parentElement);
    this._onResize();
  }

  _onResize() {
    const parent = this.canvas.parentElement;
    const rect = parent.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    // Use lower resolution for performance on Pi
    const scale = Math.min(dpr, 1.5);
    this.canvas.width = Math.round(rect.width * scale);
    this.canvas.height = Math.round(rect.height * scale);
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';

    this.width = this.canvas.width;
    this.height = this.canvas.height;

    this.drawFull();
  }

  pushValue(value) {
    this.history.push(Math.max(0, Math.min(100, value)));
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    }
    this.drawIncremental();
  }

  setHistory(values) {
    this.history = values.map(v => Math.max(0, Math.min(100, v)));
    if (this.history.length > this.maxHistory) {
      this.history = this.history.slice(-this.maxHistory);
    }
    this.drawFull();
  }

  drawIncremental() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    if (w <= 0 || h <= 0) return;

    // Calculate column width - each data point gets ~2px
    const colW = 2;
    const visibleCols = Math.floor(w / colW);
    const data = this.history.slice(-visibleCols);

    // Shift left
    if (data.length >= visibleCols) {
      ctx.drawImage(this.canvas, colW, 0, w - colW, h, 0, 0, w - colW, h);
      // Clear rightmost column
      ctx.fillStyle = this.bgColor;
      ctx.fillRect(w - colW, 0, colW, h);
    } else {
      // Not enough data yet, do full draw
      this.drawFull();
      return;
    }

    // Draw new column
    const value = data[data.length - 1];
    const x = w - colW;

    if (this.filled) {
      this._drawFilledColumn(ctx, x, colW, h, value);
    } else {
      this._drawLineColumn(ctx, x, colW, h, value, data.length >= 2 ? data[data.length - 2] : value);
    }
  }

  _drawFilledColumn(ctx, x, colW, h, value) {
    const fillH = Math.round((value / 100) * h);
    if (fillH <= 0) return;

    const gradient = Theme.gradients[this.gradientName];
    if (!gradient) return;

    if (this.invert) {
      // Draw from top
      for (let y = 0; y < fillH; y++) {
        const pct = Math.round((y / h) * 100);
        ctx.fillStyle = gradient[pct];
        ctx.fillRect(x, y, colW, 1);
      }
    } else {
      // Draw from bottom
      for (let y = 0; y < fillH; y++) {
        const pct = Math.round(((fillH - y) / h) * 100);
        ctx.fillStyle = gradient[Math.min(100, pct)];
        ctx.fillRect(x, h - fillH + y, colW, 1);
      }
    }
  }

  _drawLineColumn(ctx, x, colW, h, value, prevValue) {
    const gradient = Theme.gradients[this.gradientName];
    if (!gradient) return;

    const y1 = h - Math.round((prevValue / 100) * h);
    const y2 = h - Math.round((value / 100) * h);

    const pct = Math.round(value);
    ctx.fillStyle = gradient[Math.min(100, pct)];
    ctx.fillRect(x, Math.min(y1, y2), colW, Math.abs(y2 - y1) + 2);
  }

  drawFull() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    if (w <= 0 || h <= 0) return;

    // Clear
    ctx.fillStyle = this.bgColor;
    ctx.fillRect(0, 0, w, h);

    const colW = 2;
    const visibleCols = Math.floor(w / colW);
    const data = this.history.slice(-visibleCols);

    if (data.length === 0) return;

    const gradient = Theme.gradients[this.gradientName];
    if (!gradient) return;

    // Draw grid lines (subtle)
    ctx.strokeStyle = 'rgba(48, 48, 48, 0.5)';
    ctx.lineWidth = 1;
    for (let pct = 25; pct <= 75; pct += 25) {
      const y = Math.round(h * (1 - pct / 100)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const startX = w - data.length * colW;

    for (let i = 0; i < data.length; i++) {
      const x = startX + i * colW;
      const value = data[i];

      if (this.filled) {
        this._drawFilledColumn(ctx, x, colW, h, value);
      } else if (i > 0) {
        this._drawLineColumn(ctx, x, colW, h, value, data[i - 1]);
      }
    }
  }

  destroy() {
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
    }
  }
}
