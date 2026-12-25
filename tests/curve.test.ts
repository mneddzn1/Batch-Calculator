import test from 'node:test';
import assert from 'node:assert/strict';
import { placeAt, sampleCurves } from '../lib/output/motion/curve.ts';

// One curve goes 100 to the side, the next one comes back
const way = sampleCurves([{ along: 0, across: 50, length: 200, shift: 100 }, { along: 200, across: 150, length: 200, shift: -100 }], 400, 400);

test('the glowing line starts, turns and ends where it should', () => {
  assert.ok(Math.abs(placeAt(way, 400, 0) - 50) < 0.1);
  assert.ok(Math.abs(placeAt(way, 400, 100) - 100) < 0.1);
  assert.ok(Math.abs(placeAt(way, 400, 200) - 150) < 0.1);
  assert.ok(Math.abs(placeAt(way, 400, 400) - 50) < 0.1);
});

test('the glowing line has no jumps, and stays at its ends outside them', () => {
  for (let i = 1; i < way.length; i++) assert.ok(Math.abs(way[i] - way[i - 1]) < 1.5, `jump at ${i}`);
  assert.equal(placeAt(way, 400, -50), placeAt(way, 400, 0));
  assert.equal(placeAt(way, 400, 900), placeAt(way, 400, 400));
});
