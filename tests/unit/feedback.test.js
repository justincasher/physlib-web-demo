import test from "node:test";
import assert from "node:assert/strict";
import { feedbackModes, modeFromQuery, googleFormFields } from "../../src/lib/feedback.js";

const entries = { mode: "e.mode", details: "e.details", link: "e.link", name: "e.name", affiliation: "e.affiliation", permissions: "e.permissions" };

test("the address chooses the form, and an experience is the default", () => {
  assert.deepEqual(feedbackModes.map((m) => m.mode), ["experience", "suggestion"]);
  assert.equal(modeFromQuery(""), "experience");
  assert.equal(modeFromQuery("?type=experience"), "experience");
  assert.equal(modeFromQuery("?type=suggestion"), "suggestion");
  assert.equal(modeFromQuery("?type=other&x=1"), "experience");
});

test("an experience sends every field that was filled in", () => {
  const body = googleFormFields(
    { mode: "experience", details: "  Used it in a class.  ", link: "https://example.org/paper", name: " Ada ", affiliation: "Bath", quoteProposals: true, quoteWebsite: true },
    entries,
  );
  assert.deepEqual([...body], [
    ["e.mode", "Share an experience"],
    ["e.details", "Used it in a class."],
    ["e.link", "https://example.org/paper"],
    ["e.name", "Ada"],
    ["e.affiliation", "Bath"],
    ["e.permissions", "In grant proposals"],
    ["e.permissions", "On the Physlib website"],
  ]);
});

test("empty fields are left out", () => {
  const body = googleFormFields({ mode: "experience", details: "Hello", link: "", name: null, affiliation: "  ", quoteProposals: false, quoteWebsite: true }, entries);
  assert.deepEqual([...body], [["e.mode", "Share an experience"], ["e.details", "Hello"], ["e.permissions", "On the Physlib website"]]);
});

test("general feedback never sends a name, an affiliation or permission to quote", () => {
  const body = googleFormFields({ mode: "suggestion", details: "Add optics.", link: "https://example.org", name: "Ada", affiliation: "Bath", quoteProposals: true, quoteWebsite: true }, entries);
  assert.deepEqual([...body], [["e.mode", "General feedback"], ["e.details", "Add optics."], ["e.link", "https://example.org"]]);
});
