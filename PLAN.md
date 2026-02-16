# btop Web Dashboard — Comprehensive Implementation Plan

## Table of Contents
1. [btop UI Analysis & Breakdown](#1-btop-ui-analysis--breakdown)
2. [Technical Implementation Strategy](#2-technical-implementation-strategy)
3. [Code Architecture](#3-code-architecture)
4. [Resource Optimization for Raspberry Pi](#4-resource-optimization-for-raspberry-pi)
5. [Implementation Roadmap](#5-implementation-roadmap)

---

## 1. btop UI Analysis & Breakdown

### 1.1 Overall Layout

btop uses a **4-panel grid layout** inside a terminal, rendered at the character/cell level. The default arrangement (top-to-bottom, left-to-right):

```
┌──────────────────────────────────────────────────────────────────┐
│                          CPU BOX                                 │
│  [CPU graph upper half]          [Per-core meters + temps]       │
│  [CPU graph lower half]          [Core1 ████░░ 45% 52°C]        │
│                                  [Core2 ██████ 78% 61°C]        │
│  Uptime: 3d 12h 04m  CPU: 23%   [Core3 ███░░░ 34% 48°C]        │
│  Clock: 12:34:56                 [Core4 █████░ 67% 55°C]        │
├────────────────────────────┬─────────────────────────────────────┤
│        MEMORY BOX          │          NETWORK BOX                │
│                            │                                     │
│  Total: 7.6 GiB           │  ▼ Download: 1.2 MiB/s             │
│  Used:  3.2 GiB ████░░   │  [download graph - purple gradient]  │
│  Free:  2.1 GiB ██░░░░   │                                     │
│  Cached: 2.3 GiB ███░░░  │  ▲ Upload: 256 KiB/s               │
│  Available: 4.4 GiB      │  [upload graph - magenta gradient]   │
│                            │                                     │
│  [memory area graph]       │  eth0: 192.168.1.100               │
│                            │                                     │
│  DISKS                     │                                     │
│  /     ████████░░ 78%     │                                     │
│  /home ██████░░░░ 56%     │                                     │
├────────────────────────────┴─────────────────────────────────────┤
│                        PROCESS BOX                               │
│  PID   Program         Threads  User    Mem%   CPU%             │
│  1234  firefox         42       yipz    8.2%   12.4%  [▁▃▅▇]   │
│  5678  code            18       yipz    6.1%    8.7%  [▂▄▆▅]   │
│  9012  btop             1       yipz    0.3%    2.1%  [▁▁▂▃]   │
│  ...                                                             │
└──────────────────────────────────────────────────────────────────┘
```

### 1.2 Panel Dimensions (Default Proportions)

| Panel | Width | Height | Position |
|-------|-------|--------|----------|
| CPU Box | 100% | ~32% | Top |
| Memory Box | ~45% | ~35% | Middle-left |
| Network Box | ~55% | ~35% | Middle-right |
| Process Box | 100% | ~33% | Bottom |

These are percentage-based and respond to terminal/window resizing.

### 1.3 Visual Elements Deep-Dive

#### Box Borders
- **Unicode box-drawing characters**: `┌ ┐ └ ┘ ─ │` (rounded corners: `╭ ╮ ╰ ╯`)
- **Title badges** embedded in top border: `┤ CPU ├` style with highlight color
- **Divider lines** between sub-sections use `─` with dimmer color (`#303030`)
- Border colors per box:
  - CPU: `#556d59` (muted green)
  - Memory: `#6c6c4b` (muted olive)
  - Network: `#5c588d` (muted purple)
  - Process: `#805252` (muted red)

#### Graphs (Braille Characters)
btop uses **Unicode Braille Patterns (U+2800–U+28FF)** to render high-resolution graphs. Each braille character encodes a 2×4 dot grid, giving **2x horizontal, 4x vertical** sub-character resolution.

The braille symbol lookup is a 5×5 matrix (25 symbols) where indices represent (previous_value × 5 + current_value):
```
" ", "⢀", "⢠", "⢰", "⢸",
"⡀", "⣀", "⣠", "⣰", "⣸",
"⡄", "⣄", "⣤", "⣴", "⣼",
"⡆", "⣆", "⣦", "⣶", "⣾",
"⡇", "⣇", "⣧", "⣷", "⣿"
```

Alternative symbol sets: `block` (▗▖▄▐▌▙▟█) and `tty` (░▒█).

#### Color Gradients
btop uses **101-step color gradients** (indexed 0–100) for graphs and meters. Each gradient has start/mid/end colors that are linearly interpolated in RGB space:

| Gradient | Start → Mid → End | Usage |
|----------|-------------------|-------|
| `cpu` | `#77ca9b` → `#cbc06c` → `#dc4c4c` | CPU usage (green→yellow→red) |
| `temp` | `#4897d4` → `#5474e8` → `#ff40b6` | Temperature (blue→purple→pink) |
| `free` | `#384f21` → `#b5e685` → `#dcff85` | Free memory |
| `cached` | `#163350` → `#74e6fc` → `#26c5ff` | Cached memory |
| `available` | `#4e3f0e` → `#ffd77a` → `#ffb814` | Available memory |
| `used` | `#592b26` → `#d9626d` → `#ff4769` | Used memory |
| `download` | `#291f75` → `#4f43a3` → `#b0a9de` | Download speed |
| `upload` | `#620665` → `#7d4180` → `#dcafde` | Upload speed |
| `process` | `#80d0a3` → `#dcd179` → `#d45454` | Process CPU usage |

#### Meter Bars
Horizontal bars using `■` (U+25A0) with gradient coloring. Background unfilled portion uses `meter_bg` color (`#404040`).

```
████████░░░░ 67%
^gradient^  ^meter_bg^
```

#### Key Colors (Default Theme)
| Element | Color | Hex |
|---------|-------|-----|
| Background | Near-black | `#000000` (transparent) |
| Main foreground | Light gray | `#cccccc` |
| Title text | Bright white | `#eeeeee` |
| Highlight/accent | Red | `#b54040` |
| Selected background | Dark red | `#6a2f2f` |
| Inactive/dim text | Dark gray | `#404040` |
| Graph axis text | Medium gray | `#606060` |
| Process misc (tree) | Green | `#0de756` |

### 1.4 CPU Box Details
- **Upper graph**: Total CPU usage, full width, using braille with `cpu` gradient
- **Lower graph**: Can mirror upper or show different metric, optionally inverted
- **Right sidebar**: Per-core meters with percentage + optional temperature
- **Header elements**: Clock (configurable strftime), CPU model name, frequency
- **Footer elements**: Uptime, total CPU percentage, battery (if applicable)
- Core meters arranged in columns based on core count

### 1.5 Memory Box Details
- **Area graph**: Stacked area showing used/cached/available/free proportions
- **Text stats**: Total, Used, Free, Cached, Available, Swap (with values + meters)
- **Disk section**: Below memory, showing mountpoints with usage bars
- **Disk I/O**: Read/write speeds per disk

### 1.6 Network Box Details
- **Two graphs**: Download (top half) and Upload (bottom half)
- **Auto-scaling**: Y-axis adjusts to peak values
- **Stats**: Current speed, total transferred, interface name, IP address
- **Interface selector**: Cycle through available interfaces

### 1.7 Process Box Details
- **Sortable columns**: PID, Program, Arguments, Threads, User, Memory%, CPU%
- **Per-process mini-graph**: Tiny braille sparkline showing CPU history
- **Color gradient**: Rows use `process` gradient based on CPU usage
- **Tree view**: Indented with `├─ └─` connectors, green `proc_misc` color
- **Selected row**: Highlighted with `selected_bg`/`selected_fg`
- **Filter bar**: Text input for process filtering
- **Scrollable**: With visible scroll position indicator

---

## 2. Technical Implementation Strategy

### 2.1 Core Technology Stack

| Component | Technology | Rationale |
|-----------|-----------|-----------|
| **Frontend** | Vanilla HTML/CSS/JS | Zero framework overhead, minimal bundle |
| **Graph rendering** | `<canvas>` 2D API | Far more efficient than DOM/SVG for dense pixel data |
| **Text/UI chrome** | DOM with CSS Grid | Box borders, labels, meters — sparse updates |
| **Backend** | Node.js (single file) | Already on the Pi, lightweight HTTP + WebSocket |
| **Data transport** | WebSocket (binary) | Minimal overhead, push-based, ~50-200 bytes/update |
| **System data** | `/proc` + `/sys` direct reads | Same approach as btop itself, no external deps |

### 2.2 Rendering Approach: Hybrid Canvas + DOM

**Why not pure Canvas?**
Text rendering on canvas is expensive and doesn't benefit from browser font shaping. Box borders, labels, and process table text are better as DOM.

**Why not pure DOM?**
Graphs with braille-like resolution would require thousands of `<span>` elements with individual colors. Canvas draws pixels directly with zero DOM overhead.

**The hybrid approach:**
```
┌─────────────────────────────────────────────┐
│ DOM Layer (CSS Grid)                         │
│  ┌─────────┐  ┌─────────┐                  │
│  │ Canvas   │  │ Canvas   │  ← Graph areas  │
│  │ (CPU     │  │ (Network │    are <canvas>  │
│  │  graph)  │  │  graphs) │    elements      │
│  └─────────┘  └─────────┘                  │
│  [DOM text elements for labels/meters]       │
│  [DOM table for process list]                │
└─────────────────────────────────────────────┘
```

Each "box" is a DOM container with:
- A `<canvas>` element for its graph area(s)
- DOM elements for text labels, meters, and stats
- CSS-drawn borders (using `border` + `border-radius`)

### 2.3 Font & Character Rendering

**Monospace font**: Use a system monospace font or bundle a small subset:
- `"JetBrains Mono", "Fira Code", "Cascadia Code", "Consolas", monospace`

**Braille characters in Canvas**: Instead of rendering actual Unicode braille, we'll **draw the equivalent dot patterns directly on canvas**. This gives us:
- Perfect alignment (no font-dependent glyph sizing)
- Sub-pixel rendering capability
- Gradient coloring per-column trivially
- No font dependency issues

Each "braille cell" on canvas = a 2×4 pixel grid (scaled to match character size). We draw filled dots/rectangles at the positions that would be filled in the braille character.

### 2.4 Graph Rendering Pipeline

```
Data (0-100 values) 
  → Ring buffer (fixed-size typed array)
    → Canvas draw call (single pass, left-to-right)
      → Gradient color lookup (pre-computed 101-entry array)
        → fillRect() per column with appropriate color
```

**Key optimizations:**
1. **Ring buffer with typed arrays**: `Float32Array` for data, `Uint32Array` for pre-computed RGBA gradient
2. **Incremental drawing**: On each update, shift canvas left by 1 column (`drawImage` self-copy), draw only the new rightmost column
3. **Gradient as ImageData**: Pre-compute gradient as a lookup table of RGBA values

### 2.5 Meter Bar Rendering

Meters are simple enough for DOM:
```html
<div class="meter">
  <div class="meter-fill" style="width: 67%; background: linear-gradient(to right, #77ca9b, #cbc06c, #dc4c4c);">
  </div>
  <span class="meter-label">67%</span>
</div>
```

Update only the `width` and `textContent` when values change — no reflow triggered if using `transform: scaleX()` instead.

### 2.6 Box Border Rendering

**CSS approach** (not Unicode characters):
```css
.box {
  border: 1px solid var(--box-color);
  border-radius: 6px; /* simulates rounded corners */
  position: relative;
}
.box-title {
  position: absolute;
  top: -0.6em;
  left: 1em;
  background: var(--bg);
  padding: 0 0.5em;
  color: var(--title-color);
  font-weight: bold;
}
```

This perfectly replicates the `╭─┤ Title ├─╮` look without any Unicode rendering issues.

---

## 3. Code Architecture

### 3.1 File Structure

```
btop-web/
├── server.js              # Node.js backend (HTTP + WebSocket + data collection)
├── public/
│   ├── index.html         # Single HTML file with inline critical CSS
│   ├── style.css          # Styles (theme colors, grid layout, animations)
│   ├── app.js             # Main application entry
│   ├── modules/
│   │   ├── connection.js  # WebSocket client manager
│   │   ├── theme.js       # Color definitions, gradient generator
│   │   ├── graph.js       # Canvas-based graph renderer (shared)
│   │   ├── meter.js       # Meter bar component
│   │   ├── cpu-box.js     # CPU panel logic
│   │   ├── mem-box.js     # Memory panel logic
│   │   ├── net-box.js     # Network panel logic
│   │   ├── proc-box.js    # Process list panel logic
│   │   └── utils.js       # Formatters (bytes, time, percentage)
│   └── fonts/             # Optional: subset monospace font (~20KB)
├── collectors/
│   ├── cpu.js             # /proc/stat parser
│   ├── memory.js          # /proc/meminfo parser
│   ├── network.js         # /proc/net/dev parser
│   ├── disk.js            # /proc/diskstats + statvfs
│   ├── process.js         # /proc/[pid]/stat scanner
│   └── sensors.js         # /sys/class/thermal + hwmon
├── package.json           # Minimal (only ws dependency)
└── PLAN.md                # This file
```

### 3.2 Backend Architecture (server.js)

```javascript
// Core architecture
const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws'); // only external dependency

// Collection intervals (ms)
const INTERVALS = {
  cpu: 2000,      // CPU stats
  memory: 3000,   // Memory + swap
  network: 2000,  // Network throughput
  disk: 5000,     // Disk usage + I/O
  process: 3000,  // Process list
  sensors: 5000,  // Temperature sensors
};

class SystemCollector {
  constructor() {
    this.prevCpu = null;
    this.prevNet = null;
    this.prevDiskIO = null;
    // Ring buffers for graph history (server-side for new client catchup)
    this.history = {
      cpu: new Float32Array(300),    // 5 min at 1/sec
      netDown: new Float32Array(300),
      netUp: new Float32Array(300),
    };
  }
  
  // Each collector reads /proc files directly — see §3.3
  collectCpu() { /* ... */ }
  collectMemory() { /* ... */ }
  collectNetwork() { /* ... */ }
  collectDisk() { /* ... */ }
  collectProcesses() { /* ... */ }
  collectSensors() { /* ... */ }
}

// Binary message protocol — see §3.4
class MessageEncoder {
  static encodeCpu(data) { /* returns ArrayBuffer */ }
  static encodeMemory(data) { /* returns ArrayBuffer */ }
  // ...
}
```

### 3.3 Data Collection (Linux /proc Parsers)

#### CPU (`/proc/stat`)
```javascript
// Parse /proc/stat for per-core CPU usage
function collectCpu() {
  const stat = fs.readFileSync('/proc/stat', 'utf8');
  const lines = stat.split('\n');
  const cores = [];
  
  for (const line of lines) {
    if (!line.startsWith('cpu')) continue;
    const parts = line.split(/\s+/);
    const name = parts[0];
    // user, nice, system, idle, iowait, irq, softirq, steal
    const values = parts.slice(1, 9).map(Number);
    const total = values.reduce((a, b) => a + b, 0);
    const idle = values[3] + values[4]; // idle + iowait
    
    cores.push({ name, total, idle });
  }
  
  // Calculate delta from previous reading
  // usage% = 100 * (1 - (idle_delta / total_delta))
  return calculateDeltas(cores, this.prevCpu);
}
```

#### Memory (`/proc/meminfo`)
```javascript
function collectMemory() {
  const meminfo = fs.readFileSync('/proc/meminfo', 'utf8');
  const values = {};
  for (const line of meminfo.split('\n')) {
    const match = line.match(/^(\w+):\s+(\d+)/);
    if (match) values[match[1]] = parseInt(match[2]) * 1024; // KB→bytes
  }
  return {
    total: values.MemTotal,
    free: values.MemFree,
    available: values.MemAvailable,
    cached: values.Cached + values.SReclaimable,
    used: values.MemTotal - values.MemAvailable,
    swapTotal: values.SwapTotal,
    swapUsed: values.SwapTotal - values.SwapFree,
  };
}
```

#### Network (`/proc/net/dev`)
```javascript
function collectNetwork() {
  const netdev = fs.readFileSync('/proc/net/dev', 'utf8');
  const interfaces = {};
  for (const line of netdev.split('\n').slice(2)) {
    const match = line.trim().match(/^(\w+):\s+(.*)/);
    if (!match) continue;
    const parts = match[2].split(/\s+/).map(Number);
    interfaces[match[1]] = {
      rxBytes: parts[0],
      txBytes: parts[8],
    };
  }
  // Calculate rates from deltas
  return calculateNetRates(interfaces, this.prevNet, this.prevTime);
}
```

#### Processes (`/proc/[pid]/stat`)
```javascript
function collectProcesses() {
  const pids = fs.readdirSync('/proc').filter(f => /^\d+$/.test(f));
  const processes = [];
  
  for (const pid of pids) {
    try {
      const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
      const status = fs.readFileSync(`/proc/${pid}/status`, 'utf8');
      // Parse comm, state, utime, stime, threads, rss
      processes.push(parseProcStat(pid, stat, status));
    } catch (e) {
      continue; // Process exited between readdir and read
    }
  }
  
  // Sort, calculate CPU%, limit to top N
  return processes
    .sort((a, b) => b.cpuPercent - a.cpuPercent)
    .slice(0, 50); // Only send top 50 to client
}
```

#### Temperatures (`/sys/class/thermal/` + `/sys/class/hwmon/`)
```javascript
function collectSensors() {
  const temps = {};
  // CPU temperature
  try {
    const temp = fs.readFileSync('/sys/class/thermal/thermal_zone0/temp', 'utf8');
    temps.cpu = parseInt(temp) / 1000; // millidegrees → degrees
  } catch (e) {}
  
  // Per-core temps from hwmon
  const hwmonDirs = fs.readdirSync('/sys/class/hwmon/');
  for (const dir of hwmonDirs) {
    // Scan for temp*_input files
    // ...
  }
  return temps;
}
```

### 3.4 Binary WebSocket Protocol

To minimize bandwidth and parsing overhead, we use a compact binary protocol instead of JSON:

```
Message format:
[1 byte: type] [2 bytes: length] [payload...]

Types:
  0x01 = CPU update
  0x02 = Memory update
  0x03 = Network update
  0x04 = Disk update
  0x05 = Process list
  0x06 = Sensors update
  0x10 = Full state (initial connect / catchup)

CPU payload (type 0x01):
  [1 byte: core_count]
  [N × 1 byte: usage per core (0-100)]  ← 1 byte per core is enough!
  [2 bytes: frequency MHz, uint16]
  [4 bytes: uptime seconds, uint32]

Memory payload (type 0x02):
  [4 bytes: used (MB), uint32]
  [4 bytes: cached (MB), uint32]
  [4 bytes: available (MB), uint32]
  [4 bytes: total (MB), uint32]
  [4 bytes: swap_used (MB), uint32]
  [4 bytes: swap_total (MB), uint32]
  Total: 24 bytes

Network payload (type 0x03):
  [4 bytes: download bytes/sec, uint32]
  [4 bytes: upload bytes/sec, uint32]
  [8 bytes: total_download, uint64]
  [8 bytes: total_upload, uint64]
  Total: 24 bytes

Process payload (type 0x05):
  [1 byte: count]
  [N × variable: pid(4) + cpu%(1) + mem%(1) + threads(2) + uid(2) + namelen(1) + name(var)]
```

**Typical update size**: ~200-400 bytes per cycle (vs ~5-15KB for equivalent JSON).

### 3.5 Frontend Architecture

```javascript
// app.js — Main entry
class BtopWeb {
  constructor() {
    this.connection = new Connection('ws://localhost:7681');
    this.theme = new Theme('default');
    
    // Create panels
    this.cpuBox = new CpuBox(document.getElementById('cpu-box'));
    this.memBox = new MemBox(document.getElementById('mem-box'));
    this.netBox = new NetBox(document.getElementById('net-box'));
    this.procBox = new ProcBox(document.getElementById('proc-box'));
    
    // Message dispatch
    this.connection.onMessage = (type, data) => {
      switch (type) {
        case 0x01: this.cpuBox.update(data); break;
        case 0x02: this.memBox.update(data); break;
        case 0x03: this.netBox.update(data); break;
        case 0x05: this.procBox.update(data); break;
      }
    };
  }
}
```

#### Graph Component (graph.js)
```javascript
class BrailleGraph {
  constructor(canvas, options) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false }); // opaque = faster
    this.width = options.width;    // in "character cells"
    this.height = options.height;
    this.gradient = options.gradient; // pre-computed Uint32Array[101]
    
    // Ring buffer for data
    this.data = new Float32Array(this.width * 2); // 2 values per cell
    this.head = 0;
    
    // Pre-computed ImageData for the gradient lookup
    this.gradientColors = this.computeGradient(options.gradientStops);
  }
  
  // Shift-and-append: O(1) per update
  pushValue(value) {
    this.data[this.head] = value;
    this.head = (this.head + 1) % this.data.length;
    this.drawIncremental(value);
  }
  
  drawIncremental(value) {
    const ctx = this.ctx;
    const cellW = 2; // pixels per cell width
    const cellH = this.canvas.height;
    
    // Shift existing content left by cellW pixels
    const imageData = ctx.getImageData(cellW, 0, this.canvas.width - cellW, cellH);
    ctx.putImageData(imageData, 0, 0);
    
    // Draw new column on right edge
    const x = this.canvas.width - cellW;
    const fillH = (value / 100) * cellH;
    
    // Background
    ctx.fillStyle = '#000000';
    ctx.fillRect(x, 0, cellW, cellH);
    
    // Gradient-colored fill
    // Draw pixel-by-pixel vertically for proper gradient
    for (let y = 0; y < fillH; y++) {
      const pct = Math.round((1 - y / cellH) * 100);
      ctx.fillStyle = this.gradientColors[pct];
      ctx.fillRect(x, cellH - fillH + y, cellW, 1);
    }
  }
  
  // Full redraw (resize, initial load)
  drawFull() {
    // Iterate ring buffer, draw all columns
  }
}
```

### 3.6 HTML Structure

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>btop — System Monitor</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div id="dashboard">
    <!-- CPU Box -->
    <div id="cpu-box" class="box">
      <div class="box-title"><span class="key">1</span> CPU</div>
      <div class="box-content">
        <div class="cpu-graph-area">
          <canvas id="cpu-graph-upper"></canvas>
          <canvas id="cpu-graph-lower"></canvas>
        </div>
        <div class="cpu-info-area">
          <div class="cpu-header">
            <span id="cpu-model"></span>
            <span id="cpu-clock"></span>
          </div>
          <div id="cpu-cores" class="core-grid">
            <!-- Dynamically populated per-core meters -->
          </div>
          <div class="cpu-footer">
            <span id="cpu-uptime"></span>
            <span id="cpu-total"></span>
          </div>
        </div>
      </div>
    </div>

    <!-- Memory Box -->
    <div id="mem-box" class="box">
      <div class="box-title"><span class="key">2</span> MEM</div>
      <div class="box-content">
        <canvas id="mem-graph"></canvas>
        <div class="mem-stats">
          <div class="stat-row" id="mem-total"></div>
          <div class="stat-row" id="mem-used">
            <span class="label">Used:</span>
            <div class="meter" id="meter-used"></div>
            <span class="value"></span>
          </div>
          <!-- Similar for free, cached, available, swap -->
        </div>
        <div id="disk-list" class="disk-section">
          <!-- Dynamically populated disk meters -->
        </div>
      </div>
    </div>

    <!-- Network Box -->
    <div id="net-box" class="box">
      <div class="box-title"><span class="key">3</span> NET</div>
      <div class="box-content">
        <div class="net-download">
          <span class="net-label">▼ <span id="net-dl-speed"></span></span>
          <canvas id="net-dl-graph"></canvas>
        </div>
        <div class="net-upload">
          <span class="net-label">▲ <span id="net-ul-speed"></span></span>
          <canvas id="net-ul-graph"></canvas>
        </div>
        <div class="net-stats">
          <span id="net-interface"></span>
          <span id="net-ip"></span>
        </div>
      </div>
    </div>

    <!-- Process Box -->
    <div id="proc-box" class="box">
      <div class="box-title"><span class="key">4</span> PROC</div>
      <div class="box-header">
        <input type="text" id="proc-filter" placeholder="Filter...">
        <div class="proc-sort-controls">
          <!-- Sort buttons -->
        </div>
      </div>
      <div id="proc-list" class="proc-table">
        <!-- Dynamically populated process rows -->
      </div>
    </div>
  </div>
  
  <script type="module" src="app.js"></script>
</body>
</html>
```

### 3.7 CSS Layout (Grid-Based)

```css
:root {
  /* Default theme colors */
  --bg: #0a0a0a;
  --fg: #cccccc;
  --title: #eeeeee;
  --hi-fg: #b54040;
  --inactive: #404040;
  --divider: #303030;
  
  --cpu-box: #556d59;
  --mem-box: #6c6c4b;
  --net-box: #5c588d;
  --proc-box: #805252;
  
  --font: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace;
  --font-size: 13px;
}

* { margin: 0; padding: 0; box-sizing: border-box; }

body {
  background: var(--bg);
  color: var(--fg);
  font-family: var(--font);
  font-size: var(--font-size);
  overflow: hidden;
  height: 100vh;
}

#dashboard {
  display: grid;
  grid-template-columns: 1fr;
  grid-template-rows: 32fr 35fr 33fr;
  gap: 0;
  height: 100vh;
  padding: 2px;
}

/* Middle row splits into mem + net */
#dashboard {
  grid-template-areas:
    "cpu cpu"
    "mem net"
    "proc proc";
  grid-template-columns: 45% 55%;
  grid-template-rows: 32% 35% 33%;
}

#cpu-box  { grid-area: cpu; }
#mem-box  { grid-area: mem; }
#net-box  { grid-area: net; }
#proc-box { grid-area: proc; }

.box {
  border: 1px solid;
  border-radius: 6px;
  position: relative;
  overflow: hidden;
  margin: 1px;
}

#cpu-box  { border-color: var(--cpu-box); }
#mem-box  { border-color: var(--mem-box); }
#net-box  { border-color: var(--net-box); }
#proc-box { border-color: var(--proc-box); }

.box-title {
  position: absolute;
  top: -1px;
  left: 12px;
  background: var(--bg);
  padding: 0 8px;
  font-weight: bold;
  color: var(--title);
  z-index: 1;
  font-size: 0.9em;
  transform: translateY(-50%);
}

.box-title .key {
  color: var(--hi-fg);
  font-size: 0.7em;
  vertical-align: super;
}

.box-content {
  padding: 8px;
  height: 100%;
  display: flex;
}

/* Meter bars */
.meter {
  height: 12px;
  background: var(--inactive);
  border-radius: 1px;
  overflow: hidden;
  flex: 1;
  margin: 0 8px;
}

.meter-fill {
  height: 100%;
  transition: width 0.3s ease;
}

/* Process table */
.proc-table {
  font-size: 0.85em;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--inactive) transparent;
}

.proc-row {
  display: grid;
  grid-template-columns: 60px 1fr 50px 60px 60px 60px 50px;
  padding: 1px 4px;
  cursor: default;
}

.proc-row:hover {
  background: var(--divider);
}

.proc-row.selected {
  background: #6a2f2f;
  color: #eeeeee;
}

/* Canvas graphs fill their containers */
canvas {
  display: block;
  width: 100%;
  height: 100%;
  image-rendering: pixelated; /* crisp pixel art look */
}
```

---

## 4. Resource Optimization for Raspberry Pi

### 4.1 Backend Optimizations

#### 4.1.1 Efficient /proc Reading
```javascript
// Use fs.readFileSync with a reusable Buffer to avoid GC pressure
const readBuf = Buffer.alloc(8192);

function readProcFile(path) {
  const fd = fs.openSync(path, 'r');
  const bytesRead = fs.readSync(fd, readBuf, 0, readBuf.length, 0);
  fs.closeSync(fd);
  return readBuf.toString('utf8', 0, bytesRead);
}
```

#### 4.1.2 Process Scanning Optimization
- **Only scan top N processes**: Sort by CPU in the previous cycle, only re-read top 100 PIDs + any new PIDs
- **Batch reads**: Read `/proc/[pid]/stat` and `/proc/[pid]/status` in a tight loop, minimize syscall overhead
- **Skip kernel threads**: Filter PIDs with `ppid === 2` early
- **Cache UID→username mapping**: Read `/etc/passwd` once at startup

#### 4.1.3 Staggered Collection
Don't collect everything at once — stagger intervals to spread CPU load:
```javascript
// Stagger collection to avoid CPU spikes
setTimeout(() => setInterval(collectCpu, 2000), 0);
setTimeout(() => setInterval(collectMemory, 3000), 500);
setTimeout(() => setInterval(collectNetwork, 2000), 1000);
setTimeout(() => setInterval(collectProcesses, 3000), 1500);
setTimeout(() => setInterval(collectDisk, 10000), 2000);
setTimeout(() => setInterval(collectSensors, 5000), 2500);
```

#### 4.1.4 Memory Limits
```javascript
// Limit WebSocket message queue
wss.clients.forEach(client => {
  if (client.bufferedAmount > 4096) {
    // Client can't keep up, skip this update
    return;
  }
  client.send(data);
});
```

### 4.2 Frontend Optimizations

#### 4.2.1 Canvas Rendering Budget
- **Target**: <2ms per graph update (16ms budget at 60fps, but we only update every 2s)
- **Technique**: Incremental scroll + single column draw (not full redraw)
- **Memory**: One `ImageData` object per graph, reused (not reallocated)

#### 4.2.2 DOM Update Batching
```javascript
// Batch all DOM mutations into a single requestAnimationFrame
let pendingUpdates = [];

function scheduleUpdate(fn) {
  pendingUpdates.push(fn);
  if (pendingUpdates.length === 1) {
    requestAnimationFrame(flushUpdates);
  }
}

function flushUpdates() {
  for (const fn of pendingUpdates) fn();
  pendingUpdates.length = 0;
}
```

#### 4.2.3 Process List Virtualization
Only render visible rows (virtual scrolling):
```javascript
class VirtualList {
  constructor(container, rowHeight) {
    this.container = container;
    this.rowHeight = rowHeight;
    this.data = [];
    this.scrollTop = 0;
    this.visibleRows = Math.ceil(container.clientHeight / rowHeight) + 2;
    
    // Create a pool of reusable row elements
    this.pool = [];
    for (let i = 0; i < this.visibleRows; i++) {
      const row = document.createElement('div');
      row.className = 'proc-row';
      // Pre-create child spans
      for (let j = 0; j < 7; j++) {
        row.appendChild(document.createElement('span'));
      }
      this.pool.push(row);
      container.appendChild(row);
    }
    
    // Spacer for scroll height
    this.spacer = document.createElement('div');
    container.appendChild(this.spacer);
  }
  
  update(processes) {
    this.data = processes;
    this.spacer.style.height = `${processes.length * this.rowHeight}px`;
    this.render();
  }
  
  render() {
    const startIdx = Math.floor(this.scrollTop / this.rowHeight);
    for (let i = 0; i < this.pool.length; i++) {
      const dataIdx = startIdx + i;
      const row = this.pool[i];
      if (dataIdx < this.data.length) {
        const proc = this.data[dataIdx];
        row.children[0].textContent = proc.pid;
        row.children[1].textContent = proc.name;
        // ... etc
        row.style.transform = `translateY(${dataIdx * this.rowHeight}px)`;
        row.style.display = '';
      } else {
        row.style.display = 'none';
      }
    }
  }
}
```

#### 4.2.4 Minimize CSS Reflows
- Use `transform` for animations instead of `width`/`height`
- Use `textContent` instead of `innerHTML`
- Avoid reading layout properties (`.offsetHeight`, `.getBoundingClientRect()`) during updates
- Pre-calculate all sizes on resize, store in JS variables

#### 4.2.5 Idle Tab Handling
```javascript
// Pause updates when tab is not visible
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    connection.pause(); // Stop processing incoming messages
  } else {
    connection.resume();
    // Request full state refresh
    connection.send(new Uint8Array([0xFF]));
  }
});
```

### 4.3 Network Optimization

#### 4.3.1 Delta Compression for Process List
Instead of sending the full process list every cycle, send only changes:
```javascript
// Server-side
function diffProcessList(prev, current) {
  const added = current.filter(p => !prevPids.has(p.pid));
  const removed = prevPids.filter(pid => !currentPids.has(pid));
  const changed = current.filter(p => {
    const old = prevMap.get(p.pid);
    return old && (old.cpu !== p.cpu || old.mem !== p.mem);
  });
  return { added, removed, changed };
}
```

#### 4.3.2 Adaptive Update Rate
```javascript
// Server monitors client latency, reduces frequency if struggling
const CLIENT_LATENCY_THRESHOLD = 500; // ms

