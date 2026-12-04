import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { moduleNames } from "../../src/lib/dependency-graph.mjs";
import {
  defaultSelection, spaceSelection, premadeViews, readDependenciesSearch, selectionHref, sameSelection,
  shortName, describeSelection, missingModules, initialFocus, subjectOfModule,
} from "../../src/lib/dependencies.js";

test("an address with no query shows everything", () => {
  assert.deepEqual(readDependenciesSearch(""), { selection: defaultSelection, subject: null, module: null });
});

test("an empty parameter means no restriction on that side, not the default", () => {
  assert.deepEqual(readDependenciesSearch("?sources=&targets=").selection, { sources: [], targets: [] });
});

test("a link restores its selection, subject and module", () => {
  const selection = { sources: ["Physlib.A.B", "Physlib.C"], targets: ["Physlib.D"] };
  const href = selectionHref(selection, "QFT", "Physlib.QFT.X");
  assert.equal(href, "/dependencies?sources=Physlib.A.B,Physlib.C&targets=Physlib.D&subject=QFT&module=Physlib.QFT.X");
  assert.deepEqual(readDependenciesSearch(href.slice(href.indexOf("?"))), { selection, subject: "QFT", module: "Physlib.QFT.X" });
  assert.equal(selectionHref(defaultSelection), "/dependencies?sources=&targets=Physlib");
});

test("names in a link are trimmed and empty ones dropped", () => {
  assert.deepEqual(readDependenciesSearch("?sources=%20Physlib.A%20,,Physlib.B").selection.sources, ["Physlib.A", "Physlib.B"]);
});

test("selections are compared without regard to order", () => {
  assert.ok(sameSelection({ sources: ["a", "b"], targets: ["c"] }, { sources: ["b", "a"], targets: ["c"] }));
  assert.ok(!sameSelection(defaultSelection, spaceSelection));
});

test("a selection is described in words", () => {
  assert.equal(shortName("Physlib"), "Physlib");
  assert.equal(shortName("Physlib.Optics.Ray"), "Optics.Ray");
  assert.equal(describeSelection(defaultSelection), "Every module in Physlib");
  assert.equal(describeSelection({ sources: [], targets: [] }), "Every module in Physlib");
  assert.equal(describeSelection({ sources: [], targets: ["Physlib.Optics.Ray"] }), "Everything needed by Optics.Ray");
  assert.equal(describeSelection(spaceSelection), "Everything built on SpaceAndTime.Space.Basic");
  assert.equal(
    describeSelection({ sources: ["Physlib.A", "Physlib.B", "Physlib.C"], targets: ["Physlib.D"] }),
    "Everything between A, B and 1 more and D",
  );
});

test("names a link asks for that are not in the graph are reported once each", () => {
  assert.deepEqual(missingModules(["Physlib", "Physlib.A"], { sources: ["Physlib.A", "Physlib.Gone"], targets: ["Physlib.Gone", "Physlib"] }), ["Physlib.Gone"]);
});

test("the first subject in focus follows the view", () => {
  assert.equal(initialFocus(defaultSelection), "QuantumMechanics");
  assert.equal(initialFocus(spaceSelection), "SpaceAndTime");
  assert.equal(initialFocus(premadeViews[2].selection), "QFT");
  assert.equal(subjectOfModule("Physlib.Optics.Ray"), "Optics");
  assert.equal(subjectOfModule("Physlib"), "Physlib");
});

test("every premade view names modules that are in public/my_graph.dot", () => {
  const known = moduleNames(readFileSync(new URL("../../public/my_graph.dot", import.meta.url), "utf8"));
  for (const { label, selection } of premadeViews) assert.deepEqual(missingModules(known, selection), [], label);
});
