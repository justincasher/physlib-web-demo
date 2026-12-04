import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { summarize, findDeclaration } from "../../src/lib/declarations.js";
import { specimen } from "../../src/lib/specimen.js";

const snapshot = JSON.parse(
  readFileSync(fileURLToPath(new URL("../../public/data/declarations.json", import.meta.url)), "utf8"),
);

test("the summary counts every declaration, and only the files that hold one", () => {
  const { declarations, files, listed } = summarize({
    files: { "A.lean": [["a", "def", 1], ["b", "lemma", 2]], "B.lean": [], "C.lean": [["c", "theorem", 3]] },
  });
  assert.equal(declarations, 3);
  assert.equal(files, 2);
  assert.equal(listed, 3);
});

test("the snapshot summarises to figures the About page can state", () => {
  const { declarations, files, listed } = summarize(snapshot);
  assert.ok(declarations > 0, "the snapshot holds declarations");
  assert.ok(files > 0, "and files that hold them");
  // "N declarations across M files" is only true of the files carrying them.
  assert.ok(files <= listed, "files holding declarations cannot outnumber those listed");
});

// The About page quotes a file and a line. If the snapshot moves and the
// declaration moves with it, the page would cite the wrong line silently.
test("the declaration the About page cites is in the snapshot, where it says", () => {
  const found = findDeclaration(snapshot, specimen.fullName);
  assert.ok(found, `${specimen.fullName} is missing from the snapshot`);
  assert.equal(found.kind, specimen.kind);
  assert.equal(found.file, specimen.file);
  assert.equal(found.line, specimen.line);
});

test("the specimen's namespace and name rebuild its full name", () => {
  assert.equal(specimen.namespace + specimen.name, specimen.fullName);
});
