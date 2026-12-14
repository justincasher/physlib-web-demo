// Lays out the two library overviews on the Dependency Graphs page (everything, and
// everything built on Space) from public/my_graph.dot, and writes them to
// public/graph-assets under the names the page looks for (dependencyOverview.js). Older
// overview drawings are removed. Run after my_graph.dot changes; refresh-data.sh does.
//   node scripts/build-overviews.mjs
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { filterDot, ROOT_MODULE, SPACE_MODULE } from "../src/features/dependencies/dependencyGraph.js";
import { layoutOverview } from "../src/features/dependencies/dependencyLayout.js";
import { overviewFilename } from "../src/features/dependencies/dependencyOverview.js";

const assets = new URL("../public/graph-assets/", import.meta.url);
const graph = readFileSync(new URL("../public/my_graph.dot", import.meta.url), "utf8");

// The same pinned Graphviz build the page loads, run the way a CommonJS loader would.
const umd = readFileSync(new URL("@hpcc-js/wasm-graphviz.umd.js", assets), "utf8");
const loaded = { exports: {} };
new Function("module", "exports", umd)(loaded, loaded.exports);
const engine = await loaded.exports.Graphviz.load();

const written = new Set();
for (const sources of [[], [SPACE_MODULE]]) {
  const dot = filterDot(graph, sources, [ROOT_MODULE]);
  const name = overviewFilename(dot);
  writeFileSync(new URL(name, assets), layoutOverview(engine, dot));
  written.add(name);
  console.log(`wrote public/graph-assets/${name}`);
}
for (const name of readdirSync(assets)) {
  if (/^overview-dag-.*\.svg$/.test(name) && !written.has(name)) {
    rmSync(new URL(name, assets));
    console.log(`removed public/graph-assets/${name}`);
  }
}
