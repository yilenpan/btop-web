// mem-box.js — Memory panel logic
'use strict';

class MemBox {
  constructor() {
    this.graph = new Graph(document.getElementById('mem-graph'), {
      gradient: 'used',
      maxHistory: 300,
    });

    this.elTotal = document.getElementById('mem-total');
    this.elUsed = document.getElementById('mem-used');
    this.elFree = document.getElementById('mem-free');
    this.elCached = document.getElementById('mem-cached');
    this.elAvail = document.getElementById('mem-avail');
    this.elSwap = document.getElementById('mem-swap');

    this.elMeterUsed = document.getElementById('meter-used');
    this.elMeterFree = document.getElementById('meter-free');
    this.elMeterCached = document.getElementById('meter-cached');
    this.elMeterAvail = document.getElementById('meter-avail');
    this.elMeterSwap = document.getElementById('meter-swap');

    this.elDiskList = document.getElementById('disk-list');

    this.lastDiskCount = 0;
  }

  update(data) {
    if (!data) return;

    Utils.scheduleUpdate(() => {
      const total = data.total || 1;
      const usedPct = (data.used / total) * 100;
      const freePct = (data.free / total) * 100;
      const cachedPct = (data.cached / total) * 100;
      const availPct = (data.available / total) * 100;
      const swapPct = data.swapTotal > 0 ? (data.swapUsed / data.swapTotal) * 100 : 0;

      this.elTotal.textContent = Utils.formatBytes(data.total);
      this.elUsed.textContent = Utils.formatBytes(data.used);
      this.elFree.textContent = Utils.formatBytes(data.free);
      this.elCached.textContent = Utils.formatBytes(data.cached);
      this.elAvail.textContent = Utils.formatBytes(data.available);

      if (data.swapTotal > 0) {
        this.elSwap.textContent = Utils.formatBytes(data.swapUsed) + '/' + Utils.formatBytes(data.swapTotal);
      } else {
        this.elSwap.textContent = 'N/A';
      }

      Meter.update(this.elMeterUsed, usedPct);
      Meter.update(this.elMeterFree, freePct);
      Meter.update(this.elMeterCached, cachedPct);
      Meter.update(this.elMeterAvail, availPct);
      Meter.update(this.elMeterSwap, swapPct);

      // Memory graph
      this.graph.pushValue(usedPct);
    });
  }

  updateDisks(disks) {
    if (!disks || !disks.length) return;

    Utils.scheduleUpdate(() => {
      // Rebuild disk list if count changed
      if (disks.length !== this.lastDiskCount) {
        this.elDiskList.innerHTML = '';
        for (const disk of disks) {
          const row = document.createElement('div');
          row.className = 'disk-row';

          const mount = document.createElement('span');
          mount.className = 'disk-mount';
          mount.textContent = disk.mountpoint;
          mount.title = disk.device;

          const meter = document.createElement('div');
          meter.className = 'disk-meter';
          const fill = document.createElement('div');
          fill.className = 'disk-meter-fill';
          fill.style.width = disk.percent + '%';
          fill.style.background = Theme.getColor('disk', disk.percent);
          meter.appendChild(fill);

          const pct = document.createElement('span');
          pct.className = 'disk-pct';
          pct.textContent = disk.percent + '%';

          const size = document.createElement('span');
          size.className = 'disk-size';
          size.textContent = Utils.formatBytes(disk.total, 0);

          row.appendChild(mount);
          row.appendChild(meter);
          row.appendChild(pct);
          row.appendChild(size);
          this.elDiskList.appendChild(row);
        }
        this.lastDiskCount = disks.length;
      } else {
        // Update existing rows
        const rows = this.elDiskList.children;
        for (let i = 0; i < disks.length && i < rows.length; i++) {
          const disk = disks[i];
          const row = rows[i];
          const fill = row.querySelector('.disk-meter-fill');
          if (fill) {
            fill.style.width = disk.percent + '%';
            fill.style.background = Theme.getColor('disk', disk.percent);
          }
          const pct = row.querySelector('.disk-pct');
          if (pct) pct.textContent = disk.percent + '%';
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
