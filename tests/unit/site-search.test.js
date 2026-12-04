import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import {
  kinds, RESULT_LIMIT, words, clip, entry, readSearchParams, resultsUrl, todoTaskHref, pageEntries, leanEntries,
  apiMapEntries, todoEntries, referenceEntries, buildIndex, searchIndex, resultFilters,
} from "../../src/lib/site-search.js";
import { pages, pageAliases, pageHeadings } from "../../src/lib/site-search-pages.js";

const declarations = {
  repository: "leanprover-community/physlib",
  revision: "abc123",
  files: {
    "Physlib/QuantumMechanics/HarmonicOscillator/Basic.lean": [
      ["QuantumMechanics.HarmonicOscillator", "structure", 40],
      ["QuantumMechanics.HarmonicOscillator.energy_pos", "lemma", 72],
      ["QuantumMechanics.HarmonicOscillator.«anonymous instance at line 90»", "instance", 90],
    ],
    "Physlib/Optics/Ray.lean": [["Optics.Ray", "def", 12]],
  },
};
const apiMap = { nodes: [{
  path: "Physlib/Optics", title: "Geometric optics", abstract: "Rays and\nlenses.",
  content: [{ intro: "Paraxial rays.", subsections: [{ title: "Thin lens", body: "The lensmaker equation." }] }],
}] };
const todos = { TODOItem: [
  { file: "Physlib.Optics.Ray", name: "Physlib.Optics.Ray", content: "Prove Snell's law\nfor rays", category: "Other", tag: 7748747205569347000, githubLink: "https://github.com/x#L1" },
  { file: "Physlib.Optics.Lens", name: "Optics.thinLens", content: "A thin lens.", category: "Optics", tag: "OPT-1", isInformalDef: true, githubLink: "https://github.com/x#L2" },
  { file: "", name: "Improve docs", content: "Docs issue.", category: "Other", tag: "issue-9", isGitHubIssue: true, githubLink: "https://github.com/x/issues/9" },
] };
const todoTags = ["7748747205569346546", "OPT-1", "issue-9"];
const references = { references: [
  { key: "born_wolf_1999", title: "Principles of Optics", authors: ["Max Born", "Emil Wolf"], venue: "Cambridge University Press", year: "1999", citations: [{ file: "Physlib/Optics/Ray.lean" }] },
  { key: "untitled_key", title: null, authors: [], venue: "", year: null, citations: [] },
] };
const to = (href) => (href.startsWith("/docs/") || href.startsWith("/api-maps") ? "https://physlib.io" + href : href);
const build = (overrides = {}) => buildIndex({ pages, aliases: pageAliases, headings: pageHeadings, declarations, apiMap, todos, todoTags, references, to, ...overrides });
const titles = (index, query, scope) => searchIndex(index, query, scope).results.map((result) => result.title);

test("words splits Lean and camelCase names and drops punctuation", () => {
  assert.equal(words("QuantumMechanics.HarmonicOscillator.energy_pos"), "quantum mechanics harmonic oscillator energy pos");
  assert.equal(words("QFTBasics"), "qft basics");
  assert.equal(words("  Wick's theorem! "), "wick s theorem");
});

test("a long description is clipped with an ellipsis", () => {
  assert.equal(clip("abcdef", 6), "abcdef");
  assert.equal(clip("abc defgh", 5), "abc…");
  assert.equal(entry("page", "T", "/t", "x ".repeat(200)).result.description.length, 220);
});

test("the address keeps the query in q and a known kind in scope", () => {
  assert.deepEqual(readSearchParams("?q=%20Lorentz%20group%20&scope=module"), { query: "Lorentz group", scope: "module" });
  assert.deepEqual(readSearchParams("?q=x&scope=nonsense"), { query: "x", scope: "all" });
  assert.deepEqual(readSearchParams(""), { query: "", scope: "all" });
  assert.equal(readSearchParams("?q=" + "a".repeat(300)).query.length, 200);
  assert.equal(resultsUrl("Wick's theorem"), "/search?q=Wick%27s+theorem");
  assert.equal(resultsUrl("x", "api-map"), "/search?q=x&scope=api-map");
  assert.deepEqual(readSearchParams(resultsUrl("a&b=c", "todo").slice("/search".length)), { query: "a&b=c", scope: "todo" });
});

