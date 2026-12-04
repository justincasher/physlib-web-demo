import test from "node:test";
import assert from "node:assert/strict";
import {
  taskKinds, textPreview, issueBody, isGitHubIssue, parseDocumentationFiles, documentationFilesUrl, repositoryOf, leanTask, subfieldFromPath,
  apiMapSubfield, documentationTask, issueKinds, issueTask, issuePriority, buildFindTasks, todoTaskPath, taskSubfield, tabSubfields,
  readTaskFilters, writeTaskFilters, taskView, countOfKind,
} from "../../src/lib/find-tasks.js";
import { filterTaskSearch } from "../../src/lib/task-search.js";

const site = { github: "https://github.com/leanprover-community/physlib", websiteRepo: "https://github.com/Kernel-Science/physlib-website", origin: "https://physlib.io" };
const library = "leanprover-community/physlib";

const issue = (number, fields = {}) => ({ number, title: `Issue ${number}`, body: null, labels: [], assignees: [], ...fields });
const labels = (...names) => names.map((name) => ({ name }));
const entry = (tag, fields = {}) => ({
  file: "Physlib.Relativity.Tensors.Basic", githubLink: `${site.github}/blob/master/Physlib/Relativity/Tensors/Basic.lean#L10`,
  line: 10, isInformalDef: false, isInformalLemma: false, isSemiFormalResult: false, category: "Relativity",
  name: "Physlib.Relativity.Tensors.Basic", tag, content: "Prove the thing.\n", ...fields,
});
const ids = (tasks) => tasks.map((task) => task.id);

test("a preview is plain text, cut at a word", () => {
  assert.equal(textPreview("## Heading\n\nSee [the docs](https://example.org/x) and `code`, **bold**. <!-- hidden --> https://example.org", 200), "Heading See the docs and code, bold.");
  assert.equal(textPreview("one two three four five", 12), "one two…");
  assert.equal(textPreview("abcdefghijklmnop qrs", 10), "abcdefghij…");
  assert.equal(textPreview("  ", 10), "");
});

test("the automated checker's warning is dropped from an issue and remembered", () => {
  const body = "> **Found by a local LLM** and not reviewed.\n> Check it first.\n\n---\n\n## Summary\n\nThe docstring is wrong.";
  assert.deepEqual(issueBody(body), { text: "The docstring is wrong.", unreviewed: true });
  assert.deepEqual(issueBody("Plain body"), { text: "Plain body", unreviewed: false });
  assert.deepEqual(issueBody(null), { text: "", unreviewed: false });
  // Only the first line with text can carry the warning.
  assert.equal(issueBody("Intro\n> Found by a local LLM").unreviewed, false);
  assert.equal(issueBody("\n> Note: found by a local LLM\nRest").unreviewed, true);
});

test("only well-formed issues are accepted, and pull requests are not issues", () => {
  assert.ok(isGitHubIssue(issue(1)));
  assert.ok(isGitHubIssue(issue(1, { body: "text", labels: labels("a"), assignees: [{ login: "x" }] })));
  assert.ok(!isGitHubIssue({ ...issue(1), pull_request: {} }));
  assert.ok(!isGitHubIssue(issue(0)));
  assert.ok(!isGitHubIssue(issue(1, { title: "  " })));
  assert.ok(!isGitHubIssue(issue(1, { body: undefined })));
  assert.ok(!isGitHubIssue(issue(1, { labels: ["a"] })));
  assert.ok(!isGitHubIssue(issue(1, { assignees: [{}] })));
  assert.ok(!isGitHubIssue(null));
});

test("the documentation list is sorted Lean paths, or nothing if a line is not one", () => {
  assert.deepEqual(parseDocumentationFiles("Physlib/B.lean\n\n  Physlib/A/C.lean \nPhyslib/B.lean\n"), ["Physlib/A/C.lean", "Physlib/B.lean"]);
  assert.deepEqual(parseDocumentationFiles(""), []);
  assert.equal(parseDocumentationFiles("Physlib/A.lean\n<html>"), null);
  assert.equal(parseDocumentationFiles("../A.lean"), null);
  assert.equal(parseDocumentationFiles("Physlib//A.lean"), null);
  assert.equal(documentationFilesUrl(library), "https://raw.githubusercontent.com/leanprover-community/physlib/master/scripts/lint/exemptions/module_doc_no_lint.txt");
  assert.equal(repositoryOf(site.websiteRepo), "Kernel-Science/physlib-website");
});

