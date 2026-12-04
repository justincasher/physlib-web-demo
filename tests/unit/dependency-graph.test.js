import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { filterDot, moduleNames, ROOT_MODULE, SPACE_MODULE, subjectSummary } from "../../src/lib/dependency-graph.mjs";
import { overviewFilename } from "../../src/lib/dependency-overview.mjs";

const matrices = "Physlib.Mathematics.Matrices";
const lens = "Physlib.Optics.Lens";
const ray = "Physlib.Optics.Ray";
const dot = `digraph {
  "${ROOT_MODULE}" [shape=ellipse];
  "${matrices}" [shape=ellipse];
  "${lens}" [shape=ellipse];
  "${ray}" [shape=ellipse];
  "${matrices}" -> "${lens}";
  "${matrices}" -> "${ray}";
  "${matrices}" -> "${ROOT_MODULE}";
  "${lens}" -> "${ROOT_MODULE}";
  "${ray}" -> "${ROOT_MODULE}";
}`;

test("the full graph retains every module, import direction, and canonical source link", () => {
  const all = filterDot(dot, [], [ROOT_MODULE]);
  assert.deepEqual(moduleNames(all).sort(), [ROOT_MODULE, matrices, lens, ray].sort());
  assert.equal((all.match(/class="umbrella-import"/g) ?? []).length, 3);
  assert.ok(all.includes(`"${matrices}" -> "${lens}"`));
  assert.ok(all.includes('URL="https://github.com/leanprover-community/physlib/blob/master/Physlib/Optics/Lens.lean"'));
  assert.ok(all.includes('URL="https://github.com/leanprover-community/physlib/blob/master/Physlib.lean"'));
});

test("a target includes its dependencies and a source includes its dependents", () => {
  assert.deepEqual(moduleNames(filterDot(dot, [], [lens])).sort(), [matrices, lens].sort());
  assert.deepEqual(moduleNames(filterDot(dot, [lens], [])).sort(), [ROOT_MODULE, lens].sort());
});

test("subject counts group the importers and exclude the umbrella module", () => {
  const summary = subjectSummary(dot, moduleNames(dot)).map(({ name, count, imports }) => ({ name, count, imports }));
  assert.deepEqual(summary, [
    { name: "Mathematics", count: 1, imports: [] },
    { name: "Optics", count: 2, imports: [{ name: "Mathematics", count: 2 }] },
  ]);
});

test("a subject detail keeps its modules even when they have no internal imports", () => {
  const optics = filterDot(dot, [], [], "Optics");
  assert.deepEqual(moduleNames(optics).sort(), [lens, ray].sort());
  assert.doesNotMatch(optics, /->/);
});

// The two overview drawings are found by a hash of the exact DOT the page draws, so the
// copies under public/ only work while my_graph.dot and filterDot still produce that DOT.
test("the precomputed overviews in public/graph-assets match the graph in public/my_graph.dot", () => {
  const graph = readFileSync(new URL("../../public/my_graph.dot", import.meta.url), "utf8");
  for (const sources of [[], [SPACE_MODULE]]) {
    const name = overviewFilename(filterDot(graph, sources, [ROOT_MODULE]));
    assert.ok(existsSync(new URL(`../../public/graph-assets/${name}`, import.meta.url)), name);
  }
});
