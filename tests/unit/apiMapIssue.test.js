import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { ISSUE_FORMAT, MAX_URL_LENGTH, fence, sha256, normalizeForHash, apiMapIssue, editIssue, newApiMapIssue, issueUrl, newFileUrl } from "../../src/lib/apiMapIssue.js";
import { buildArticle, newSectionTarget, wholeArticleTarget } from "../../src/lib/apiMapArticle.js";

const node = {
  path: "Physlib/SpaceAndTime/Time", file: "Physlib/SpaceAndTime/Time/API-map.md", title: "Time", alpha: true,
  url: "https://github.com/o/r/blob/master/Physlib/SpaceAndTime/Time/API-map.md",
  abstractHeading: "Abstract (Alpha)", abstract: "Time is a real number.",
  content: [{ heading: "Content (Alpha)", alpha: true, intro: "", subsections: [{ title: "Instants", body: "An instant. [1]" }] }],
  leanReferences: [], references: [], requirements: [{ done: true }, { done: false }], parents: [],
};
const content = { text: "### Instants\n\nAn instant is a real number. [1]\n", summary: "", diff: "-An instant. [1]\n+An instant is a real number. [1]", newReferences: [] };
const header = (body) => JSON.parse(body.split("\n")[1]);

test("sha256 agrees with the platform's", () => {
  for (const text of ["", "abc", "é — ∂", "x".repeat(55), "x".repeat(56), "x".repeat(64), "y".repeat(1000)]) {
    assert.equal(sha256(text), createHash("sha256").update(text).digest("hex"));
  }
});

test("text is normalized before it is hashed", () => {
  assert.equal(normalizeForHash("  a  \n\n\n\nb \n"), "a\n\nb");
});

test("a fence is longer than any run of backticks inside it", () => {
  assert.equal(fence("diff", "a"), "```diff\na\n```");
  assert.equal(fence("markdown", "use ```` here"), "`````markdown\nuse ```` here\n`````");
});

test("an edit to a section files an issue a bot can apply", () => {
  const section = buildArticle(node.abstractHeading, node.abstract, node.content).sections[0];
  const issue = editIssue(node, section.edit, "abc123");
  assert.equal(issue.title, "API Map edit — Time (Instants)");
  const body = issue.body({ ...content, withDiff: true });
  assert.ok(body.startsWith(`<!-- ${ISSUE_FORMAT}\n`));
  assert.deepEqual(header(body), {
    format: "api-map-edit", version: 1, file: "Physlib/SpaceAndTime/Time/API-map.md", commit: "abc123",
    op: "replace-subsection", section: "Content (Alpha)", subsection: "Instants",
    baseSha256: sha256("### Instants\n\nAn instant. [1]"), newReferences: 0,
  });
  assert.ok(body.includes("### Suggested edit\n\n**API Map:** [Time](https://github.com/o/r/blob/master/Physlib/SpaceAndTime/Time/API-map.md) (`Physlib/SpaceAndTime/Time/API-map.md`)"));
  assert.ok(body.includes("**Replaces:** the subsection `### Instants` of `## Content (Alpha)`"));
  assert.ok(body.includes("**Currently:** 1 of 2 claims formalized."));
  assert.ok(body.includes("### Summary\n\n_Not given._"));
  assert.ok(body.includes("### Changes\n\n```diff\n-An instant. [1]"));
  assert.ok(body.includes("<!-- api-map-edit:text -->\n```markdown\n### Instants\n\nAn instant is a real number. [1]\n```"));
  assert.ok(!body.includes("### New references"));
  assert.ok(body.endsWith("*Suggested from Physlib API Maps.*\n"));
  assert.ok(!issue.body({ ...content, withDiff: false }).includes("### Changes"));
});

