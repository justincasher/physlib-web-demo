import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  API_STATUS_LABEL, apiStatusKind, apiStatusText, buildFolderTree, flattenFolderTree, resolveApiMap, dependentsByPath, buildApiMapForest,
  flattenApiMapForest, citationNeighbours, makeSidebarManifest, displayedFolder, buildSidebarTree, folderNameParts, searchWords, searchArticles,
  apiMapHash, apiMapAddress, articleAddress, newApiMapAddress, readNewApiMapQuery, readFragment, parseWikiFile, docsFileFragment, isGlobeFragment,
  apiTrackerDestination, moduleReferences, wikiFileDestination, startingPoints,
} from "../../src/lib/apiMaps.js";

const claims = (done, todo) => [...Array(done).fill({ done: true }), ...Array(todo).fill({ done: false })];
const map = (path, fields = {}) => ({ path, file: `${path}/API-map.md`, title: path.split("/").pop(), requirements: [], parents: [], ...fields });
const parent = (path, name = path.split("/").pop()) => ({ path, name });

const time = map("Physlib/SpaceAndTime/Time", { requirements: claims(2, 1) });
const space = map("Physlib/SpaceAndTime/Space", { requirements: claims(3, 0), parents: [parent("Physlib/SpaceAndTime/Time")] });
const oscillator = map("Physlib/ClassicalMechanics/HarmonicOscillator", {
  title: "Harmonic oscillator", requirements: claims(0, 2), parents: [parent("Physlib/SpaceAndTime/Time"), parent("Physlib/Mathematics/Calculus", "Calculus")],
});
const higgs = map("Physlib/Particles/BeyondTheStandardModel/TwoHDM/Potential", { title: "Two Higgs doublet potential" });
const entropy = map("QuantumInfo/Entropy", { parents: [parent("Physlib/SpaceAndTime/Space")] });
const nodes = [time, space, oscillator, higgs, entropy];
const paths = (list) => list.map((entry) => entry.path);

test("a map's status comes from how many of its claims are formalized", () => {
  assert.equal(apiStatusKind(higgs), "none");
  assert.equal(apiStatusKind(oscillator), "unstarted");
  assert.equal(apiStatusKind(time), "partial");
  assert.equal(apiStatusKind(space), "complete");
  assert.deepEqual(Object.keys(API_STATUS_LABEL), ["none", "unstarted", "partial", "complete"]);
  assert.equal(apiStatusText(higgs), "No claims yet");
  assert.equal(apiStatusText(oscillator), "0/2 claims formalized");
  assert.equal(apiStatusText(time), "2/3 claims formalized");
  assert.equal(apiStatusText(space), "Complete");
});

test("the folder tree lists library roots in order and collapses folders that hold nothing but one folder", () => {
  const tree = buildFolderTree(nodes);
  assert.deepEqual(tree.map((root) => root.label), ["Physlib", "QuantumInfo"]);
  const particles = tree[0].children.find((entry) => entry.path.includes("Particles"));
  assert.equal(particles.label, "Particles/BeyondTheStandardModel/TwoHDM");
  assert.equal(particles.children[0].label, "Two Higgs doublet potential");
  assert.equal(particles.children[0].node, higgs);
  // A folder that holds two maps keeps its own level.
  const spaceAndTime = tree[0].children.find((entry) => entry.path === "Physlib/SpaceAndTime");
  assert.deepEqual(paths(spaceAndTime.children), ["Physlib/SpaceAndTime/Space", "Physlib/SpaceAndTime/Time"]);
});

test("previous and next step through the maps in folder order", () => {
  assert.deepEqual(paths(flattenFolderTree(buildFolderTree(nodes))), [
    "Physlib/ClassicalMechanics/HarmonicOscillator",
    "Physlib/Particles/BeyondTheStandardModel/TwoHDM/Potential",
    "Physlib/SpaceAndTime/Space",
    "Physlib/SpaceAndTime/Time",
    "QuantumInfo/Entropy",
  ]);
});

