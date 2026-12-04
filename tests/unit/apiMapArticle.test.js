import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  sourceUrl, declarationLinks, historyUrl, treeUrl, editFileUrl, talkUrl, moduleOf, safeUrl, buildArticle, articleSource, wholeArticleTarget,
  NEW_SECTION_TEMPLATE, newSectionPositions, newSectionTarget, validateNewSection, parseArticleSource, citeKey, referenceId, linkCitations,
  parseCiteHref, backlinkLabel, referencedApiMap, apiMapReferenceLabel, linkBareUrls, extractMath, splitMath, restoreMath, decodeEntities,
  alphaParts, alphaPartsPhrase, claimCounts, tableOfContents, lineDiff, diffHunks, unifiedDiff, newApiMapTemplate, parseFullApiMap,
  newApiMapPathProblem, newApiMapProblem, API_MAP_TITLE_PLACEHOLDER,
} from "../../src/lib/apiMapArticle.js";

const alphaContent = {
  heading: "Content (Alpha)", alpha: true, intro: "",
  subsections: [
    { title: "Instants", body: "An instant is a real number. [1] It has no origin. [TODO]" },
    { title: "Derivatives", body: "A function of time has a derivative. [2] See Lorentz vectors {1}." },
  ],
};
const node = {
  path: "Physlib/SpaceAndTime/Time", file: "Physlib/SpaceAndTime/Time/API-map.md", title: "Time", alpha: true,
  abstractHeading: "Abstract (Alpha)", abstract: "Time is a real number.", content: [alphaContent],
  leanReferences: [{ index: 1, file: "Physlib/SpaceAndTime/Time/Basic.lean", exists: true, declarations: [{ text: "Time", fullName: "Time", line: 33 }] }],
  references: [{ index: 1, text: "Lorentz vectors API map — Physlib/Relativity/Tensors/API-map.md", apiMap: "Physlib/Relativity/Tensors" }],
  requirements: [{ done: true }, { done: false }, { done: true }],
  parents: [{ name: "Lorentz vectors", path: "Physlib/Relativity/Tensors" }],
};

test("links to GitHub and to the documentation", () => {
  assert.equal(sourceUrl("o/r", "master", "Physlib/A.lean"), "https://github.com/o/r/blob/master/Physlib/A.lean");
  assert.equal(sourceUrl("o/r", "abc", "Physlib/A.lean", 12), "https://github.com/o/r/blob/abc/Physlib/A.lean#L12");
  assert.equal(historyUrl("o/r", "master", "Physlib/A/API-map.md"), "https://github.com/o/r/commits/master/Physlib/A/API-map.md");
  assert.equal(treeUrl("o/r", "master", "Physlib/A"), "https://github.com/o/r/tree/master/Physlib/A");
  assert.equal(editFileUrl("o/r", "master", "Physlib/A/API-map.md"), "https://github.com/o/r/edit/master/Physlib/A/API-map.md");
  assert.equal(talkUrl("o/r", "Time"), "https://github.com/o/r/issues?q=is%3Aissue%20is%3Aopen%20label%3AAPI%20%22Time%22");
  assert.equal(moduleOf("Physlib/SpaceAndTime/Time"), "Physlib.SpaceAndTime.Time");

  const site = { repo: "o/r", branch: "master", commit: "abc", referencePaths: { "Physlib/A": "/docs/Physlib/A.html" } };
  assert.deepEqual(declarationLinks(site, "Physlib/A.lean", { text: "foo", fullName: "Ns.foo'", line: 7 }), {
    source: "https://github.com/o/r/blob/abc/Physlib/A.lean#L7",
    docs: "/docs/Physlib/A.html#Ns.foo'",
  });
  // An unresolved declaration links to the module's page; an undocumented file to its source only.
  assert.equal(declarationLinks(site, "Physlib/A.lean", { text: "⟪x, y⟫" }).docs, "/docs/Physlib/A.html");
  assert.deepEqual(declarationLinks({ ...site, commit: "" }, "Physlib/B.lean", { text: "bar", fullName: "bar" }), {
    source: "https://github.com/o/r/blob/master/Physlib/B.lean",
    docs: undefined,
  });
});