test("subfields come from paths and from API map suggestions", () => {
  assert.equal(subfieldFromPath("Physlib/ClassicalMechanics/Basic.lean"), "Classical Mechanics");
  assert.equal(subfieldFromPath("PhyslibAlpha/QFT/Basic.lean"), "QFT");
  assert.equal(subfieldFromPath("QuantumInfo/Finite/Entropy.lean"), "Quantum Information");
  assert.equal(subfieldFromPath("Physlib/Basic.lean"), undefined);
  assert.equal(subfieldFromPath("scripts/x.lean"), undefined);
  const record = (meta) => `Intro\n<!-- api-map-edit\n${JSON.stringify(meta)}\n-->`;
  assert.equal(apiMapSubfield(record({ format: "api-map-edit", file: "Physlib/SpaceAndTime/API-map.md" })), "Space And Time");
  assert.equal(apiMapSubfield(record({ format: "other", file: "Physlib/SpaceAndTime/API-map.md" })), undefined);
  assert.equal(apiMapSubfield(record({ format: "api-map-edit", file: "Physlib/SpaceAndTime/README.md" })), undefined);
  assert.equal(apiMapSubfield("<!-- api-map-edit\n{not json\n-->"), undefined);
  assert.equal(apiMapSubfield(null), undefined);
});

test("a Lean TODO and a file without a docstring become tasks", () => {
  const item = entry("123", { content: "Prove **the** thing.\n" });
  assert.deepEqual(leanTask(item, site), {
    id: "lean-123", repository: library, title: "Prove the thing.", detail: item.file, href: item.githubLink, kinds: ["todo"], source: "Lean TODO",
    keywords: "Relativity Physlib.Relativity.Tensors.Basic Physlib.Relativity.Tensors.Basic 123  Prove **the** thing.\n", todoItem: item,
  });
  assert.equal(leanTask(entry("1", { content: "", name: "Fallback" }), site).title, "Fallback");
  assert.deepEqual(documentationTask("Physlib/QuantumMechanics/Hydrogen Atom/Basic.lean", site), {
    id: "docs-Physlib/QuantumMechanics/Hydrogen Atom/Basic.lean", repository: library, title: "Hydrogen Atom / Basic",
    detail: "Physlib/QuantumMechanics/Hydrogen Atom/Basic.lean",
    href: "https://github.com/leanprover-community/physlib/blob/master/Physlib/QuantumMechanics/Hydrogen%20Atom/Basic.lean",
    kinds: ["documentation"], source: "Needs a module docstring", subfield: "Quantum Mechanics",
  });
});

test("an issue about API maps or wiki articles is also an API map task", () => {
  assert.deepEqual(issueKinds("Fix a proof", [], false), ["issue"]);
  assert.deepEqual(issueKinds("Fix a proof", [], true), ["issue", "todo"]);
  assert.deepEqual(issueKinds("Write the API map for tensors", [], false), ["issue", "api-map"]);
  assert.deepEqual(issueKinds("New wiki-articles", [], true), ["issue", "todo", "api-map"]);
  assert.deepEqual(issueKinds("Something", ["API Map"], false), ["issue", "api-map"]);
  assert.deepEqual(issueKinds("Something", ["wiki"], false), ["issue", "api-map"]);
  assert.deepEqual(issueKinds("Rapid mapping", ["api-mapping"], false), ["issue"]);
});

