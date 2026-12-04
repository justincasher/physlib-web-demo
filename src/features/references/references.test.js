import test from "node:test";
import assert from "node:assert/strict";
import {
  CITED_PAGE_SIZE, searchText, matchesSearch, filterReferences, scholarUrl, citedOrder, citedPage, groupBySubfolder, authorLetterOf, groupByAuthor,
  subfolderGroupKey, authorGroupKey, referenceAnchor, decodeReferencesHash, encodeReferencesHash, lastUpdated,
} from "./references.js";

const cite = (subfolder, name, line = 1) => ({ file: `${subfolder}/${name}.lean`, line, subfolder, url: `https://example.org/${name}#L${line}` });
const reference = (key, fields = {}) => {
  const citations = fields.citations ?? [];
  return { key, inBib: true, authors: [], authorSortKey: "", title: null, year: null, venue: "", url: null, ...fields, citations, count: citations.length };
};

const landau = reference("landau_1976", {
  authors: ["L. D. Landau", "E. M. Lifshitz"], authorSortKey: "landau", title: "Mechanics", year: "1976", venue: "Pergamon, (1976)",
  citations: [cite("Physlib/ClassicalMechanics", "HarmonicOscillator"), cite("Physlib/ClassicalMechanics", "Pendulum"), cite("Physlib/QuantumMechanics", "Basic")],
});
const tong = reference("tong_statphys", {
  authors: ["David Tong"], authorSortKey: "tong", title: "Statistical Physics", url: "https://example.org/tong",
  citations: [cite("Physlib/StatisticalMechanics", "Canonical")],
});
const uncited = reference("zee_qft", { authors: ["A. Zee"], authorSortKey: "zee", title: "Quantum Field Theory in a Nutshell" });
const anonymous = reference("mystery", { citations: [cite("Physlib/QuantumMechanics", "Basic", 9)] });
const all = [landau, tong, uncited, anonymous];
const keys = (list) => list.map((r) => r.key);

test("a search matches every word, in any order, against titles, authors, years and files", () => {
  assert.ok(matchesSearch(searchText(landau), "1976 LANDAU"));
  assert.ok(matchesSearch(searchText(landau), "harmonicoscillator"));
  assert.ok(matchesSearch(searchText(tong), "tong statistical"));
  assert.ok(!matchesSearch(searchText(tong), "tong 1976"));
  assert.ok(matchesSearch(searchText(tong), "   "));
});

test("without a search only cited references are listed, plus the linked one", () => {
  assert.deepEqual(keys(filterReferences(all, "", undefined)), ["landau_1976", "tong_statphys", "mystery"]);
  assert.deepEqual(keys(filterReferences(all, "  ", "zee_qft")), ["landau_1976", "tong_statphys", "zee_qft", "mystery"]);
  assert.deepEqual(keys(filterReferences(all, "nutshell", undefined)), ["zee_qft"]);
});

test("Google Scholar is offered only when a reference has no link of its own", () => {
  assert.equal(scholarUrl(landau), "https://scholar.google.com/scholar?q=Mechanics%20L.%20D.%20Landau");
  assert.equal(scholarUrl(tong), null);
  assert.equal(scholarUrl(anonymous), null);
});

test("Most Cited puts the most cited first, then orders by title or key", () => {
  assert.deepEqual(keys(citedOrder(all)), ["landau_1976", "mystery", "tong_statphys", "zee_qft"]);
  assert.deepEqual(keys(all), ["landau_1976", "tong_statphys", "zee_qft", "mystery"], "the list given is left as it was");
});

test("Most Cited is paged, opening on the page of a linked reference", () => {
  const many = Array.from({ length: CITED_PAGE_SIZE * 2 + 5 }, (_, i) => reference(`r${String(i).padStart(2, "0")}`));
  assert.deepEqual(keys(citedPage(many, {}).items), keys(many.slice(0, CITED_PAGE_SIZE)));
  assert.equal(citedPage(many, {}).pageCount, 3);
  const linked = citedPage(many, { linkedKey: "r41" });
  assert.equal(linked.page, 3);
  assert.equal(linked.items.length, 5);
  assert.equal(citedPage(many, { linkedKey: "r41", chosen: 2 }).page, 2, "a page the visitor chose wins");
  assert.equal(citedPage(many, { chosen: 9 }).page, 3, "a page past the end falls back to the last");
  assert.equal(citedPage(many, { linkedKey: "nowhere" }).page, 1);
  assert.deepEqual(citedPage([], {}), { page: 1, pageCount: 1, items: [] });
});

