import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanLine, diffLines, diffWords } from "./diff.js";

test("unchanged lines stay, and a new line is marked added", () => {
  assert.deepEqual(diffLines(["a b", "c d"], ["a b", "new line here", "c d"]), [
    { kind: "same", text: "a b" },
    { kind: "added", text: "new line here" },
    { kind: "same", text: "c d" },
  ]);
});

test("a reworded line is compared word by word", () => {
  const [line] = diffLines(["to formalize theoretical physics in Lean"], ["to formalize physics in Lean"]);
  assert.equal(line.kind, "changed");
  assert.deepEqual(line.parts, [
    { kind: "same", text: "to formalize" },
    { kind: "removed", text: "theoretical" },
    { kind: "same", text: "physics in Lean" },
  ]);
});

test("lines with little in common are removed and added, not merged", () => {
  assert.deepEqual(diffLines(["one two three"], ["four five six"]).map((line) => line.kind), ["removed", "added"]);
});

test("a line that moved is marked on both sides", () => {
  const lines = diffLines(["first", "second", "third"], ["second", "third", "first"]);
  assert.deepEqual(lines.filter((line) => line.moved).map((line) => line.kind), ["removed", "added"]);
});

test("diffWords of equal text is one run", () => {
  assert.deepEqual(diffWords("a b c", "a b c"), [{ kind: "same", text: "a b c" }]);
});

test("cleanLine evens out spaces and drops marks that are not wording", () => {
  assert.equal(cleanLine("  All the\n ways  to contribute → "), "All the ways to contribute");
  assert.equal(cleanLine("01"), "");
  assert.equal(cleanLine("—"), "");
  assert.equal(cleanLine("14,581"), "14,581");
});