test("an address resolves to its map, to a cited but unwritten map, or to the first map", () => {
  const found = resolveApiMap(nodes, "Physlib/SpaceAndTime/Time");
  assert.equal(found.index, 3);
  assert.equal(found.missing, false);
  assert.equal(found.current.node, time);
  assert.equal(found.entries.length, 5);

  const unwritten = resolveApiMap(nodes, "Physlib/Mathematics/Calculus");
  assert.equal(unwritten.missing, true);
  assert.deepEqual(unwritten.current, { path: "Physlib/Mathematics/Calculus", title: "Calculus", node: null });

  const unknown = resolveApiMap(nodes, "dependency-map");
  assert.equal(unknown.missing, false);
  assert.equal(unknown.index, 0);
  assert.equal(unknown.current.node, oscillator);

  assert.equal(resolveApiMap([], "anything").current, undefined);
});

test("dependents are the maps that cite a map", () => {
  const dependents = dependentsByPath(nodes);
  assert.deepEqual(paths(dependents.get("Physlib/SpaceAndTime/Time")), ["Physlib/SpaceAndTime/Space", "Physlib/ClassicalMechanics/HarmonicOscillator"]);
  assert.deepEqual(paths(dependents.get("Physlib/Mathematics/Calculus")), ["Physlib/ClassicalMechanics/HarmonicOscillator"]);
  assert.equal(dependents.get("QuantumInfo/Entropy"), undefined);
});

test("the citation forest nests each map under its first written parent", () => {
  const forest = buildApiMapForest(nodes);
  assert.deepEqual(forest.map((entry) => entry.title), ["Time", "Two Higgs doublet potential"]);
  const timeEntry = forest[0];
  assert.equal(timeEntry.primaryParentPath, null);
  assert.deepEqual(timeEntry.children.map((entry) => entry.title), ["Harmonic oscillator", "Space"]);
  assert.equal(timeEntry.children[1].children[0].node, entropy);
  assert.equal(timeEntry.children[1].children[0].primaryParentPath, "Physlib/SpaceAndTime/Space");
  assert.equal(flattenApiMapForest(forest).length, nodes.length);
});

test("a map whose only parent is unwritten hangs under a dashed entry for that parent", () => {
  const orphan = map("Physlib/Optics/Lens", { parents: [parent("Physlib/Optics/Rays", "Rays")] });
  const forest = buildApiMapForest([orphan]);
  assert.equal(forest.length, 1);
  assert.equal(forest[0].node, null);
  assert.equal(forest[0].title, "Rays");
  assert.deepEqual(paths(forest[0].children), ["Physlib/Optics/Lens"]);
});

test("two maps that cite each other both stay in the forest", () => {
  const a = map("Physlib/A", { title: "A", parents: [parent("Physlib/B")] });
  const b = map("Physlib/B", { title: "B", parents: [parent("Physlib/A")] });
  const c = map("Physlib/C", { title: "C", parents: [parent("Physlib/A")] });
  const forest = buildApiMapForest([a, b, c]);
  assert.deepEqual(paths(flattenApiMapForest(forest)).sort(), ["Physlib/A", "Physlib/B", "Physlib/C"]);
  // Nothing is drawn twice.
  assert.equal(flattenApiMapForest(forest).length, 3);
});

test("the list view names what a map cites and what cites it", () => {
  const selected = citationNeighbours(nodes, "Physlib/ClassicalMechanics/HarmonicOscillator");
  assert.equal(selected.title, "Harmonic oscillator");
  assert.deepEqual(selected.cites, [
    { path: "Physlib/SpaceAndTime/Time", title: "Time", node: time },
    { path: "Physlib/Mathematics/Calculus", title: "Calculus", node: undefined },
  ]);
  assert.deepEqual(selected.citedBy, []);

  const unwritten = citationNeighbours(nodes, "Physlib/Mathematics/Calculus");
  assert.equal(unwritten.title, "Calculus");
  assert.deepEqual(unwritten.cites, []);
  assert.deepEqual(paths(unwritten.citedBy), ["Physlib/ClassicalMechanics/HarmonicOscillator"]);

  // Anything else falls back to the first map; with no maps there is nothing to show.
  assert.equal(citationNeighbours(nodes, "").title, "Harmonic oscillator");
  assert.equal(citationNeighbours([], ""), null);
});

