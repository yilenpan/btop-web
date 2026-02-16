// proc-box.js — Process list panel logic
'use strict';

class ProcBox {
  constructor() {
    this.elFilter = document.getElementById('proc-filter');
    this.elList = document.getElementById('proc-list');
    this.sortButtons = document.querySelectorAll('.sort-btn');

    this.processes = [];
    this.filter = '';
    this.sortBy = 'cpu';
    this.maxDisplay = 20;

    this._initListeners();
  }

  _initListeners() {
    // Filter input
    this.elFilter.addEventListener('input', (e) => {
      this.filter = e.target.value.toLowerCase();
      this._render();
    });

    // Sort buttons
    for (const btn of this.sortButtons) {
      btn.addEventListener('click', () => {
        for (const b of this.sortButtons) b.classList.remove('active');
        btn.classList.add('active');
        this.sortBy = btn.dataset.sort;
        this._render();
      });
    }
  }

  update(data) {
    if (!data || !Array.isArray(data)) return;

    Utils.scheduleUpdate(() => {
      this.processes = data;
      this._render();
    });
  }

  _render() {
    let filtered = this.processes;

    // Apply filter
    if (this.filter) {
      filtered = filtered.filter(p =>
        p.name.toLowerCase().includes(this.filter) ||
        p.user.toLowerCase().includes(this.filter) ||
        String(p.pid).includes(this.filter)
      );
    }

    // Sort
    filtered.sort((a, b) => {
      switch (this.sortBy) {
        case 'cpu': return b.cpu - a.cpu;
        case 'mem': return b.mem - a.mem;
        case 'pid': return a.pid - b.pid;
        case 'name': return a.name.localeCompare(b.name);
        default: return b.cpu - a.cpu;
      }
    });

    // Limit display
    const display = filtered.slice(0, this.maxDisplay);

    // Rebuild list efficiently
    const existingRows = this.elList.children;
    const neededRows = display.length;

    // Update existing rows or create new ones
    for (let i = 0; i < Math.max(neededRows, existingRows.length); i++) {
      const proc = display[i];
      let row = existingRows[i];

      if (!proc) {
        // Remove excess rows
        if (row) row.remove();
        continue;
      }

      if (!row) {
        // Create new row
        row = document.createElement('div');
        row.className = 'proc-row';
        row.innerHTML = `
          <span class="proc-pid"></span>
          <span class="proc-name"></span>
          <span class="proc-threads"></span>
          <span class="proc-user"></span>
          <span class="proc-mem"></span>
          <span class="proc-cpu"></span>
        `;
        this.elList.appendChild(row);
      }

      // Update row content
      const pid = row.querySelector('.proc-pid');
      const name = row.querySelector('.proc-name');
      const threads = row.querySelector('.proc-threads');
      const user = row.querySelector('.proc-user');
      const mem = row.querySelector('.proc-mem');
      const cpu = row.querySelector('.proc-cpu');

      pid.textContent = proc.pid;
      name.textContent = proc.name.substring(0, 20);
      name.title = proc.name;
      threads.textContent = proc.threads;
      user.textContent = proc.user.substring(0, 8);
      mem.textContent = proc.mem.toFixed(1) + '%';
      cpu.textContent = proc.cpu.toFixed(1) + '%';

      // Color based on usage
      mem.style.color = Theme.getColor('process', proc.mem);
      cpu.style.color = Theme.getColor('cpu', proc.cpu);

      // Mini sparkline for CPU history if available
      if (proc.history && proc.history.length > 0) {
        const spark = this._sparkline(proc.history);
        // Could add sparkline element here if desired
      }
    }
  }

  _sparkline(values) {
    // Simple block-based sparkline
    const blocks = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];
    return values.slice(-5).map(v => {
      const idx = Math.min(blocks.length - 1, Math.floor((v / 100) * blocks.length));
      return blocks[idx];
    }).join('');
  }
}
