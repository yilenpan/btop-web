'use strict';
const fs = require('fs');

// Cache uid → username
const uidMap = new Map();
try {
  const passwd = fs.readFileSync('/etc/passwd', 'utf8');
  for (const line of passwd.split('\n')) {
    const parts = line.split(':');
    if (parts.length >= 3) {
      uidMap.set(parseInt(parts[2]), parts[0]);
    }
  }
} catch (e) {}

let prevProcs = new Map();
let prevTime = 0;
const CLK_TCK = 100; // sysconf(_SC_CLK_TCK), almost always 100 on Linux

function collect() {
  const now = Date.now();
  const dt = prevTime > 0 ? (now - prevTime) / 1000 : 0;

  let pids;
  try {
    pids = fs.readdirSync('/proc').filter(f => /^\d+$/.test(f));
  } catch (e) {
    return [];
  }

  const processes = [];
  const currentProcs = new Map();

  for (const pid of pids) {
    try {
      const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');

      // Parse /proc/[pid]/stat — comm can contain spaces/parens
      const openParen = stat.indexOf('(');
      const closeParen = stat.lastIndexOf(')');
      if (openParen === -1 || closeParen === -1) continue;

      const comm = stat.substring(openParen + 1, closeParen);
      const rest = stat.substring(closeParen + 2).split(' ');

      // Fields after (comm): state(0) ppid(1) ... utime(11) stime(12) ... num_threads(17) ... rss(21)
      const state = rest[0];
      const ppid = parseInt(rest[1]);
      const utime = parseInt(rest[11]);
      const stime = parseInt(rest[12]);
      const numThreads = parseInt(rest[17]);
      const rss = parseInt(rest[21]); // in pages

      // Skip kernel threads (ppid 2 = kthreadd)
      if (ppid === 2 && parseInt(pid) !== 2) continue;

      const totalTime = utime + stime;
      const memBytes = rss * 4096; // page size = 4096

      // Read UID from status
      let uid = 0;
      try {
        const status = fs.readFileSync(`/proc/${pid}/status`, 'utf8');
        const m = status.match(/^Uid:\s+(\d+)/m);
        if (m) uid = parseInt(m[1]);
      } catch (e) {}

      // Read cmdline for full command
      let cmdline = comm;
      try {
        const cl = fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8');
        if (cl.length > 0) {
          cmdline = cl.replace(/\0/g, ' ').trim();
        }
      } catch (e) {}

      // Calculate CPU %
      let cpuPercent = 0;
      const prev = prevProcs.get(pid);
      if (prev && dt > 0) {
        const timeDelta = totalTime - prev.totalTime;
        cpuPercent = (timeDelta / CLK_TCK / dt) * 100;
        cpuPercent = Math.max(0, Math.min(100, cpuPercent));
      }

      const userName = uidMap.get(uid) || uid.toString();

      const proc = {
        pid: parseInt(pid),
        name: comm.substring(0, 32),
        cmdline: cmdline.substring(0, 128),
        state,
        ppid,
        threads: numThreads,
        user: userName,
        cpu: Math.round(cpuPercent * 10) / 10,
        mem: memBytes,
        totalTime,
      };

      processes.push(proc);
      currentProcs.set(pid, { totalTime });
    } catch (e) {
      continue;
    }
  }

  prevProcs = currentProcs;
  prevTime = now;

  // Sort by CPU usage, return top 60
  processes.sort((a, b) => b.cpu - a.cpu);
  return processes.slice(0, 60);
}

module.exports = { collect };