test("pages are found by title, description, navigation name, old name and heading", () => {
  const index = build();
  assert.equal(titles(index, "getting started")[0], "Getting Started");
  assert.equal(titles(index, "wiki", "page")[0], "API Maps");
  assert.equal(titles(index, "atlas", "page")[0], "The Physlib Globe");
  assert.ok(titles(index, "customizer", "page").includes("Dependency graphs"));
  assert.ok(titles(index, "PR Queue", "page").includes("Pull Request Queue"));
  const globe = searchIndex(index, "The Physlib Globe").results[0];
  assert.deepEqual(globe, { kind: "page", title: "The Physlib Globe", href: "/globe", description: pages["/globe"][1] });
});

test("page links go through the site's link function", () => {
  const maps = pageEntries({ pages, aliases: pageAliases, hasDocs: true, to }).find((row) => row.result.title === "API Maps");
  assert.equal(maps.result.href, "https://physlib.io/api-maps");
});

test("the Lean documentation page is listed only when there are Lean results", () => {
  assert.ok(titles(build(), "Lean documentation", "page").includes("Lean documentation"));
  assert.ok(!titles(build({ declarations: null }), "Lean documentation", "page").includes("Lean documentation"));
  assert.equal(pageEntries({ pages, aliases: pageAliases, hasDocs: true }).length, Object.keys(pages).length);
});

test("modules link to the documentation and declarations to their source line", () => {
  const rows = leanEntries(declarations).map((row) => row.result);
  assert.deepEqual(rows[0], {
    kind: "module", title: "Physlib.QuantumMechanics.HarmonicOscillator.Basic",
    href: "https://physlib.io/docs/Physlib/QuantumMechanics/HarmonicOscillator/Basic.html", description: "Lean module",
  });
  assert.deepEqual(rows[2], {
    kind: "declaration", title: "QuantumMechanics.HarmonicOscillator.energy_pos",
    href: "https://github.com/leanprover-community/physlib/blob/abc123/Physlib/QuantumMechanics/HarmonicOscillator/Basic.lean#L72",
    description: "lemma in Physlib.QuantumMechanics.HarmonicOscillator.Basic",
  });
  assert.equal(rows.length, 5);
  assert.ok(rows.every((row) => !row.title.includes("anonymous")));
  assert.deepEqual(leanEntries(null), []);
});

test("a Lean name is found exactly, by its last part and by its words", () => {
  const index = build();
  assert.equal(titles(index, "quantummechanics.harmonicoscillator.energy_pos")[0], "QuantumMechanics.HarmonicOscillator.energy_pos");
  assert.equal(titles(index, "energy_pos")[0], "QuantumMechanics.HarmonicOscillator.energy_pos");
  assert.deepEqual(titles(index, "harmonic oscillator", "declaration"), [
    "QuantumMechanics.HarmonicOscillator", "QuantumMechanics.HarmonicOscillator.energy_pos",
  ]);
  assert.deepEqual(titles(index, "lemma harmonic", "declaration"), ["QuantumMechanics.HarmonicOscillator.energy_pos"]);
});

test("API maps are found by their content and link to their folder", () => {
  const [row] = apiMapEntries(apiMap, to);
  assert.deepEqual(row.result, { kind: "api-map", title: "Geometric optics", href: "https://physlib.io/api-maps#Physlib/Optics", description: "Rays and lenses." });
  assert.deepEqual(titles(build(), "lensmaker"), ["Geometric optics"]);
});

test("TODO entries use their exact tags, name their kind, and issues link to GitHub", () => {
  const rows = todoEntries(todos, todoTags).map((row) => row.result);
  assert.deepEqual(rows[0], {
    kind: "todo", title: "Prove Snell's law for rays", href: "/tasks?type=todo&q=7748747205569346546#7748747205569346546",
    description: "TODO · Physlib.Optics.Ray — Prove Snell's law for rays",
  });
  assert.equal(rows[1].title, "Optics.thinLens");
  assert.equal(rows[1].description, "Informal definition · Physlib.Optics.Lens — A thin lens.");
  assert.equal(rows[2].href, "https://github.com/x/issues/9");
  assert.equal(todoTaskHref("LL31.3"), "/tasks?type=todo&q=LL31.3#LL31.3");
  // Without a matching list of exact tags, the tags of the data are used as they are.
  assert.equal(todoEntries(todos, ["only-one"])[1].result.href, "/tasks?type=todo&q=OPT-1#OPT-1");
  assert.deepEqual(titles(build(), "7748747205569346546"), ["Prove Snell's law for rays"]);
});

