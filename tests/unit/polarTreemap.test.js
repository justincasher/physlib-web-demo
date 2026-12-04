import test from "node:test";
import assert from "node:assert/strict";
import { layout, cells, contains, MAX_CELL } from "../../src/lib/polarTreemap.js";

const file = (name, n) => ({ name, count: n, children: [], declarations: Array.from({ length: n }, (_, i) => ({ name: `${name}.${i}` })) });
const folder = (name, children) => ({ name, children, declarations: null, count: children.reduce((sum, c) => sum + c.count, 0) });
const area = (r) => (r.r1 ** 2 - r.r0 ** 2) * (r.a1 - r.a0);

test("every file gets a region, and bigger files get bigger regions", () => {
  const big = file("Big", 300), small = file("Small", 100), tiny = file("Tiny", 20);
  const { regions, files } = layout(folder("Top", [folder("Sub", [big, small]), tiny]), { r0: 140, r1: 250, a0: 0, a1: 0.5 });
  assert.equal(files.length, 3);
  assert.ok(area(regions.get(big)) > area(regions.get(small)));
  assert.ok(area(regions.get(small)) > area(regions.get(tiny)));
  // Without gaps the areas would be exactly in proportion; with them, close to it.
  assert.ok(Math.abs(area(regions.get(big)) / area(regions.get(small)) - 3) < 0.4);
});

test("a file is filled with one cell per declaration, all inside its region", () => {
  const region = { r0: 150, r1: 200, a0: 0.1, a1: 0.2 };
  const seen = [];
  cells({ declarations: file("F", 37).declarations, region }, (declaration, cell) => {
    seen.push(declaration.name);
    assert.ok(contains(region, (cell.r0 + cell.r1) / 2, (cell.a0 + cell.a1) / 2));
  });
  assert.equal(new Set(seen).size, 37);
});

test("cells stop growing at a maximum size, however much room there is", () => {
  const region = { r0: 150, r1: 250, a0: 0, a1: 0.5 };
  let count = 0;
  cells({ declarations: file("F", 5).declarations, region }, (declaration, cell) => {
    count++;
    assert.ok(cell.r1 - cell.r0 <= MAX_CELL + 1e-9);
    assert.ok((cell.a1 - cell.a0) * 2 * Math.PI * 200 <= MAX_CELL + 1e-9);
    assert.ok(contains(region, (cell.r0 + cell.r1) / 2, (cell.a0 + cell.a1) / 2));
  });
  assert.equal(count, 5);
});