test("an issue becomes a task, with a way to volunteer when nobody has it", () => {
  const task = issueTask(library, issue(7, { title: "Add lemma", body: "Please add the lemma.", labels: labels("good first issue", "t-qm") }), undefined, site);
  assert.equal(task.id, "issue-7");
  assert.equal(task.href, "https://github.com/leanprover-community/physlib/issues/7");
  assert.equal(task.source, "GitHub #7");
  assert.equal(task.detail, "Please add the lemma.");
  assert.equal(task.keywords, "good first issue t-qm");
  assert.deepEqual(task.labels, ["good first issue", "t-qm"]);
  assert.deepEqual(task.assignees, []);
  assert.equal(task.unreviewed, undefined);
  assert.deepEqual(task.nextStep, {
    action: "volunteer_on_github",
    discussionUrl: task.href,
    guideUrl: "https://physlib.io/getting-started#first-contribution",
    agentBrief: "leanprover-community/physlib#7 — Add lemma\n\nhttps://github.com/leanprover-community/physlib/issues/7\n\nCheck the current assignees and recent comments. If this work is available, help me draft a comment describing the part I would like to take on.\n\nContribution guide: https://physlib.io/getting-started#first-contribution",
  });

  const taken = issueTask(library, issue(8, { labels: labels("bug"), assignees: [{ login: "ada" }] }), undefined, site);
  assert.equal(taken.nextStep, undefined);
  assert.deepEqual(taken.assignees, ["ada"]);
  assert.equal(taken.detail, "bug", "with no body the labels are the detail");

  const website = issueTask("Kernel-Science/physlib-website", issue(3), undefined, site);
  assert.equal(website.id, "website-issue-3");
  assert.equal(website.nextStep.guideUrl, "https://github.com/Kernel-Science/physlib-website/tree/main/web2");

  const linked = issueTask(library, issue(9, { body: "x" }), entry("55"), site);
  assert.deepEqual(linked.kinds, ["issue", "todo"]);
  assert.equal(linked.detail, "Physlib.Relativity.Tensors.Basic");
  assert.equal(linked.todoItem.tag, "55");
  assert.match(linked.keywords, /55/);

  assert.equal(issueTask(library, issue(10, { body: "> Found by a local LLM\n\nWrong sign." }), undefined, site).unreviewed, true);
});

test("unassigned good first issues lead, then help wanted, then the rest", () => {
  const task = (fields) => ({ kinds: ["issue"], assignees: [], labels: [], ...fields });
  assert.equal(issuePriority(task({ labels: ["Good First Issue"] })), 0);
  assert.equal(issuePriority(task({ labels: ["help wanted"] })), 1);
  assert.equal(issuePriority(task({ labels: ["help-wanted"] })), 1);
  assert.equal(issuePriority(task({})), 2);
  assert.equal(issuePriority(task({ labels: ["good first issue"], assignees: ["ada"] })), 3);
  assert.equal(issuePriority(task({ assignees: undefined })), 3, "a saved issue has no known assignees");
  assert.equal(issuePriority({ kinds: ["todo"] }), 4);
});

const todo = { TODOItem: [
  entry("100"),
  entry("200", { isInformalLemma: true, name: "Lorentz.boost_comp", content: "Boosts compose." }),
  entry("gh-1", { isGitHubIssue: true, name: "Saved issue", githubLink: `${site.github}/issues/41`, content: "Body of the saved issue." }),
  entry("gh-2", { isGitHubIssue: true, name: "Already read", githubLink: `${site.github}/issues/2`, content: "x" }),
  entry("gh-3", { isGitHubIssue: true, name: "Elsewhere", githubLink: "https://github.com/other/repo/issues/9", content: "x" }),
] };
const openIssues = [
  issue(1, { assignees: [{ login: "ada" }] }),
  issue(2, { labels: labels("help wanted") }),
  issue(3, { labels: labels("good first issue") }),
  issue(4, { body: "Track it.\n<!-- physlib-todo-tag: 200 -->" }),
  issue(5, { body: "<!-- physlib-todo-tag: 999 -->" }),
];

test("all the tasks: issues in order of priority, then Lean TODOs, then documentation", () => {
  const found = buildFindTasks({ todo, issues: openIssues, complete: true, documentationFiles: ["Physlib/Units/Basic.lean"], site });
  assert.deepEqual(ids(found.tasks), ["issue-3", "issue-2", "issue-4", "issue-5", "issue-1", "lean-100", "docs-Physlib/Units/Basic.lean"]);
  assert.deepEqual([found.issuesAvailable, found.documentationAvailable, found.leanTodosAvailable], [true, true, true]);
  // The issue opened for a Lean TODO carries the TODO, which is not listed a second time.
  const linked = found.tasks.find((task) => task.id === "issue-4");
  assert.equal(linked.todoItem.tag, "200");
  assert.deepEqual(linked.kinds, ["issue", "todo"]);
  assert.equal(found.tasks.find((task) => task.id === "issue-5").todoItem, undefined);
  assert.equal(countOfKind(found.tasks, "todo"), 2);
});

