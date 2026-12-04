import test from "node:test";
import assert from "node:assert/strict";
import { WIDTH, HEIGHT, monthLabel, formatCount, linePaths, endPercent, bars, tileSummary } from "../../src/lib/growth.js";

// Fourteen months, December 2024 to January 2026, each adding ten lines.
const series = Array.from({ length: 14 }, (_, i) => {
  const date = new Date(Date.UTC(2024, 11 + i, 1));
  return { month: date.toISOString().slice(0, 7), lines: (i + 1) * 10, pullRequests: i + 1, pullRequestsTotal: ((i + 1) * (i + 2)) / 2 };
});

test("months and counts are written for reading", () => {
  assert.equal(monthLabel("2026-03"), "Mar 2026");
  assert.equal(formatCount(207000), "207,000");
});

test("a line runs from the left edge to the right, highest at its largest value", () => {
  const { line, area } = linePaths([0, 5, 10]);
  assert.equal(line, `M0.0,${HEIGHT.toFixed(1)}L150.0,47.0L${WIDTH.toFixed(1)},6.0`);
  assert.ok(area.startsWith(line) && area.endsWith("Z"));
  assert.equal(endPercent([0, 5, 10]), (6 / HEIGHT) * 100);
  assert.equal(linePaths([7]).line, "M0.0,6.0");
});

test("bars fill their slots and the last one is marked as partial", () => {
  const drawn = bars([1, 2, 4, 2]);
  assert.equal(drawn.length, 4);
  assert.equal(drawn[2].y, 6);
  assert.equal(drawn[2].height, HEIGHT - 6);
  assert.deepEqual(drawn.map((b) => b.partial), [false, false, false, true]);
  assert.ok(drawn.every((b) => b.y + b.height === HEIGHT));
});

test("a tile compares the latest value with the one a year earlier", () => {
  const tile = tileSummary(series, { value: (m) => m.lines, kind: "line" });
  assert.equal(tile.now, 140);
  assert.equal(tile.before, 20);
  assert.equal(tile.yearAgo.month, "2025-01");
  assert.deepEqual(tile.years.map((y) => y.label), ["2025", "2026"]);
  assert.equal(tile.years[1].percent, 100);
});

test("a tile's headline can differ from what it plots", () => {
  const tile = tileSummary(series, { value: (m) => m.pullRequests, headline: (s) => s.at(-1)?.pullRequestsTotal ?? 0, kind: "bars" });
  assert.equal(tile.values.at(-1), 14);
  assert.equal(tile.now, 105);
  assert.equal(tile.before, 3);
  assert.equal(tile.years[0].percent, (1.5 / 14) * 100);
});
