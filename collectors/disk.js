'use strict';
const fs = require('fs');
const { execSync } = require('child_process');

let cachedDisks = null;
let lastCollect = 0;

function collect() {
  // Only refresh every 5 seconds
  const now = Date.now();
  if (cachedDisks && now - lastCollect < 4000) return cachedDisks;

  const disks = [];

  try {
    // Use df for mountpoint info
    const output = execSync('df -B1 --output=target,size,used,avail,pcent,source 2>/dev/null', {
      encoding: 'utf8',
      timeout: 2000,
    });
    const lines = output.trim().split('\n').slice(1);

    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      if (parts.length < 6) continue;

      const mountpoint = parts[0];
      const total = parseInt(parts[1]) || 0;
      const used = parseInt(parts[2]) || 0;
      const avail = parseInt(parts[3]) || 0;
      const pct = parseInt(parts[4]) || 0;
      const device = parts[5];

      // Filter out virtual filesystems
      if (device.startsWith('/dev/') || mountpoint === '/') {
        if (total < 1024 * 1024) continue; // Skip tiny mounts
        disks.push({
          mountpoint,
          device,
          total,
          used,
          free: avail,
          percent: pct,
        });
      }
    }
  } catch (e) {
    // Fallback: just show root
    try {
      const statfs = fs.statfsSync('/');
      const total = statfs.blocks * statfs.bsize;
      const free = statfs.bfree * statfs.bsize;
      const used = total - free;
      disks.push({
        mountpoint: '/',
        device: '/dev/root',
        total,
        used,
        free,
        percent: Math.round((used / total) * 100),
      });
    } catch (e2) {}
  }

  cachedDisks = disks;
  lastCollect = now;
  return disks;
}

module.exports = { collect };