test("when GitHub could not be read to the end, the saved issues fill in", () => {
  const found = buildFindTasks({ todo, issues: openIssues.slice(0, 2), complete: false, documentationFiles: null, site });
  assert.deepEqual(ids(found.tasks), ["issue-2", "issue-1", "issue-41", "lean-100", "lean-200"]);
  assert.deepEqual([found.issuesAvailable, found.documentationAvailable, found.leanTodosAvailable], [false, false, true]);
  assert.deepEqual(found.tasks.find((task) => task.id === "issue-41"), {
    id: "issue-41", repository: library, title: "Saved issue", detail: "Body of the saved issue.", href: `${site.github}/issues/41`, kinds: ["issue"], source: "Saved GitHub #41",
  });
  assert.deepEqual(ids(buildFindTasks({ todo, issues: [], complete: false, documentationFiles: null, site, includeSavedIssues: false }).tasks), ["lean-100", "lean-200"]);
  assert.deepEqual(ids(buildFindTasks({ todo, issues: [], complete: true, documentationFiles: [], site }).tasks), ["lean-100", "lean-200"]);
});

test("without the TODO data the issues and documentation are still listed", () => {
  const found = buildFindTasks({ todo: null, issues: openIssues, complete: true, documentationFiles: ["Physlib/Units/Basic.lean"], site });
  assert.deepEqual(ids(found.tasks), ["issue-3", "issue-2", "issue-4", "issue-5", "issue-1", "docs-Physlib/Units/Basic.lean"]);
  assert.equal(found.leanTodosAvailable, false);
});

test("a search matches every word against titles, details, sources, labels and kinds of entry", () => {
  const { tasks } = buildFindTasks({ todo, issues: openIssues, complete: true, documentationFiles: ["Physlib/Units/Basic.lean"], site });
  assert.equal(filterTaskSearch(tasks, "   "), tasks);
  assert.deepEqual(ids(filterTaskSearch(tasks, "GOOD first issue")), ["issue-3"]);
  assert.deepEqual(ids(filterTaskSearch(tasks, "#4")), ["issue-4"]);
  assert.deepEqual(ids(filterTaskSearch(tasks, "informal lemma")), ["issue-4"]);
  assert.deepEqual(ids(filterTaskSearch(tasks, "200")), ["issue-4"]);
  assert.deepEqual(ids(filterTaskSearch(tasks, "units docstring")), ["docs-Physlib/Units/Basic.lean"]);
  assert.deepEqual(ids(filterTaskSearch(tasks, "tensors lean todo")), ["lean-100"]);
  assert.deepEqual(ids(filterTaskSearch(tasks, "nothing-like-this")), []);
});

test("a Lean TODO's address within Find a Task", () => {
  assert.equal(todoTaskPath("7748747205569346546"), "/tasks?type=todo&q=7748747205569346546#7748747205569346546");
  assert.equal(todoTaskPath("LL31.3 a"), "/tasks?type=todo&q=LL31.3%20a#LL31.3%20a");
});

test("the address says which tab, search and filters are chosen", () => {
  assert.deepEqual(readTaskFilters(""), { type: "issue", query: "", subfield: "", unassigned: false });
  assert.deepEqual(readTaskFilters("?type=todo&q=informal%20lemma&subfield=Quantum+Mechanics"), { type: "todo", query: "informal lemma", subfield: "Quantum Mechanics", unassigned: false });
  assert.deepEqual(readTaskFilters("?unassigned=1&q=good%20first%20issue"), { type: "issue", query: "good first issue", subfield: "", unassigned: true });
  assert.equal(readTaskFilters("?type=api-map").type, "api-map");
  assert.equal(readTaskFilters("?type=nonsense").type, "issue");
  assert.equal(readTaskFilters("?unassigned=true").unassigned, false);
  // A parameter given twice is ignored.
  assert.deepEqual(readTaskFilters("?type=todo&type=documentation&q=a&q=b"), { type: "issue", query: "", subfield: "", unassigned: false });
  for (const [kind] of taskKinds) assert.equal(readTaskFilters(`?type=${kind}`).type, kind);
});

