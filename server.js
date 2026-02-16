'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');

const cpuCollector = require('./collectors/cpu');
const memCollector = require('./collectors/memory');
const netCollector = require('./collectors/network');
const diskCollector = require('./collectors/disk');
const procCollector = require('./collectors/process');
const sensorCollector = require('./collectors/sensors');

const PORT = 8890;

// MIME types
const MIME = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

// --- HTTP Server ---
const server = http.createServer((req, res) => {
  let urlPath = req.url.split('?')[0];
  if (urlPath === '/') urlPath = '/index.html';

  const filePath = path.join(__dirname, 'public', urlPath);
  const ext = path.extname(filePath);

  // Security: prevent directory traversal
  if (!filePath.startsWith(path.join(__dirname, 'public'))) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'max-age=3600',
    });
    res.end(data);
  });
});

// --- WebSocket Server ---
const wss = new WebSocket.Server({ server });

// Message types
const MSG = {
  CPU: 0x01,
  MEMORY: 0x02,
  NETWORK: 0x03,
  DISK: 0x04,
  PROCESS: 0x05,
  SENSORS: 0x06,
  FULL: 0x10,
};

// JSON-based encoding (simpler, still small enough)
function encode(type, data) {
  const json = JSON.stringify(data);
  const buf = Buffer.alloc(3 + Buffer.byteLength(json));
  buf[0] = type;
  buf.writeUInt16LE(Buffer.byteLength(json), 1);
  buf.write(json, 3);
  return buf;
}

// --- History buffers for graph catchup ---
const HISTORY_LEN = 300;
const history = {
  cpu: [],       // { total, cores }
  netDown: [],
  netUp: [],
  memUsedPct: [],
};

function pushHistory(arr, val) {
  arr.push(val);
  if (arr.length > HISTORY_LEN) arr.shift();
}

// --- Collection state ---
let latestCpu = null;
let latestMem = null;
let latestNet = null;
let latestDisk = null;
let latestProc = null;
let latestSensors = null;

function broadcast(type, data) {
  if (!data) return;
  const msg = encode(type, data);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      if (client.bufferedAmount > 8192) continue; // skip slow clients
      client.send(msg);
    }
  }
}

function sendFullState(ws) {
  const full = {
    cpu: latestCpu,
    memory: latestMem,
    network: latestNet,
    disk: latestDisk,
    process: latestProc,
    sensors: latestSensors,
    history: {
      cpu: history.cpu.slice(-HISTORY_LEN),
      netDown: history.netDown.slice(-HISTORY_LEN),
      netUp: history.netUp.slice(-HISTORY_LEN),
      memUsedPct: history.memUsedPct.slice(-HISTORY_LEN),
    },
  };
  const msg = encode(MSG.FULL, full);
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(msg);
  }
}

// --- Collection loops ---
// Initial read to establish baseline
cpuCollector.collect();
netCollector.collect();

// Staggered intervals
setTimeout(() => {
  setInterval(() => {
    latestCpu = cpuCollector.collect();
    if (latestCpu) {
      pushHistory(history.cpu, latestCpu.total);
      // Merge sensors
      latestSensors = sensorCollector.collect();
      if (latestSensors) latestCpu.temps = latestSensors;
      broadcast(MSG.CPU, latestCpu);
    }
  }, 2000);
}, 0);

setTimeout(() => {
  setInterval(() => {
    latestMem = memCollector.collect();
    if (latestMem) {
      const pct = Math.round((latestMem.used / latestMem.total) * 100);
      pushHistory(history.memUsedPct, pct);
      broadcast(MSG.MEMORY, latestMem);
    }
  }, 3000);
}, 500);

setTimeout(() => {
  setInterval(() => {
    latestNet = netCollector.collect();
    if (latestNet) {
      pushHistory(history.netDown, latestNet.download);
      pushHistory(history.netUp, latestNet.upload);
      broadcast(MSG.NETWORK, latestNet);
    }
  }, 2000);
}, 1000);

setTimeout(() => {
  setInterval(() => {
    const disks = diskCollector.collect();
    if (disks) {
      latestDisk = { disks: disks };
      broadcast(MSG.DISK, latestDisk);
    }
  }, 10000);
}, 1500);

setTimeout(() => {
  setInterval(() => {
    const procs = procCollector.collect();
    if (procs) {
      latestProc = { processes: procs };
      broadcast(MSG.PROCESS, latestProc);
    }
  }, 3000);
}, 2000);

setTimeout(() => {
  setInterval(() => {
    latestSensors = sensorCollector.collect();
    if (latestSensors) {
      broadcast(MSG.SENSORS, latestSensors);
    }
  }, 5000);
}, 2500);

// Also do an immediate full collection for first connections
setTimeout(() => {
  latestMem = memCollector.collect();
  latestDisk = diskCollector.collect();
  latestSensors = sensorCollector.collect();
  latestProc = procCollector.collect();
}, 100);

// --- Client connections ---
wss.on('connection', (ws) => {
  console.log(`Client connected (total: ${wss.clients.size})`);

  // Send full state after brief delay to ensure data is ready
  setTimeout(() => sendFullState(ws), 500);

  ws.on('message', (data) => {
    // Handle refresh request
    if (data[0] === 0xFF) {
      sendFullState(ws);
    }
  });

  ws.on('close', () => {
    console.log(`Client disconnected (total: ${wss.clients.size})`);
  });

  ws.on('error', (err) => {
    console.error('WebSocket error:', err.message);
  });
});

// --- Start ---
server.listen(PORT, '0.0.0.0', () => {
  console.log(`btop-web running at http://0.0.0.0:${PORT}`);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});