test("only web, e-mail and on-site addresses are allowed in an article's links", () => {
  assert.equal(safeUrl("https://arxiv.org/abs/1"), "https://arxiv.org/abs/1");
  assert.equal(safeUrl(" HTTP://example.org "), "HTTP://example.org");
  assert.equal(safeUrl("mailto:a@b.c"), "mailto:a@b.c");
  assert.equal(safeUrl("/get-involved"), "/get-involved");
  assert.equal(safeUrl("#apimap-references"), "#apimap-references");
  assert.equal(safeUrl("javascript:alert(1)"), null);
  assert.equal(safeUrl("JaVaScRiPt:alert(1)"), null);
  assert.equal(safeUrl("data:text/html,x"), null);
  assert.equal(safeUrl("//evil.example"), null);
  assert.equal(safeUrl("relative/page"), null);
  assert.equal(safeUrl(undefined), null);
});

test("a map with one content section becomes a flat article", () => {
  const article = buildArticle(node.abstractHeading, node.abstract, node.content);
  assert.equal(article.lead, "Time is a real number.");
  assert.equal(article.leadAlpha, true);
  assert.deepEqual(article.leadEdit.operation, { op: "replace-abstract", heading: "Abstract (Alpha)" });
  assert.deepEqual(article.intro, []);
  assert.deepEqual(article.sections.map(({ id, number, title, level }) => ({ id, number, title, level })), [
    { id: "apimap-instants", number: "1", title: "Instants", level: 2 },
    { id: "apimap-derivatives", number: "2", title: "Derivatives", level: 2 },
  ]);
  assert.equal(article.sections[0].edit.source, "### Instants\n\nAn instant is a real number. [1] It has no origin. [TODO]");
  assert.deepEqual(article.sections[0].edit.operation, { op: "replace-subsection", section: "Content (Alpha)", subsection: "Instants" });
  assert.equal(article.sections[0].edit.location, "the subsection `### Instants` of `## Content (Alpha)`");
});

test("a map with reviewed and Alpha content nests its subsections, and repeated titles get distinct ids", () => {
  const reviewed = { heading: "Content", alpha: false, intro: "Reviewed opening.", subsections: [{ title: "Instants", body: "Reviewed." }] };
  const article = buildArticle("Abstract", "Lead.", [reviewed, alphaContent]);
  assert.equal(article.leadAlpha, false);
  assert.deepEqual(article.sections.map(({ id, number, level, alpha }) => ({ id, number, level, alpha })), [
    { id: "apimap-content", number: "1", level: 2, alpha: false },
    { id: "apimap-instants", number: "1.1", level: 3, alpha: false },
    { id: "apimap-content-alpha", number: "2", level: 2, alpha: true },
    { id: "apimap-instants-2", number: "2.1", level: 3, alpha: true },
    { id: "apimap-derivatives", number: "2.2", level: 3, alpha: true },
  ]);
  assert.equal(article.sections[0].body, "Reviewed opening.");
  assert.equal(article.sections[0].edit.source, "## Content\n\nReviewed opening.\n\n### Instants\n\nReviewed.");
  assert.deepEqual(article.sections[0].edit.operation, { op: "replace-section", section: "Content" });

  // With one section, text before its first subsection is the article's opening.
  assert.deepEqual(buildArticle("Abstract", "Lead.", [reviewed]).intro, [{ body: "Reviewed opening.", alpha: false }]);
});

test("the editable source of a map reads back into the same abstract and content", () => {
  const source = articleSource(node);
  assert.ok(source.startsWith("## Abstract (Alpha)\n\nTime is a real number.\n\n## Content (Alpha)\n\n### Instants\n\n"));
  assert.deepEqual(parseArticleSource(source), { abstractHeading: "Abstract (Alpha)", abstract: "Time is a real number.", content: [alphaContent] });
  assert.equal(wholeArticleTarget(node).source, source);
  assert.deepEqual(wholeArticleTarget(node).operation, { op: "replace-article" });
});

test("a ### before any ## lands in an Alpha content section", () => {
  assert.deepEqual(parseArticleSource("Lead.\n\n### First\n\nBody."), {
    abstractHeading: "Abstract",
    abstract: "Lead.",
    content: [{ heading: "Content (Alpha)", alpha: true, intro: "", subsections: [{ title: "First", body: "Body." }] }],
  });
});