test("references are found by author, key and citing file", () => {
  const rows = referenceEntries(references).map((row) => row.result);
  assert.deepEqual(rows[0], { kind: "reference", title: "Principles of Optics", href: "/references#reference-born_wolf_1999", description: "Max Born, Emil Wolf · Cambridge University Press" });
  assert.deepEqual(rows[1], { kind: "reference", title: "untitled_key", href: "/references#reference-untitled_key", description: "untitled_key" });
  assert.deepEqual(titles(build(), "emil wolf"), ["Principles of Optics"]);
  assert.deepEqual(titles(build(), "born_wolf_1999"), ["Principles of Optics"]);
});

test("every word of a query must match, and counts cover every kind whatever the scope", () => {
  const index = build();
  assert.deepEqual(searchIndex(index, "optics zebra"), { results: [], total: 0, counts: { page: 0, module: 0, declaration: 0, "api-map": 0, todo: 0, reference: 0 } });
  const all = searchIndex(index, "optics");
  const scoped = searchIndex(index, "optics", "reference");
  assert.deepEqual(scoped.counts, all.counts);
  assert.equal(scoped.total, all.counts.reference);
  assert.equal(all.total, Object.values(all.counts).reduce((sum, count) => sum + count, 0));
  assert.ok(scoped.results.every((result) => result.kind === "reference"));
  assert.equal(searchIndex(index, "   ").total, 0);
});

test("at most forty results are shown, shorter titles first among equals", () => {
  const many = Array.from({ length: 60 }, (_, i) => entry("declaration", `Optics.ray${"x".repeat(60 - i)}`, `/d${i}`, "def"));
  const found = searchIndex(many, "optics");
  assert.equal(found.total, 60);
  assert.equal(found.results.length, RESULT_LIMIT);
  assert.equal(found.results[0].title, "Optics.rayx");
});

test("the filters list All, then the kinds with results or the chosen one", () => {
  const counts = { page: 2, module: 0, declaration: 5, "api-map": 0, todo: 0, reference: 1 };
  assert.deepEqual(resultFilters(counts, "all"), { allCount: 8, filters: [
    { scope: "all", label: "All", count: 8 }, { scope: "declaration", label: "Declarations", count: 5 },
    { scope: "page", label: "Pages", count: 2 }, { scope: "reference", label: "References", count: 1 },
  ] });
  assert.deepEqual(resultFilters(counts, "todo").filters.map((filter) => filter.scope), ["all", "declaration", "page", "todo", "reference"]);
  assert.deepEqual(Object.keys(kinds), ["declaration", "module", "page", "todo", "api-map", "reference"]);
});

test("the site's own data makes an index, and the example searches find something in it", () => {
  const read = (path) => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), "utf8"));
  const tagsPath = new URL("../../src/data/TODOTags.json", import.meta.url);
  const index = buildIndex({
    pages, aliases: pageAliases, headings: pageHeadings, declarations: read("public/data/declarations.json"),
    apiMap: read("src/data/APIMap.json"), todos: read("src/data/TODO.json"),
    todoTags: existsSync(tagsPath) ? read("src/data/TODOTags.json") : undefined, references: read("src/data/References.json"),
  });
  const count = (kind) => index.filter((row) => row.result.kind === kind).length;
  for (const kind of Object.keys(kinds)) assert.ok(count(kind) > 0, kind);
  for (const query of ["harmonic oscillator", "Wick's theorem", "Lorentz group", "getting started"]) {
    assert.ok(searchIndex(index, query).total > 0, query);
  }
  assert.equal(searchIndex(index, "getting started").results[0].title, "Getting Started");
});