test("the titles of the other kinds of edit", () => {
  assert.equal(editIssue(node, wholeArticleTarget(node), "abc").title, "API Map edit — Time");
  const added = editIssue(node, newSectionTarget(node, "Instants"), "abc");
  assert.equal(added.title, "New API Map section — Time");
  const body = added.body({ ...content, summary: "Adds units.", newReferences: [{ index: 2, text: "A book." }], withDiff: true });
  // A new section replaces nothing, so there is no commit and no hash to compare.
  assert.deepEqual(header(body), { format: "api-map-edit", version: 1, file: node.file, op: "add-subsection", section: "Content (Alpha)", after: "Instants", newReferences: 1 });
  assert.ok(body.includes("### Suggested new section"));
  assert.ok(body.includes("**Adds:** a new subsection of `## Content (Alpha)`, placed after `### Instants`"));
  assert.ok(body.includes("### Summary\n\nAdds units."));
  assert.ok(body.includes("To be added at the end of `## References`:\n\n<!-- api-map-edit:references -->\n```markdown\n2. A book.\n```"));
});

test("a new API map files the whole file", () => {
  const issue = newApiMapIssue({ title: "Optics", path: "Physlib/Optics", where: "new", commit: "abc" });
  assert.equal(issue.title, "New API Map — Optics");
  const body = issue.body({ text: "# Optics\n", summary: "", diff: "", newReferences: [], withDiff: true });
  assert.deepEqual(header(body), { format: "api-map-edit", version: 1, file: "Physlib/Optics/API-map.md", op: "create-file", newReferences: 0 });
  assert.ok(body.includes("**Title:** Optics\n**Location:** `Physlib/Optics/API-map.md`\n**Area:** a new area, not yet in Physlib"));
  const untitled = newApiMapIssue({ title: "", path: "Physlib/Optics", where: "existing", commit: "abc" });
  assert.equal(untitled.title, "New API Map — untitled");
  assert.ok(untitled.body({ text: "", summary: "", diff: "", newReferences: [], withDiff: true }).includes("**Title:** _untitled_\n**Location:** `Physlib/Optics/API-map.md`\n**Area:** an existing folder of Physlib"));
});

test("the header cannot end the comment it sits in", () => {
  const issue = apiMapIssue({ title: "t", heading: "h", facts: [], file: "Physlib/A--B/API-map.md", commit: "c", operation: { op: "create-file" }, base: null });
  const body = issue.body({ text: "x", summary: "", diff: "", newReferences: [], withDiff: true });
  assert.ok(!body.split("\n")[1].includes("--"));
  assert.equal(header(body).file, "Physlib/A--B/API-map.md");
});

test("the issue address drops the diff, then the body, as it gets too long", () => {
  const issue = editIssue(node, wholeArticleTarget(node), "abc");
  const short = issueUrl("o/r", issue, content);
  assert.ok(short.url.startsWith("https://github.com/o/r/issues/new?labels=API&title=API%20Map%20edit%20%E2%80%94%20Time&body="));
  assert.ok(decodeURIComponent(short.url).includes("### Changes"));
  assert.equal(short.clipboard, null);

  const longDiff = issueUrl("o/r", issue, { ...content, diff: "+line\n".repeat(1500) });
  assert.ok(longDiff.url.length <= MAX_URL_LENGTH);
  assert.ok(!decodeURIComponent(longDiff.url).includes("### Changes"));
  assert.ok(decodeURIComponent(longDiff.url).includes("An instant is a real number."));
  assert.equal(longDiff.clipboard, null);

  const longText = issueUrl("o/r", issue, { ...content, text: "word ".repeat(3000) });
  assert.equal(longText.url, "https://github.com/o/r/issues/new?labels=API&title=API%20Map%20edit%20%E2%80%94%20Time");
  assert.ok(longText.clipboard.includes("### Changes"));
  assert.ok(longText.clipboard.includes("word word"));
});

test("GitHub's new-file editor is filled in when the text fits", () => {
  assert.equal(newFileUrl("o/r", "master", "Physlib/Optics", "# Optics\n"), "https://github.com/o/r/new/master?filename=Physlib%2FOptics%2FAPI-map.md&value=%23%20Optics%0A");
  assert.equal(newFileUrl("o/r", "master", "Physlib/Optics", "word ".repeat(3000)), "https://github.com/o/r/new/master?filename=Physlib%2FOptics%2FAPI-map.md");
});