const native = {
  folders: [
    { path: "SpaceAndTime.Time", libraries: ["Physlib"], apiMaps: [] },
    { path: "SpaceAndTime.Space", libraries: ["Physlib", "PhyslibAlpha"], apiMaps: [] },
    { path: "ClassicalMechanics.HarmonicOscillator", libraries: [], apiMaps: ["Physlib"] },
    { path: "Particles.BeyondTheStandardModel.TwoHDM.Potential", libraries: ["Physlib"], apiMaps: [] },
  ],
  quantumInfoFolders: ["QuantumInfo", "QuantumInfo/Entropy"],
  formerFiles: { "Physlib/Old/Time.lean": "Physlib/SpaceAndTime/Time/Basic.lean" },
};

test("the side list has one article per map, and refuses a map in an unknown folder", () => {
  const { articles } = makeSidebarManifest(native, nodes);
  assert.equal(articles.length, nodes.length);
  assert.deepEqual(articles[0], { kind: "map", target: "Physlib/SpaceAndTime/Time", title: "Time", folder: "Physlib/SpaceAndTime/Time", status: "partial" });
  assert.throws(() => makeSidebarManifest(native, [map("Physlib/Nowhere")]), /Physlib\/Nowhere/);
});

test("the side list drops the library from Physlib's folders but keeps QuantumInfo", () => {
  const { articles } = makeSidebarManifest(native, nodes);
  assert.deepEqual(displayedFolder(articles[0]), ["SpaceAndTime", "Time"]);
  assert.deepEqual(displayedFolder(articles[4]), ["QuantumInfo", "Entropy"]);

  const tree = buildSidebarTree(articles);
  assert.deepEqual(tree.folders.map((folder) => folder.name), ["ClassicalMechanics", "Particles", "QuantumInfo", "SpaceAndTime"]);
  const spaceAndTime = tree.folders[3];
  assert.deepEqual(spaceAndTime.articles, []);
  assert.deepEqual([...spaceAndTime.sourceFolders], ["Physlib/SpaceAndTime"]);
  assert.deepEqual(spaceAndTime.folders.map((folder) => folder.path), ["SpaceAndTime/Space", "SpaceAndTime/Time"]);
  assert.equal(spaceAndTime.folders[1].articles[0].target, "Physlib/SpaceAndTime/Time");
  assert.deepEqual([...tree.folders[2].sourceFolders], ["QuantumInfo"]);
});

test("the same folder in two libraries lists both maps side by side", () => {
  const tree = buildSidebarTree([
    { kind: "map", target: "Physlib/Optics", title: "Optics", folder: "Physlib/Optics", status: "none" },
    { kind: "map", target: "PhyslibAlpha/Optics", title: "Optics (Alpha)", folder: "PhyslibAlpha/Optics", status: "none" },
  ]);
  assert.equal(tree.folders.length, 1);
  assert.deepEqual(tree.folders[0].articles.map((article) => article.target), ["Physlib/Optics", "PhyslibAlpha/Optics"]);
  assert.deepEqual([...tree.folders[0].sourceFolders], ["Physlib/Optics", "PhyslibAlpha/Optics"]);
});

test("a folder name may wrap before a capital, a dot or a slash", () => {
  assert.deepEqual(folderNameParts("BeyondTheStandardModel"), ["Beyond", "The", "Standard", "Model"]);
  assert.deepEqual(folderNameParts("QuantumInfo/Entropy"), ["Quantum", "Info", "/Entropy"]);
  assert.deepEqual(folderNameParts("FLRW"), ["FLRW"]);
});