test("a new section goes into the Alpha content, or into a new Alpha section", () => {
  assert.deepEqual(newSectionPositions(node), ["Instants", "Derivatives"]);
  const after = newSectionTarget(node, "Derivatives");
  assert.equal(after.shape, "new");
  assert.equal(after.source, NEW_SECTION_TEMPLATE);
  assert.equal(after.location, "a new subsection of `## Content (Alpha)`, placed after `### Derivatives`");
  assert.deepEqual(after.operation, { op: "add-subsection", section: "Content (Alpha)", after: "Derivatives" });
  assert.equal(newSectionTarget(node, null).location, "a new subsection at the start of `## Content (Alpha)`");

  const reviewed = { ...node, content: [{ heading: "Content", alpha: false, intro: "", subsections: [] }] };
  assert.deepEqual(newSectionPositions(reviewed), []);
  assert.deepEqual(newSectionTarget(reviewed, null).operation, { op: "add-subsection", section: "Content (Alpha)", after: null, create: { after: "Content" } });
  assert.deepEqual(newSectionTarget({ ...node, content: [] }, null).operation.create, { after: null });
});

test("a new section has to be given a title and some text", () => {
  assert.equal(validateNewSection("Just text."), "Start the section with a ### title.");
  assert.equal(validateNewSection(NEW_SECTION_TEMPLATE), "Give the section a title.");
  assert.equal(validateNewSection(NEW_SECTION_TEMPLATE.replace("Title of the new section", "Units")), null);
  assert.equal(validateNewSection("### Units\n\nSeconds and hours. [TODO]"), null);
});

test("citations become links that record where each reference is cited", () => {
  const occurrences = new Map();
  const linked = linkCitations("A claim. [1] Another,\n[2, 1] and a book {3}. Open. [TODO]", occurrences, "cite");
  assert.equal(
    linked,
    "A claim.[1](#cite-lean-1-cite-lean-1-0) Another,[2](#cite-lean-2-cite-lean-2-0)[1](#cite-lean-1-cite-lean-1-1) and a book[3](#cite-lit-3-cite-lit-3-0). Open.[TODO](#cite-todo)",
  );
  assert.deepEqual([...occurrences], [
    [citeKey("lean", 1), ["cite-lean-1-0", "cite-lean-1-1"]],
    [citeKey("lean", 2), ["cite-lean-2-0"]],
    [citeKey("lit", 3), ["cite-lit-3-0"]],
  ]);
  assert.equal(referenceId("lit", 3), "apimap-ref-lit-3");
});

test("citations leave code, maths and real links alone", () => {
  const occurrences = new Map();
  assert.equal(linkCitations("`a[1]` and $x_{1}$ and $$y^{2} [3]$$ and [text](https://example.org)", occurrences, "c"), "`a[1]` and $x_{1}$ and $$y^{2} [3]$$ and [text](https://example.org)");
  assert.equal(occurrences.size, 0);
});

test("a citation link reads back into what it cites", () => {
  assert.deepEqual(parseCiteHref("#cite-todo"), { kind: "todo" });
  assert.deepEqual(parseCiteHref("#cite-lean-12-cite-lean-12-0"), { kind: "lean", n: 12, id: "cite-lean-12-0" });
  assert.deepEqual(parseCiteHref("#cite-lit-3-preview-lit-3-1"), { kind: "lit", n: 3, id: "preview-lit-3-1" });
  assert.equal(parseCiteHref("#apimap-references"), null);
});

test("literature references are lettered a, b, …, z, aa", () => {
  assert.deepEqual([0, 1, 25, 26, 27, 51, 52, 701, 702].map(backlinkLabel), ["a", "b", "z", "aa", "ab", "az", "ba", "zz", "aaa"]);
});

test("a reference to another API map is recognised and named", () => {
  assert.equal(referencedApiMap("Time — Physlib/SpaceAndTime/Time/API-map.md"), "Physlib/SpaceAndTime/Time");
  assert.equal(referencedApiMap("QuantumInfo/Entropy/API-map.md"), "QuantumInfo/Entropy");
  assert.equal(referencedApiMap("Landau, *Mechanics*."), null);
  assert.equal(apiMapReferenceLabel(node.references[0]), "Lorentz vectors");
  assert.equal(apiMapReferenceLabel({ text: "Physlib/A/API-map.md", apiMap: "Physlib/A" }), undefined);
  assert.equal(linkBareUrls("Wikipedia, Gauge theory, https://en.wikipedia.org/wiki/Gauge_theory."), "Wikipedia, Gauge theory, <https://en.wikipedia.org/wiki/Gauge_theory>.");
});

