import test from "node:test";
import assert from "node:assert/strict";
import { readTodo, todoSubfield, groupBySubfield, filterGroups, searchWords, githubLabel, copyTagText, lastUpdated } from "../../src/lib/todo.js";
import { itemTypes, getItemType } from "../../src/lib/task-search.js";
import todoData from "../../src/data/TODO.json" with { type: "json" };
import todoTags from "../../src/data/TODOTags.json" with { type: "json" };

const entry = (fields = {}) => ({
  file: "Physlib.Relativity.Tensors.Basic", githubLink: "https://github.com/leanprover-community/physlib/blob/master/Physlib/Relativity/Tensors/Basic.lean#L10",
  line: 10, isInformalDef: false, isInformalLemma: false, isSemiFormalResult: false, category: "Relativity",
  name: "Physlib.Relativity.Tensors.Basic", tag: "T1", content: "Prove the thing.\n", ...fields,
});

test("the kind of an entry: an issue first, then the informal kinds, otherwise a TODO", () => {
  assert.equal(getItemType(entry()), "todo");
  assert.equal(getItemType(entry({ isInformalLemma: true })), "informalLemma");
  assert.equal(getItemType(entry({ isInformalDef: true, isInformalLemma: true })), "informalDef");
  assert.equal(getItemType(entry({ isSemiFormalResult: true })), "semiformal");
  assert.equal(getItemType(entry({ isSorryfulResult: true })), "sorryful");
  assert.equal(getItemType(entry({ isGitHubIssue: true, isInformalDef: true })), "githubIssue");
  assert.deepEqual(Object.keys(itemTypes), ["informalDef", "informalLemma", "semiformal", "sorryful", "todo", "githubIssue"]);
});

test("exact tags replace rounded ones, and a rounded tag stays as an alias when it names one entry", () => {
  const data = { generatedAt: "now", TODOItem: [
    entry({ tag: 7748747205569347000 }), entry({ tag: "LL31.3" }), entry({ tag: 42 }),
    entry({ tag: 1111111111111111200 }), entry({ tag: 1111111111111111200 }),
  ] };
  const tags = ["7748747205569346546", "LL31.3", "42", "1111111111111111111", "1111111111111111222"];
  const todo = readTodo(data, tags);
  assert.deepEqual(todo.TODOItem.map((item) => item.tag), tags);
  assert.equal(todo.TODOItem[0].legacyTag, "7748747205569347000");
  // An exact tag needs no alias, and a rounded tag shared by two entries cannot be one.
  assert.deepEqual(todo.TODOItem.slice(1).map((item) => item.legacyTag), [undefined, undefined, undefined, undefined]);
  assert.equal(todo.generatedAt, "now");
  assert.equal(typeof data.TODOItem[0].tag, "number", "the data passed in is left alone");
});

test("tags that do not belong to the data are not used", () => {
  const data = { TODOItem: [entry({ tag: 7748747205569347000 }), entry({ tag: "A" })] };
  for (const tags of [undefined, ["7748747205569346546"], ["123", "A"], ["7748747205569346546", "B"]]) {
    assert.deepEqual(readTodo(data, tags).TODOItem.map((item) => [item.tag, item.legacyTag]), [["7748747205569347000", undefined], ["A", undefined]]);
  }
});

test("the imported tags belong to the imported TODO data", () => {
  const todo = readTodo(todoData, todoTags);
  assert.deepEqual(todo.TODOItem.map((item) => item.tag), todoTags);
  assert.equal(new Set(todoTags).size, todoTags.length);
});

test("a catch-all category gives way to the subject of the Lean module", () => {
  assert.equal(todoSubfield(entry()), "Relativity");
  assert.equal(todoSubfield(entry({ category: "Other", file: "Physlib.ClassicalFieldTheory.GaugeTheory.Basic" })), "Classical Field Theory");
  assert.equal(todoSubfield(entry({ category: "Physlib Alpha", file: "PhyslibAlpha.SpaceAndTime.Basic" })), "Space and Time");
  assert.equal(todoSubfield(entry({ category: "Other", file: "QuantumInfo.Finite.Entropy" })), "Quantum Information");
  assert.equal(todoSubfield(entry({ category: "Other", file: "Physlib.Meta.Linters" })), "Other");
  assert.equal(todoSubfield(entry({ category: "Physlib Alpha", file: "Elsewhere.Units" })), "Physlib Alpha");
});

