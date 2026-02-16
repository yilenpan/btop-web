// cpu-box.js — CPU panel logic
'use strict';

class CpuBox {
  constructor() {
    this.graph = new Graph(document.getElementById('cpu-graph'), {
      gradient: 'cpu',
      maxHistory: 300,
    });

    this.elModel = document.getElementById('cpu-model');
    this.elTotalPct = document.getElementById('cpu-total-pct');
    this.elFreq = document.getElementById('cpu-freq');
    this.elUptime = document.getElementById('cpu-uptime');
    this.elTemp = document.getElementById('cpu-temp');
    this.elCores = document.getElementById('cpu-cores');
    this.elGraphLabel = document.getElementById('cpu-graph-label');

    this.coreElements = [];
    this.initialized = false;
  }

  _initCores(count) {
    this.elCores.innerHTML = '';
    this.coreElements = [];

    for (let i = 0; i < count; i++) {
      const row = document.createElement('div');
      row.className = 'core-row';

      const label = document.createElement('span');
      label.className = 'core-label';
      label.textContent = i;

      const meterContainer = document.createElement('div');
      meterContainer.className = 'core-meter';

      const meterFill = document.createElement('div');
      meterFill.className = 'core-meter-fill';
      meterContainer.appendChild(meterFill);

      const pct = document.createElement('span');
      pct.className = 'core-pct';
      pct.textContent = '0%';

      const temp = document.createElement('span');
      temp.className = 'core-temp';

      row.appendChild(label);
      row.appendChild(meterContainer);
      row.appendChild(pct);
      row.appendChild(temp);
      this.elCores.appendChild(row);

      this.coreElements.push({ meterFill, pct, temp });
    }
    this.initialized = true;
  }

  update(data) {
    if (!data) return;

    Utils.scheduleUpdate(() => {
      // Model name (once)
      if (data.model && this.elModel.textContent !== data.model) {
        this.elModel.textContent = data.model;
      }

      // Total CPU
      this.elTotalPct.textContent = data.total + '%';
      this.elTotalPct.style.color = Theme.getColor('cpu', data.total);

      // Frequency
      if (data.freqMHz) {
        this.elFreq.textContent = data.freqMHz >= 1000
          ? (data.freqMHz / 1000).toFixed(1) + ' GHz'
          : data.freqMHz + ' MHz';
      }

      // Uptime
      if (data.uptime) {
        this.elUptime.textContent = Utils.formatUptime(data.uptime);
      }

      // Temperature
      if (data.temps && data.temps.cpu !== undefined) {
        const t = Math.round(data.temps.cpu);
        this.elTemp.textContent = t + '°C';
        this.elTemp.style.color = Theme.getColor('temp', t);
      }

      // Graph
      this.graph.pushValue(data.total);
      this.elGraphLabel.textContent = 'CPU ' + data.total + '%';

      // Per-core meters
      if (data.cores) {
        if (!this.initialized || this.coreElements.length !== data.cores.length) {
          this._initCores(data.cores.length);
        }

        for (let i = 0; i < data.cores.length; i++) {
          const val = data.cores[i];
          const el = this.coreElements[i];
          if (!el) continue;

          el.meterFill.style.width = val + '%';
          el.meterFill.style.background = Theme.getColor('cpu', val);
          el.pct.textContent = val + '%';
          el.pct.style.color = Theme.getColor('cpu', val);
        }
      }
    });
  }

  setHistory(values) {
    if (values && values.length) {
      this.graph.setHistory(values);
    }
  }
}