test("maths is set aside before the Markdown is read, and put back afterwards", () => {
  const { text, math } = extractMath("Let $x_i$ and $y_j$ solve $$P u = f$$ but not `$code$`.");
  assert.deepEqual(math, [{ tex: "x_i", display: false }, { tex: "y_j", display: false }, { tex: "P u = f", display: true }]);
  assert.ok(!text.includes("_"));
  assert.ok(text.includes("`$code$`"));
  assert.deepEqual(splitMath(text, math), ["Let ", math[0], " and ", math[1], " solve ", math[2], " but not `$code$`."]);
  assert.equal(restoreMath(text, math), "Let $x_i$ and $y_j$ solve $$P u = f$$ but not `$code$`.");
  assert.deepEqual(extractMath("It costs \\$5, no maths."), { text: "It costs \\$5, no maths.", math: [] });
  assert.deepEqual(splitMath("plain", []), ["plain"]);
});

test("character references in text are decoded", () => {
  assert.equal(decodeEntities("a &amp; b &lt;c&gt; &#8212; &#x41; &nbsp;|"), "a & b <c> — A  |");
  assert.equal(decodeEntities("&unknown; & alone"), "&unknown; & alone");
});

test("which parts of a map are Alpha", () => {
  assert.deepEqual(alphaParts(node), { abstract: true, content: "all", any: true, mixed: false });
  const reviewedAbstract = alphaParts({ ...node, alpha: false });
  assert.deepEqual(reviewedAbstract, { abstract: false, content: "all", any: true, mixed: true });
  assert.equal(alphaPartsPhrase(reviewedAbstract), "the content");
  const both = alphaParts({ ...node, content: [{ ...alphaContent, alpha: false }, alphaContent] });
  assert.equal(both.content, "some");
  assert.equal(alphaPartsPhrase(both), "the abstract and part of the content");
  assert.deepEqual(alphaParts({ ...node, alpha: false, content: [{ ...alphaContent, alpha: false }] }), { abstract: false, content: "none", any: false, mixed: false });
  assert.equal(alphaParts({ ...node, content: [] }).content, "all");
  assert.deepEqual(claimCounts(node), { done: 2, total: 3 });
});

test("\"On this page\" lists the sections, then the closing parts numbered on from them", () => {
  const article = buildArticle(node.abstractHeading, node.abstract, node.content);
  assert.deepEqual(tableOfContents(node, article).map(({ number, title }) => `${number} ${title}`), ["1 Instants", "2 Derivatives", "3 See also", "4 Lean declarations", "5 References"]);
  const bare = { ...node, parents: [], leanReferences: [] };
  assert.deepEqual(tableOfContents(bare, article).map(({ id, number }) => [id, number]).at(-1), ["apimap-references", "3"]);
});

test("a line diff, cut down to the changes and their surroundings", () => {
  const before = ["one", "two", "three", "four", "five", "six", "seven", "eight"].join("\n");
  const after = before.replace("two", "TWO").replace("eight", "eight\nnine");
  const diff = lineDiff(before, after);
  assert.deepEqual(diff.filter((d) => d.op !== " "), [{ op: "-", text: "two" }, { op: "+", text: "TWO" }, { op: "+", text: "nine" }]);
  assert.deepEqual(lineDiff("", "a\nb"), [{ op: "+", text: "a" }, { op: "+", text: "b" }]);
  assert.deepEqual(lineDiff("a", ""), [{ op: "-", text: "a" }]);
  assert.deepEqual(diffHunks(diff, 1).map((d) => (d === null ? null : d.op + d.text)), [" one", "-two", "+TWO", " three", null, " eight", "+nine"]);
  assert.equal(unifiedDiff(diff), [" one", "-two", "+TWO", " three", " four", "@@", " seven", " eight", "+nine"].join("\n"));
  assert.deepEqual(diffHunks(lineDiff("same", "same")), []);
});

test("the skeleton of a new API map reads back as a whole map", () => {
  const parsed = parseFullApiMap(newApiMapTemplate("Geometric optics", "Rays of light."));
  assert.equal(parsed.title, "Geometric optics");
  assert.equal(parsed.abstractHeading, "Abstract (Alpha)");
  assert.equal(parsed.abstract, "Rays of light.");
  assert.deepEqual(parsed.content.map((c) => [c.heading, c.subsections.map((s) => s.title)]), [["Content (Alpha)", ["First concept"]]]);
  assert.deepEqual(parsed.leanReferences, [
    { index: 1, file: "Physlib/Path/To/File.lean", exists: true, declarations: [{ text: "declarationName" }, { text: "anotherDeclaration" }] },
  ]);
  assert.deepEqual(parsed.references, [{ index: 1, text: "Author, *Title of book or paper*, chapter or section.", apiMap: null }]);
  assert.equal(parseFullApiMap(newApiMapTemplate("")).title, API_MAP_TITLE_PLACEHOLDER);
});

