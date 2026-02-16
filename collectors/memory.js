'use strict';
const fs = require('fs');

function collect() {
  const meminfo = fs.readFileSync('/proc/meminfo', 'utf8');
  const v = {};
  for (const line of meminfo.split('\n')) {
    const m = line.match(/^(\w+):\s+(\d+)/);
    if (m) v[m[1]] = parseInt(m[2]) * 1024; // KB → bytes
  }

  return {
    total: v.MemTotal || 0,
    free: v.MemFree || 0,
    available: v.MemAvailable || 0,
    cached: (v.Cached || 0) + (v.SReclaimable || 0),
    used: (v.MemTotal || 0) - (v.MemAvailable || 0),
    buffers: v.Buffers || 0,
    swapTotal: v.SwapTotal || 0,
    swapUsed: (v.SwapTotal || 0) - (v.SwapFree || 0),
    swapFree: v.SwapFree || 0,
  };
}

module.exports = { collect };
