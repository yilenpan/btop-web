// net-box.js — Network panel logic
'use strict';

class NetBox {
  constructor() {
    this.dlGraph = new Graph(document.getElementById('net-dl-graph'), {
      gradient: 'download',
      maxHistory: 300,
    });

    this.ulGraph = new Graph(document.getElementById('net-ul-graph'), {
      gradient: 'upload',
      maxHistory: 300,
    });

    this.elDlSpeed = document.getElementById('net-dl-speed');
    this.elUlSpeed = document.getElementById('net-ul-speed');
    this.elDlTotal = document.getElementById('net-dl-total');
    this.elUlTotal = document.getElementById('net-ul-total');
    this.elIface = document.getElementById('net-iface');
    this.elIp = document.getElementById('net-ip');
  }

  update(data) {
    if (!data) return;

    Utils.scheduleUpdate(() => {
      // Speeds
      this.elDlSpeed.textContent = Utils.formatBytesRate(data.download || 0);
      this.elUlSpeed.textContent = Utils.formatBytesRate(data.upload || 0);

      // Totals (cumulative)
      if (data.downloadTotal) {
        this.elDlTotal.textContent = '▼ ' + Utils.formatBytes(data.downloadTotal);
      }
      if (data.uploadTotal) {
        this.elUlTotal.textContent = '▲ ' + Utils.formatBytes(data.uploadTotal);
      }

      // Interface and IP
      if (data.interface) {
        this.elIface.textContent = data.interface;
      }
      if (data.ip) {
        this.elIp.textContent = data.ip;
      }

      // Graphs - normalize to reasonable scale for visualization
      // Scale: 0-100% represents 0-10MB/s for visualization
      const dlNormalized = Math.min(100, ((data.download || 0) / (10 * 1024 * 1024)) * 100);
      const ulNormalized = Math.min(100, ((data.upload || 0) / (10 * 1024 * 1024)) * 100);

      this.dlGraph.pushValue(dlNormalized);
      this.ulGraph.pushValue(ulNormalized);
    });
  }

  setHistory(downValues, upValues) {
    if (downValues && downValues.length) {
      const normalized = downValues.map(v => Math.min(100, (v / (10 * 1024 * 1024)) * 100));
      this.dlGraph.setHistory(normalized);
    }
    if (upValues && upValues.length) {
      const normalized = upValues.map(v => Math.min(100, (v / (10 * 1024 * 1024)) * 100));
      this.ulGraph.setHistory(normalized);
    }
  }
}