test("search splits joined words and matches every word in any order", () => {
  assert.equal(searchWords("DampedHarmonicOscillator"), "damped harmonic oscillator");
  assert.equal(searchWords("  Space-and_Time!  "), "space and time");
  const { articles } = makeSidebarManifest(native, nodes);
  assert.deepEqual(searchArticles(articles, "oscillator harmonic").map((a) => a.target), ["Physlib/ClassicalMechanics/HarmonicOscillator"]);
  assert.deepEqual(searchArticles(articles, "space time").map((a) => a.target), ["Physlib/SpaceAndTime/Time", "Physlib/SpaceAndTime/Space"]);
  assert.deepEqual(searchArticles(articles, "higgs"), [articles[3]]);
  assert.deepEqual(searchArticles(articles, "   "), []);
  assert.deepEqual(searchArticles(articles, "nothing matches"), []);
});

test("links to a map keep physlib.io's #hash format", () => {
  assert.equal(apiMapAddress("Physlib/SpaceAndTime/Time"), "/api-maps#Physlib/SpaceAndTime/Time");
  assert.equal(articleAddress({ target: "Physlib/Space And Time/Time" }), "/api-maps#Physlib/Space%20And%20Time/Time");
  assert.equal(apiMapHash("Physlib/A&B"), "Physlib/A%26B");
  assert.equal(readFragment("#Physlib/Space%20And%20Time/Time"), "Physlib/Space And Time/Time");
  assert.equal(readFragment(""), "");
  assert.equal(readFragment("#%E0%A4%A"), "");
});

test("the create view is chosen by ?new=1, with the folder and title to start from", () => {
  assert.equal(newApiMapAddress(), "/api-maps?new=1");
  assert.equal(newApiMapAddress({ path: "Physlib/Optics" }), "/api-maps?new=1&path=Physlib%2FOptics");
  assert.equal(newApiMapAddress({ path: "Physlib/Optics", title: "Geometric optics" }), "/api-maps?new=1&path=Physlib%2FOptics&title=Geometric%20optics");
  assert.deepEqual(readNewApiMapQuery("?new=1&path=%2FPhyslib%2FOptics%2F&title=Geometric%20optics"), { isNew: true, path: "Physlib/Optics", title: "Geometric optics" });
  assert.deepEqual(readNewApiMapQuery(""), { isNew: false, path: "", title: "" });
  assert.deepEqual(readNewApiMapQuery(newApiMapAddress({ path: "Physlib/A&B", title: "A & B" }).split("?")[1]), { isNew: true, path: "Physlib/A&B", title: "A & B" });
});

test("old bookmarks of Lean files and of the Globe are recognised", () => {
  assert.deepEqual(parseWikiFile("file=Physlib/SpaceAndTime/Time/Basic"), { kind: "file", path: "Physlib/SpaceAndTime/Time/Basic", anchor: "" });
  assert.deepEqual(parseWikiFile("verso=Physlib/Foo&view=docs&anchor=Time___val"), { kind: "verso", path: "Physlib/Foo", anchor: "Time___val" });
  assert.equal(parseWikiFile("Physlib/SpaceAndTime/Time"), undefined);
  assert.equal(docsFileFragment("/docs/Physlib/SpaceAndTime/Time/Basic.html", "#Time.val"), "file=Physlib/SpaceAndTime/Time/Basic&anchor=Time.val");
  assert.equal(docsFileFragment("/docs/Mathlib/Data.html"), undefined);
  for (const fragment of ["d=Physlib.Space", "f=x", "dir=Physlib", "project=physlib"]) assert.ok(isGlobeFragment(fragment));
  assert.ok(!isGlobeFragment("Physlib/SpaceAndTime/Time"));
  assert.ok(!isGlobeFragment("file=Physlib/Foo"));
});

