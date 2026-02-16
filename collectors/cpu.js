'use strict';
const fs = require('fs');

let prevCores = null;
let prevTime = 0;

// Cache CPU model info
let cpuModel = '';
try {
  const cpuinfo = fs.readFileSync('/proc/cpuinfo', 'utf8');
  const m = cpuinfo.match(/model name\s*:\s*(.+)/);
  if (m) cpuModel = m[1].trim();
  else {
    const hw = cpuinfo.match(/Hardware\s*:\s*(.+)/);
    if (hw) cpuModel = hw[1].trim();
  }
} catch (e) {}

function collect() {
  const stat = fs.readFileSync('/proc/stat', 'utf8');
  const lines = stat.split('\n');
  const cores = [];

  for (const line of lines) {
    if (!line.startsWith('cpu')) continue;
    const parts = line.split(/\s+/);
    const name = parts[0];
    const values = parts.slice(1, 9).map(Number);
    const total = values.reduce((a, b) => a + b, 0);
    const idle = values[3] + values[4];
    cores.push({ name, total, idle });
  }

  // Read uptime
  let uptime = 0;
  try {
    const ut = fs.readFileSync('/proc/uptime', 'utf8');
    uptime = Math.floor(parseFloat(ut.split(' ')[0]));
  } catch (e) {}

  // Read frequency
  let freqMHz = 0;
  try {
    const freq = fs.readFileSync('/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq', 'utf8');
    freqMHz = Math.round(parseInt(freq) / 1000);
  } catch (e) {
    try {
      const cpuinfo = fs.readFileSync('/proc/cpuinfo', 'utf8');
      const m = cpuinfo.match(/cpu MHz\s*:\s*([\d.]+)/);
      if (m) freqMHz = Math.round(parseFloat(m[1]));
    } catch (e2) {}
  }

  let result = null;
  if (prevCores) {
    const usages = [];
    for (let i = 0; i < cores.length; i++) {
      const prev = prevCores[i];
      const cur = cores[i];
      if (!prev) continue;
      const totalDelta = cur.total - prev.total;
      const idleDelta = cur.idle - prev.idle;
      const usage = totalDelta > 0 ? Math.round(100 * (1 - idleDelta / totalDelta)) : 0;
      usages.push(Math.max(0, Math.min(100, usage)));
    }
    result = {
      total: usages[0] || 0,         // cpu (aggregate)
      cores: usages.slice(1),         // cpu0, cpu1, ...
      freqMHz,
      uptime,
      model: cpuModel,
    };
  }

  prevCores = cores;
  prevTime = Date.now();
  return result;
}

module.exports = { collect };
