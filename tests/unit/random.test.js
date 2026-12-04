import test from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../../src/lib/random.js";

test("the seeded generator repeats for the same seed and stays in range", () => {
  const a = seeded(12), b = seeded(12);
  for (let i = 0; i < 100; i++) {
    const value = a.between(20, 40);
    assert.equal(value, b.between(20, 40));
    assert.ok(value >= 20 && value < 40);
  }
});