const items = [
  entry({ tag: "a", category: "Relativity", name: "Lorentz.boost", isInformalLemma: true }),
  entry({ tag: "b", category: "Cosmology", file: "Physlib.Cosmology.FLRW", name: "FLRW metric", content: "Define the metric." }),
  entry({ tag: "c", category: "Relativity", content: "Tidy up the boost API." }),
  entry({ tag: "d", category: "Other", file: "Physlib.Units.Basic" }),
];
const shape = (groups) => groups.map(({ name, items: list }) => [name, list.map((item) => item.tag)]);

test("entries are grouped by subfield, alphabetically, keeping their order", () => {
  assert.deepEqual(shape(groupBySubfield(items)), [["Cosmology", ["b"]], ["Relativity", ["a", "c"]], ["Units", ["d"]]]);
});

test("the subfield, kind and search each narrow the groups, and empty groups go", () => {
  const groups = groupBySubfield(items);
  assert.deepEqual(shape(filterGroups(groups)), shape(groups));
  assert.deepEqual(shape(filterGroups(groups, { subfield: "Relativity" })), [["Relativity", ["a", "c"]]]);
  assert.deepEqual(shape(filterGroups(groups, { type: "informalLemma" })), [["Relativity", ["a"]]]);
  assert.deepEqual(shape(filterGroups(groups, { query: "  BOOST " })), [["Relativity", ["a", "c"]]]);
  assert.deepEqual(shape(filterGroups(groups, { query: "boost api" })), [["Relativity", ["c"]]]);
  // A search also matches the file, the tag and the name of the subfield.
  assert.deepEqual(shape(filterGroups(groups, { query: "flrw" })), [["Cosmology", ["b"]]]);
  assert.deepEqual(shape(filterGroups(groups, { query: "units" })), [["Units", ["d"]]]);
  assert.deepEqual(shape(filterGroups(groups, { query: "boost", subfield: "Cosmology" })), []);
  assert.deepEqual(searchWords("  Two   Words "), ["two", "words"]);
  assert.deepEqual(searchWords("   "), []);
});

test("the GitHub link says which lines it goes to", () => {
  assert.equal(githubLabel(entry({ line: 12 })), "Line 12 on GitHub");
  assert.equal(githubLabel(entry({ line: 12, endLine: 20 })), "Lines 12–20 on GitHub");
  assert.equal(githubLabel(entry({ line: 12, endLine: 12 })), "Line 12 on GitHub");
  assert.equal(githubLabel(entry({ line: 0 })), "See on GitHub");
  assert.equal(githubLabel(entry({ line: 12, isGitHubIssue: true })), "See on GitHub");
});

test("copying a tag gives a Markdown link to the entry", () => {
  const page = "https://physlib.io/todo";
  assert.equal(copyTagText(entry({ tag: "123" }), "#123", page), "[TODO (123): file Physlib.Relativity.Tensors.Basic](https://physlib.io/todo#123)");
  assert.equal(
    copyTagText(entry({ tag: "LL32", name: "RigidBody.dof", isInformalLemma: true }), "/tasks?type=todo&q=LL32#LL32", page),
    "[informal_lemma (LL32): RigidBody.dof](https://physlib.io/tasks?type=todo&q=LL32#LL32)",
  );
  assert.equal(
    copyTagText(entry({ isGitHubIssue: true, name: "Fix it", githubLink: "https://github.com/o/r/issues/5" }), "#x", page),
    "[GitHub Issue: Fix it](https://github.com/o/r/issues/5)",
  );
});

test("the date the list was generated is shown in UTC", () => {
  assert.match(lastUpdated("2026-11-21T21:03:28Z"), /^Nov 21, 2026, 9:03\sPM$/);
  assert.equal(lastUpdated(undefined), null);
});
