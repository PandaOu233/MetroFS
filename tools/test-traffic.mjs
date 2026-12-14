import { strict as assert } from 'node:assert';
import { createTraffic, carOffset, roadHeight, ASPHALT } from '../js/traffic.js';

let seed = 318;
const cars = createTraffic(() => (seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32);
const lanes = [16, 20, 24, 28];
let minGap = Infinity;
for (let t = 0; t <= 3600; t += 0.5) {
  const trainX = 22.2 * t;
  for (const z of lanes) {
    const offsets = cars.filter(c => c.z === z).map(c => carOffset(c, t, trainX)).sort((a,b) => a-b);
    assert.ok(offsets.length > 1);
    offsets.push(offsets[0] + 2600);
    for (let i = 1; i < offsets.length; i++) {
      const gap = offsets[i] - offsets[i-1] - 4.43;
      assert.ok(gap > 30);
      minGap = Math.min(gap, minGap);
    }
  }
}
for (let x = -160; x <= 160; x += 0.1) {
  const y = roadHeight(x, 0);
  assert.ok(y >= ASPHALT);
  assert.ok(Math.abs(y - roadHeight(x + 0.1, 0)) <= 0.00401);
  if (Math.abs(x) <= 76) assert.ok(y - 0.65 > 0.6);
  if (Math.abs(x) >= 125) assert.equal(y, ASPHALT);
  assert.equal(roadHeight(x, Infinity), ASPHALT);
}
console.log('Traffic OK', cars.length, 'cars, 3600s, min bumper gap', minGap.toFixed(2), 'm');