test("By Subfolder lists a reference under each subfolder that cites it", () => {
  const groups = groupBySubfolder(all);
  assert.deepEqual(groups.map((g) => g.subfolder), ["No citing subfolder", "Physlib/ClassicalMechanics", "Physlib/QuantumMechanics", "Physlib/StatisticalMechanics"]);
  const classical = groups[1].entries;
  assert.deepEqual(classical.map((e) => [e.reference.key, e.citations.length]), [["landau_1976", 2]]);
  assert.deepEqual(groups[2].entries.map((e) => [e.reference.key, e.citations.length]), [["landau_1976", 1], ["mystery", 1]]);
  assert.deepEqual(groups[0].entries.map((e) => [e.reference.key, e.citations.length]), [["zee_qft", 0]]);
});

test("Alphabetical by Author files references by letter, with the nameless last", () => {
  assert.equal(authorLetterOf(landau), "L");
  assert.equal(authorLetterOf(anonymous), "#");
  assert.equal(authorLetterOf(reference("x", { authors: ["'t Hooft"], authorSortKey: "'t hooft" })), "#");
  const second = reference("tong_qft", { authors: ["David Tong"], authorSortKey: "tong" });
  const groups = groupByAuthor([anonymous, tong, second, landau]);
  assert.deepEqual(groups.map((g) => [g.letter, keys(g.refs)]), [["L", ["landau_1976"]], ["T", ["tong_qft", "tong_statphys"]], ["#", ["mystery"]]]);
});

test("the address after # is read into a view and what is selected in it", () => {
  assert.deepEqual(decodeReferencesHash(""), { view: "cited" });
  assert.deepEqual(decodeReferencesHash("#cited"), { view: "cited" });
  assert.deepEqual(decodeReferencesHash("#something-else"), { view: "cited" });
  assert.deepEqual(decodeReferencesHash("#reference-landau_1976"), { view: "cited", reference: "landau_1976" });
  assert.deepEqual(decodeReferencesHash("#reference-a%20b"), { view: "cited", reference: "a b" });
  assert.deepEqual(decodeReferencesHash("#reference-%E0%A4%A"), { view: "cited" });
  assert.deepEqual(decodeReferencesHash("#subfolder"), { view: "subfolder" });
  assert.deepEqual(decodeReferencesHash("#subfolder:Physlib%2FClassicalMechanics"), { view: "subfolder", subfolder: "Physlib/ClassicalMechanics" });
  assert.deepEqual(decodeReferencesHash("#subfolder:Physlib/ClassicalMechanics"), { view: "subfolder", subfolder: "Physlib/ClassicalMechanics" });
  assert.deepEqual(decodeReferencesHash("#author"), { view: "author" });
  assert.deepEqual(decodeReferencesHash("#author:L"), { view: "author", letter: "L" });
  assert.deepEqual(decodeReferencesHash("#author:%23"), { view: "author", letter: "#" });
});

test("a selection written to the address reads back the same", () => {
  assert.equal(encodeReferencesHash({ view: "cited", reference: "landau_1976" }), "#cited");
  assert.equal(encodeReferencesHash({ view: "subfolder", subfolder: "Physlib/ClassicalMechanics" }), "#subfolder:Physlib%2FClassicalMechanics");
  for (const selection of [{ view: "cited" }, { view: "subfolder" }, { view: "subfolder", subfolder: "No citing subfolder" }, { view: "author" }, { view: "author", letter: "#" }]) {
    assert.deepEqual(decodeReferencesHash(encodeReferencesHash(selection)), selection);
  }
});

test("the ids links point at", () => {
  assert.equal(referenceAnchor("landau_1976"), "reference-landau_1976");
  assert.equal(subfolderGroupKey("Physlib/Units"), "subfolder:Physlib/Units");
  assert.equal(authorGroupKey("L"), "author:L");
});

test("the date the data was generated is shown in UTC", () => {
  assert.match(lastUpdated("2026-11-21T21:03:28Z"), /^Nov 21, 2026, 9:03\sPM$/);
  assert.equal(lastUpdated(undefined), null);
});
