import test from "node:test";
import assert from "node:assert/strict";
import { buildTree, readable, address, findByAddress, contributorsOf } from "../../src/lib/libraryTree.js";
import { divide } from "../../src/lib/ring.js";

const files = {
  "Physlib.lean": [],
  "Physlib/Relativity/Tensors/Basic.lean": [["Tensor", "def", 10], ["Tensor.add_comm", "lemma", 20]],
  "PhyslibAlpha/Relativity/Tensors/Basic.lean": [["Tensor.draft", "lemma", 5]],
  "PhyslibAlpha/QFT/Wick.lean": [["wick", "theorem", 3]],
  "QuantumInfo/States/Pure.lean": [["PureState", "structure", 7]],
};

test("folder names are made readable", () => {
  assert.equal(readable("ClassicalFieldTheory"), "Classical field theory");
  assert.equal(readable("QFT"), "Quantum field theory");
  assert.equal(readable("SpaceAndTime"), "Space and time");
});

test("the libraries are merged by area, keeping track of what is reviewed", () => {
  const root = buildTree(files);
  assert.equal(root.count, 5);
  assert.equal(root.reviewed, 3);
  assert.deepEqual(root.children.map((c) => c.name), ["Relativity", "QFT", "QuantumInfo"]);
  const basic = findByAddress(root, ["Relativity", "Tensors", "Basic"]);
  assert.equal(basic.count, 3);
  assert.equal(basic.reviewed, 2);
  assert.deepEqual(address(basic), ["Relativity", "Tensors", "Basic"]);
});

test("a ring is divided in proportion", () => {
  const slices = divide([{ n: 3 }, { n: 1 }], (x) => x.n);
  assert.equal(slices[0].to, 0.75);
  assert.equal(slices[1].to, 1);
});

test("contributors are gathered from every library merged into a folder", () => {
  const root = buildTree(files);
  const tensors = findByAddress(root, ["Relativity", "Tensors"]);
  assert.deepEqual(tensors.sources, ["Physlib/Relativity/Tensors", "PhyslibAlpha/Relativity/Tensors"]);
  const data = {
    names: ["Ada", "Ada L.", "Bo"],
    logins: ["ada", "ada", null],
    paths: { "Physlib/Relativity/Tensors": [0, 2], "PhyslibAlpha/Relativity/Tensors": [1] },
    loc: { "Physlib/Relativity/Tensors": [10, 30], "PhyslibAlpha/Relativity/Tensors": [25] },
  };
  assert.deepEqual(contributorsOf(tensors, data).map((p) => [p.login || p.name, p.lines]), [["ada", 35], ["Bo", 30]]);
});
