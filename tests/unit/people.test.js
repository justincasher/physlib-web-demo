import test from "node:test";
import assert from "node:assert/strict";
import { fitPeople } from "../../src/lib/fitPeople.js";

test("everyone is shown when they all fit in two rows", () => {
  assert.equal(fitPeople([100, 100, 100], 250, 10, 80), 3);
});

test("when they do not all fit, room is kept for the note at the end of the second row", () => {
  // Rows of 250: two people of 100 per row would fit four, but the note needs the last space.
  assert.equal(fitPeople([100, 100, 100, 100, 100, 100], 250, 10, 80), 3);
  assert.equal(fitPeople([100, 100, 100, 100, 100, 100], 250, 10, 20), 4);
});