test("/api-tracker sends maps to /api-maps and everything else to the Globe", () => {
  assert.equal(apiTrackerDestination("", ""), "/globe");
  assert.equal(apiTrackerDestination("?x=1", "#d=Physlib.Space"), "/globe?x=1#d=Physlib.Space");
  assert.equal(apiTrackerDestination("", "#Physlib/SpaceAndTime/Time"), "/api-maps#Physlib/SpaceAndTime/Time");
  assert.equal(apiTrackerDestination("?x=1", "#dependency-map"), "/api-maps?x=1#dependency-map");
  assert.equal(apiTrackerDestination("", "#file=Physlib/Foo"), "/api-maps#file=Physlib/Foo");
  assert.equal(apiTrackerDestination("?new=1&path=Physlib%2FOptics", ""), "/api-maps?new=1&path=Physlib%2FOptics");
});

test("documentation pages are found for modules, and for files that have moved", () => {
  const rows = [
    { kind: "module", href: "/docs/Physlib/SpaceAndTime/Time/Basic.html" },
    { kind: "declaration", href: "/docs/Physlib/SpaceAndTime/Time/Basic.html#Time" },
    { kind: "module", href: "/docs/Mathlib/Data/Real.html" },
  ];
  const references = moduleReferences(rows, native);
  assert.deepEqual(references, {
    "Physlib/SpaceAndTime/Time/Basic": "/docs/Physlib/SpaceAndTime/Time/Basic.html",
    "Physlib/Old/Time": "/docs/Physlib/SpaceAndTime/Time/Basic.html",
  });
  assert.deepEqual(moduleReferences([], native), {});
  assert.deepEqual(moduleReferences([], undefined), {});

  assert.equal(wikiFileDestination({ path: "Physlib/Old/Time", anchor: "Time___val" }, references), "/docs/Physlib/SpaceAndTime/Time/Basic.html#Time.val");
  assert.equal(wikiFileDestination({ path: "Physlib/Old/Time", anchor: "" }, references), "/docs/Physlib/SpaceAndTime/Time/Basic.html");
  assert.equal(wikiFileDestination({ path: "Physlib/Unknown", anchor: "" }, references), undefined);
  assert.equal(wikiFileDestination({ path: "constructor", anchor: "" }, references), undefined);
});

test("the opening view suggests its starting points only when they exist", () => {
  const flrw = map("Physlib/Cosmology/FLRW");
  const temperature = map("Physlib/Thermodynamics/Temperature");
  assert.deepEqual(startingPoints([temperature, time, flrw]), [flrw, temperature]);
  assert.deepEqual(startingPoints(nodes), []);
});

// The data the page ships with.
const read = (name) => JSON.parse(readFileSync(new URL(`../../src/data/${name}`, import.meta.url), "utf8"));
const apiMap = read("APIMap.json");
const nativeFolders = read("RoadmapNativeFolders.json");

test("every map in APIMap.json is in the side list, the menu order and the dependency graph", () => {
  const { articles } = makeSidebarManifest(nativeFolders, apiMap.nodes);
  assert.equal(articles.length, apiMap.nodes.length);

  const listed = [];
  const walk = (folder) => { listed.push(...folder.articles); folder.folders.forEach(walk); };
  walk(buildSidebarTree(articles));
  assert.equal(listed.length, apiMap.nodes.length);

  assert.equal(flattenFolderTree(buildFolderTree(apiMap.nodes)).length, apiMap.nodes.length);

  const drawn = flattenApiMapForest(buildApiMapForest(apiMap.nodes)).filter((entry) => entry.node).map((entry) => entry.path);
  assert.equal(new Set(drawn).size, drawn.length);
  assert.deepEqual([...drawn].sort(), paths(apiMap.nodes).sort());

  for (const node of apiMap.nodes) assert.equal(resolveApiMap(apiMap.nodes, node.path).current.node, node);
  assert.equal(startingPoints(apiMap.nodes).length, 3);
});