test("the filters are written back into the address, without the #part", () => {
  const page = "https://physlib.io/tasks?type=todo&q=old&other=1#123";
  assert.equal(writeTaskFilters(page, { type: "issue", query: "", subfield: "", unassigned: false }), "https://physlib.io/tasks?other=1");
  assert.equal(writeTaskFilters(page, { type: "todo", query: " informal lemma ", subfield: "Relativity", unassigned: true }), "https://physlib.io/tasks?type=todo&q=informal+lemma&other=1&subfield=Relativity");
  assert.equal(writeTaskFilters("https://physlib.io/tasks", { type: "issue", query: "", subfield: "Relativity", unassigned: true }), "https://physlib.io/tasks?unassigned=1");
  const filters = { type: "documentation", query: "priority: High", subfield: "Quantum Mechanics", unassigned: false };
  assert.deepEqual(readTaskFilters(new URL(writeTaskFilters("https://physlib.io/tasks", filters)).search), filters);
});

test("a tab lists its own tasks, narrowed by search, subfield and assignment", () => {
  const { tasks } = buildFindTasks({
    todo, issues: openIssues, complete: true, site,
    documentationFiles: ["Physlib/Units/Basic.lean", "Physlib/Particles/Basic.lean", "QuantumInfo/Finite/Entropy.lean", "Physlib/Top.lean"],
  });
  const view = (filters) => taskView(tasks, { type: "issue", query: "", subfield: "", unassigned: false, ...filters });

  assert.deepEqual(ids(view({}).results), ["issue-3", "issue-2", "issue-4", "issue-5", "issue-1"]);
  assert.equal(view({}).filtered, false);
  assert.deepEqual(ids(view({ unassigned: true }).results), ["issue-3", "issue-2", "issue-4", "issue-5"]);
  assert.equal(view({ unassigned: true }).filtered, true);
  assert.deepEqual(view({ subfield: "Relativity" }).subfields, [], "the issues tab has no subfields");
  assert.equal(view({ subfield: "Relativity" }).subfield, "");
  assert.equal(view({ subfield: "Relativity" }).filtered, false);

  const todos = view({ type: "todo" });
  assert.deepEqual(ids(todos.results), ["issue-4", "lean-100"]);
  assert.deepEqual(todos.subfields, ["Relativity"]);
  assert.deepEqual(tabSubfields(tasks, "todo"), ["Relativity"]);
  // "unassigned only" belongs to the issues tab and does nothing elsewhere.
  assert.deepEqual(ids(view({ type: "todo", unassigned: true }).results), ["issue-4", "lean-100"]);
  assert.equal(view({ type: "todo", unassigned: true }).filtered, false);

  const docs = view({ type: "documentation" });
  assert.deepEqual(docs.subfields, ["Particles", "Quantum Information", "Units"]);
  assert.equal(docs.results.length, 4);
  assert.deepEqual(ids(view({ type: "documentation", subfield: "Units" }).results), ["docs-Physlib/Units/Basic.lean"]);
  assert.equal(view({ type: "documentation", subfield: "Units" }).filtered, true);
  // A subfield the tab does not have (as from an old link) is ignored.
  assert.equal(view({ type: "documentation", subfield: "Relativity" }).results.length, 4);

  // The search applies to every tab, so the tabs can say how many each would list.
  const searched = view({ type: "documentation", query: "boost" });
  assert.deepEqual(ids(searched.results), []);
  assert.equal(searched.filtered, true);
  assert.deepEqual(taskKinds.map(([kind]) => countOfKind(searched.matchingSearch, kind)), [1, 1, 0, 0]);

  assert.equal(taskSubfield(tasks.find((task) => task.id === "issue-4")), "Relativity");
  assert.equal(taskSubfield(tasks.find((task) => task.id === "issue-3")), undefined);
});
