'use strict';
const fs = require('fs');

function collect() {
  const temps = {};

  // CPU temperature from thermal zone
  try {
    const temp = fs.readFileSync('/sys/class/thermal/thermal_zone0/temp', 'utf8');
    temps.cpu = parseInt(temp) / 1000;
  } catch (e) {}

  // Try hwmon for per-core temps
  try {
    const hwmonDirs = fs.readdirSync('/sys/class/hwmon/');
    for (const dir of hwmonDirs) {
      const base = `/sys/class/hwmon/${dir}`;
      try {
        const name = fs.readFileSync(`${base}/name`, 'utf8').trim();
        // Scan temp inputs
        for (let i = 1; i <= 16; i++) {
          try {
            const val = fs.readFileSync(`${base}/temp${i}_input`, 'utf8');
            const label = (() => {
              try {
                return fs.readFileSync(`${base}/temp${i}_label`, 'utf8').trim();
              } catch (e) {
                return `${name}_${i}`;
              }
            })();
            temps[label] = parseInt(val) / 1000;
          } catch (e) {
            break;
          }
        }
      } catch (e) {}
    }
  } catch (e) {}

  return temps;
}

module.exports = { collect };
