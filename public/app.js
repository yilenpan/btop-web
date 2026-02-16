// app.js — Main application orchestrator
'use strict';

// Message types (must match server)
const MSG = {
  CPU: 0x01,
  MEMORY: 0x02,
  NETWORK: 0x03,
  DISK: 0x04,
  PROCESS: 0x05,
  SENSORS: 0x06,
  FULL: 0x10,
};

class App {
  constructor() {
    this.cpuBox = new CpuBox();
    this.memBox = new MemBox();
    this.netBox = new NetBox();
    this.procBox = new ProcBox();

    this.conn = null;
    this.initialized = false;

    this._connect();
  }

  _connect() {
    // Determine WebSocket URL
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const wsUrl = protocol + '//' + host;

    this.conn = new Connection(wsUrl);
    this.conn.onMessage = (type, data) => this._handleMessage(type, data);
  }

  _handleMessage(type, data) {
    switch (type) {
      case MSG.CPU:
        this.cpuBox.update(data);
        break;

      case MSG.MEMORY:
        this.memBox.update(data);
        break;

      case MSG.NETWORK:
        this.netBox.update(data);
        break;

      case MSG.DISK:
        this.memBox.updateDisks(data.disks || data);
        break;

      case MSG.PROCESS:
        this.procBox.update(data.processes);
        break;

      case MSG.SENSORS:
        // Sensor data is merged with CPU updates
        break;

      case MSG.FULL:
        this._handleFullState(data);
        break;
    }
  }

  _handleFullState(data) {
    if (!this.initialized) {
      // Initial data load
      if (data.history) {
        this.cpuBox.setHistory(data.history.cpu);
        this.memBox.setHistory(data.history.memUsedPct);
        this.netBox.setHistory(data.history.netDown, data.history.netUp);
      }
      this.initialized = true;
    }

    // Update all panels
    if (data.cpu) this.cpuBox.update(data.cpu);
    if (data.memory) this.memBox.update(data.memory);
    if (data.network) this.netBox.update(data.network);
    if (data.disk) this.memBox.updateDisks(data.disk.disks || data.disk);
    if (data.process) this.procBox.update(data.process.processes);
  }
}

// Start app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  window.app = new App();
  console.log('btop-web initialized');
});
