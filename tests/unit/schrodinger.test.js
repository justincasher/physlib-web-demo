import test from "node:test";
import assert from "node:assert/strict";
import { createDoubleSlit, settleSteps } from "../../src/lib/schrodinger.js";

const sim = createDoubleSlit();
for (let s = settleSteps(sim, 0.55); s > 0; s--) sim.step();
const separation = sim.slitOffsets[1] - sim.slitOffsets[0];
// Intensity at distance L behind the wall and height y above (or below) the centre line.
const intensity = (L, y) => sim.density(sim.wallAt + L, sim.mid + y);

// Height of the first dark fringe at distance L, located to a fraction of a cell.
function firstDarkFringe(L) {
  const at = (k) => intensity(L, k + 0.5);
  let k = 1;
  while (!(at(k) < at(k - 1) && at(k) < at(k + 1))) k++;
  const [a, b, c] = [at(k - 1), at(k), at(k + 1)];
  return k + 0.5 + (0.5 * (a - c)) / (a - 2 * b + c);
}

test("the first dark fringe is where the two paths differ by half a wavelength", () => {
  for (const L of [80, 120, 160, 200]) {
    const y = firstDarkFringe(L);
    // Measured from the far face of the wall, one cell beyond its centre.
    const difference = Math.hypot(L - 1, y + separation / 2) - Math.hypot(L - 1, y - separation / 2);
    assert.ok(Math.abs(difference / sim.wavelength - 0.5) < 0.02, `at L = ${L}: path difference ${(difference / sim.wavelength).toFixed(3)} wavelengths`);
  }
});

test("the wavelength behind the wall is the one asked for", () => {
  const n = (i) => (sim.mid + 0.5) * sim.nx + sim.wallAt + i;
  let turned = 0;
  for (let i = 150; i < 250; i++) {
    let step = Math.atan2(sim.im[n(i + 1)], sim.re[n(i + 1)]) - Math.atan2(sim.im[n(i)], sim.re[n(i)]);
    if (step < -Math.PI) step += 2 * Math.PI;
    turned += step;
  }
  assert.ok(Math.abs((2 * Math.PI * 100) / turned / sim.wavelength - 1) < 0.01);
});

test("the pattern is bright on the centre line and mirror-symmetric about it", () => {
  const darkRow = Math.round(firstDarkFringe(200) - 0.5) + 0.5;
  assert.ok(intensity(200, 0.5) > 20 * intensity(200, darkRow));
  for (let k = 0; k < 70; k++) assert.equal(intensity(200, k + 0.5), intensity(200, -k - 0.5));
});

test("a held light source leaves a propagating wave after release", () => {
  const baseline = createDoubleSlit();
  const disturbed = createDoubleSlit();
  for (let i = 0; i < 250; i++) { baseline.step(); disturbed.step(); }
  disturbed.setEmitter(160, 100);
  for (let i = 0; i < 80; i++) { baseline.step(); disturbed.step(); }
  const differenceAt = (x, y) => {
    const n = y * disturbed.nx + x;
    return Math.hypot(disturbed.re[n] - baseline.re[n], disturbed.im[n] - baseline.im[n]);
  };
  assert.ok(differenceAt(160, 100) > 0.0015, "held source emits light");
  const initialFar = differenceAt(195, 100);
  disturbed.setEmitter(null, null);
  for (let i = 0; i < 100; i++) { baseline.step(); disturbed.step(); }
  assert.ok(differenceAt(195, 100) > initialFar + 0.00015, "released light travels outward");
  assert.equal(disturbed.re[100 * disturbed.nx + disturbed.wallAt], 0);
  assert.ok(disturbed.re.every(Number.isFinite));
  assert.ok(disturbed.im.every(Number.isFinite));
});


test("the held source ramps monotonically to a fixed plateau and resets on release", () => {
  const source = createDoubleSlit();
  source.setEmitter(160, 100);
  let previous = 0;
  for (let i = 0; i < 40; i++) {
    source.step();
    assert.ok(source.emitterLevel >= previous);
    previous = source.emitterLevel;
  }
  assert.equal(source.emitterLevel, 1);
  source.setEmitter(210, 120);
  assert.equal(source.emitterLevel, 1, "moving the held source preserves its brightness");
  for (let i = 0; i < 120; i++) { source.step(); assert.equal(source.emitterLevel, 1); }
  source.setEmitter(null, null);
  assert.equal(source.emitterLevel, 0);
  source.setEmitter(160, 100);
  assert.equal(source.emitterLevel, 0);
});