wss.on('connection', (ws) => {
  ws.updateInterval = 2000;
  ws.on('pong', () => {
    const latency = Date.now() - ws.lastPing;
    if (latency > CLIENT_LATENCY_THRESHOLD) {
      ws.updateInterval = Math.min(ws.updateInterval + 500, 10000);
    } else {
      ws.updateInterval = Math.max(ws.updateInterval - 100, 2000);
    }
  });
});
```

### 4.4 Resource Budget

Target resource usage on Raspberry Pi 5:

| Resource | Budget | Notes |
|----------|--------|-------|
| CPU (server) | <3% | Mostly sleeping, brief /proc reads |
| CPU (client) | <2% per update | Canvas incremental draw + DOM patches |
| RAM (server) | <25 MB | Node.js baseline + buffers |
| RAM (client) | <30 MB | Browser tab baseline |
| Network | <1 KB/sec | Binary protocol, delta updates |
| Disk I/O | Read-only | No logging in production |

---

## 5. Implementation Roadmap

### Phase 1: Foundation (Day 1-2)
- [ ] Set up project structure
- [ ] Implement server with static file serving + WebSocket
- [ ] Build CPU collector (`/proc/stat` parser)
- [ ] Build memory collector (`/proc/meminfo` parser)
- [ ] Create basic HTML layout with CSS Grid
- [ ] Implement theme color system (CSS variables)

### Phase 2: Core UI (Day 3-4)
- [ ] Canvas graph component (with incremental rendering)
- [ ] CPU box: graph + per-core meters
- [ ] Memory box: stats + meter bars
- [ ] Box border styling (CSS rounded corners + title badges)
- [ ] WebSocket binary protocol (encode/decode)

### Phase 3: Network & Disk (Day 5)
- [ ] Network collector (`/proc/net/dev`)
- [ ] Network box: dual graphs (download/upload) + stats
- [ ] Disk collector (`statvfs` + `/proc/diskstats`)
- [ ] Disk section in memory box

### Phase 4: Process List (Day 6-7)
- [ ] Process collector (`/proc/[pid]/stat` scanner)
- [ ] Virtual scrolling process table
- [ ] Process sorting (CPU, memory, PID, name)
- [ ] Process filtering
- [ ] Per-process mini CPU sparkline

### Phase 5: Polish & Optimize (Day 8-9)
- [ ] Temperature sensors integration
- [ ] Color gradient refinement (match btop exactly)
- [ ] Responsive layout (handle different screen sizes)
- [ ] Connection reconnection logic
- [ ] Idle tab optimization
- [ ] Performance profiling & tuning on actual Pi

### Phase 6: Extras (Day 10)
- [ ] Clock display (strftime-style)
- [ ] Uptime display
- [ ] Keyboard shortcuts (1-4 to toggle boxes)
- [ ] Dark/light theme switching
- [ ] Installation script / systemd service

---

## Appendix A: Gradient Computation Reference

Pre-computing the 101-step gradient (same algorithm as btop):

```javascript
function computeGradient(startHex, midHex, endHex) {
  const start = hexToRgb(startHex);
  const mid = midHex ? hexToRgb(midHex) : null;
  const end = hexToRgb(endHex);
  const gradient = new Array(101);
  
  if (mid) {
    // Two-segment: 0-50 start→mid, 50-100 mid→end
    for (let i = 0; i <= 50; i++) {
      const t = i / 50;
      gradient[i] = rgbToHex(
        Math.round(start[0] + t * (mid[0] - start[0])),
        Math.round(start[1] + t * (mid[1] - start[1])),
        Math.round(start[2] + t * (mid[2] - start[2]))
      );
    }
    for (let i = 51; i <= 100; i++) {
      const t = (i - 50) / 50;
      gradient[i] = rgbToHex(
        Math.round(mid[0] + t * (end[0] - mid[0])),
        Math.round(mid[1] + t * (end[1] - mid[1])),
        Math.round(mid[2] + t * (end[2] - mid[2]))
      );
    }
  } else {
    // Single segment: 0-100 start→end
    for (let i = 0; i <= 100; i++) {
      const t = i / 100;
      gradient[i] = rgbToHex(
        Math.round(start[0] + t * (end[0] - start[0])),
        Math.round(start[1] + t * (end[1] - start[1])),
        Math.round(start[2] + t * (end[2] - start[2]))
      );
    }
  }
  return gradient;
}
```

## Appendix B: Default Theme Color Map (Complete)

```javascript
const DEFAULT_THEME = {
  main_bg: '#000000',
  main_fg: '#cccccc',
  title: '#eeeeee',
  hi_fg: '#b54040',
  selected_bg: '#6a2f2f',
  selected_fg: '#eeeeee',
  inactive_fg: '#404040',
  graph_text: '#606060',
  meter_bg: '#404040',
  proc_misc: '#0de756',
  cpu_box: '#556d59',
  mem_box: '#6c6c4b',
  net_box: '#5c588d',
  proc_box: '#805252',
  div_line: '#303030',
  temp_start: '#4897d4', temp_mid: '#5474e8', temp_end: '#ff40b6',
  cpu_start: '#77ca9b', cpu_mid: '#cbc06c', cpu_end: '#dc4c4c',
  free_start: '#384f21', free_mid: '#b5e685', free_end: '#dcff85',
  cached_start: '#163350', cached_mid: '#74e6fc', cached_end: '#26c5ff',
  available_start: '#4e3f0e', available_mid: '#ffd77a', available_end: '#ffb814',
  used_start: '#592b26', used_mid: '#d9626d', used_end: '#ff4769',
  download_start: '#291f75', download_mid: '#4f43a3', download_end: '#b0a9de',
  upload_start: '#620665', upload_mid: '#7d4180', upload_end: '#dcafde',
  process_start: '#80d0a3', process_mid: '#dcd179', process_end: '#d45454',
};
```

## Appendix C: System Requirements

- **Server**: Node.js 18+ with `ws` package (only dependency)
- **Client**: Any modern browser (Chrome 90+, Firefox 88+, Safari 15+)
- **OS**: Linux with `/proc` filesystem (Raspberry Pi OS, Ubuntu, Debian, etc.)
- **Font**: Any monospace font (system defaults work fine; braille chars rendered via canvas)
