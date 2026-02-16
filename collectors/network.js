'use strict';
const fs = require('fs');
const os = require('os');

let prevData = null;
let prevTime = 0;

function collect() {
  const netdev = fs.readFileSync('/proc/net/dev', 'utf8');
  const interfaces = {};
  const lines = netdev.split('\n').slice(2);

  for (const line of lines) {
    const m = line.trim().match(/^([^:]+):\s+(.*)/);
    if (!m) continue;
    const name = m[1].trim();
    if (name === 'lo') continue; // skip loopback
    const parts = m[2].trim().split(/\s+/).map(Number);
    interfaces[name] = {
      rxBytes: parts[0],
      txBytes: parts[8],
      rxPackets: parts[1],
      txPackets: parts[9],
    };
  }

  const now = Date.now();
  let result = null;

  // Pick primary interface (first non-lo with traffic, or first available)
  const ifNames = Object.keys(interfaces);
  let primary = ifNames[0] || 'eth0';
  for (const name of ifNames) {
    if (interfaces[name].rxBytes > 0 || interfaces[name].txBytes > 0) {
      primary = name;
      break;
    }
  }

  if (prevData && prevData[primary]) {
    const dt = (now - prevTime) / 1000;
    if (dt > 0) {
      const prev = prevData[primary];
      const cur = interfaces[primary];
      if (cur) {
        const dlRate = Math.max(0, (cur.rxBytes - prev.rxBytes) / dt);
        const ulRate = Math.max(0, (cur.txBytes - prev.txBytes) / dt);

        // Get IP address
        let ip = '';
        try {
          const netInterfaces = os.networkInterfaces();
          if (netInterfaces[primary]) {
            for (const addr of netInterfaces[primary]) {
              if (addr.family === 'IPv4' && !addr.internal) {
                ip = addr.address;
                break;
              }
            }
          }
        } catch (e) {}

        result = {
          interface: primary,
          download: Math.round(dlRate),
          upload: Math.round(ulRate),
          totalDownload: cur.rxBytes,
          totalUpload: cur.txBytes,
          ip,
        };
      }
    }
  }

  prevData = interfaces;
  prevTime = now;
  return result;
}

module.exports = { collect };