test("wrapped reference lines join their entry, and a cited API map is recognised", () => {
  const parsed = parseFullApiMap("# T\n\n## Abstract (Alpha)\n\nA.\n\n## References\n\n1. Time —\n   Physlib/SpaceAndTime/Time/API-map.md\n2. A book.\n");
  assert.deepEqual(parsed.references, [
    { index: 1, text: "Time — Physlib/SpaceAndTime/Time/API-map.md", apiMap: "Physlib/SpaceAndTime/Time" },
    { index: 2, text: "A book.", apiMap: null },
  ]);
  assert.deepEqual(parsed.leanReferences, []);
});

test("the folder of a new API map is checked", () => {
  const mapped = new Set(["Physlib/SpaceAndTime/Time"]);
  const directories = new Set(["Physlib", "Physlib/SpaceAndTime", "Physlib/SpaceAndTime/Time", "Physlib/Optics"]);
  const problem = (path, where) => newApiMapPathProblem(path, where, mapped, directories);
  assert.equal(problem("", "existing"), "Choose a folder for the article.");
  assert.equal(problem("", "new"), "Give the folder for the new area.");
  assert.equal(problem("Mathlib/Optics", "new"), "The folder must be inside Physlib, PhyslibAlpha, QuantumInfo.");
  assert.equal(problem("Physlib/Geometric Optics", "new"), "The folder path can only contain letters, digits, _, - and /.");
  assert.equal(problem("Physlib//Optics", "new"), "The folder path can only contain letters, digits, _, - and /.");
  assert.equal(problem("Physlib/SpaceAndTime/Time", "existing"), "That folder already has an API Map. Open it to suggest an edit.");
  assert.equal(problem("Physlib/Optics", "new"), "That folder already exists in Physlib - choose it under “In an existing part of Physlib”.");
  assert.equal(problem("Physlib/Optics", "existing"), null);
  assert.equal(problem("PhyslibAlpha/Optics/Geometric_Optics-2", "new"), null);
});

test("a new API map needs a title and an abstract of its own", () => {
  assert.equal(newApiMapProblem(newApiMapTemplate("")), "Give the article a title on its first line (# Title).");
  assert.equal(newApiMapProblem("## Abstract (Alpha)\n\nText."), "Give the article a title on its first line (# Title).");
  assert.equal(newApiMapProblem(newApiMapTemplate("Optics")), "Write the abstract.");
  assert.equal(newApiMapProblem(newApiMapTemplate("Optics", "Rays of light.")), null);
});

// The data the page ships with.
const apiMap = JSON.parse(readFileSync(new URL("../../src/data/APIMap.json", import.meta.url), "utf8"));

test("every map in APIMap.json builds an article whose source reads back unchanged", () => {
  for (const map of apiMap.nodes) {
    const article = buildArticle(map.abstractHeading, map.abstract, map.content);
    assert.equal(new Set(article.sections.map((s) => s.id)).size, article.sections.length, map.path);
    const parsed = parseArticleSource(articleSource(map));
    assert.equal(parsed.abstractHeading, map.abstractHeading, map.path);
    assert.equal(parsed.abstract, map.abstract, map.path);
    assert.deepEqual(parsed.content.map((c) => c.subsections.map((s) => s.title)), map.content.map((c) => c.subsections.map((s) => s.title)), map.path);

    // Every citation in the text points at an entry of the map's reference lists.
    const occurrences = new Map();
    for (const section of article.sections) linkCitations(section.body, occurrences, "cite");
    for (const key of occurrences.keys()) {
      const [kind, n] = key.split("-");
      const list = kind === "lean" ? map.leanReferences : map.references;
      assert.ok(list.some((r) => r.index === Number(n)), `${map.path} cites ${key}`);
    }
    // Maths comes back out exactly as it went in.
    for (const section of article.sections) {
      const { text, math } = extractMath(section.body);
      assert.equal(restoreMath(text, math), section.body, map.path);
    }
  }
});
