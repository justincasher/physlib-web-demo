// The rules of Find a Task (/tasks): where the tasks come from, how they are put together
// and ordered, and how the tab, search and filters are written in the address.
//
// A task is
//   { id, repository, title, detail, href, kinds, source, keywords?, todoItem?, labels?,
//     assignees?, nextStep?, subfield?, unreviewed? }
// where `kinds` holds any of "issue", "todo", "documentation" and "api-map", `todoItem`
// is the entry of the TODO list behind it (see src/lib/todo.js), and `unreviewed` is set
// when the issue body says an LLM filed it and no person has checked it.
//
// Functions that build addresses take `site`, the map in src/lib/site.js:
//   { github, websiteRepo, origin }
import { filterTaskSearch } from "./task-search.js";
import { todoSubfield } from "./todo.js";

// The tabs, in order: [kind, label].
export const taskKinds = [
  ["issue", "GitHub Issues"],
  ["todo", "Lean TODOs"],
  ["documentation", "Documentation"],
  ["api-map", "API Maps"],
];

export const PAGE_SIZE = 25;

// The file in the library that lists the Lean files still without a module docstring.
export const documentationExemptions = "scripts/lint/exemptions/module_doc_no_lint.txt";

// "owner/name" for a repository's address on GitHub.
export const repositoryOf = (url) => new URL(url).pathname.slice(1);

// The start of a piece of Markdown as plain text, cut at a word near `limit` characters.
export function textPreview(text, limit) {
  const plainText = text
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, "")
    .replace(/\[([^\]\n]+)\]\(https?:\/\/[^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/`+/g, "")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  if (plainText.length <= limit) return plainText;
  const cut = plainText.slice(0, limit);
  const space = cut.lastIndexOf(" ");
  return `${space > limit / 2 ? cut.slice(0, space) : cut}…`;
}

const llmNotice = /^>.*Found by a local LLM/i;

// Issues filed by the documentation-mistake finder all open with the same warning block,
// a rule and a "Summary" heading. Drop those so the preview shows what the issue is
// about; the warning is kept as `unreviewed`.
export function issueBody(body) {
  const lines = (body ?? "").split(/\r?\n/);
  const unreviewed = llmNotice.test(lines.find((line) => line.trim()) ?? "");
  if (!unreviewed) return { text: body ?? "", unreviewed };
  let start = 0;
  while (start < lines.length && /^\s*(>.*|-{3,}|#{1,6}\s*Summary)?\s*$/i.test(lines[start])) start++;
  return { text: lines.slice(start).join("\n"), unreviewed };
}

const isPullRequest = (row) => Boolean(row) && typeof row === "object" && "pull_request" in row;

// Whether a row of GitHub's issue list is an issue this page can show. Pull requests come
// back in the same list; they are not issues.
export function isGitHubIssue(value) {
  if (!value || typeof value !== "object" || "pull_request" in value) return false;
  return Number.isSafeInteger(value.number) && value.number > 0 &&
    typeof value.title === "string" && value.title.trim().length > 0 &&
    (typeof value.body === "string" || value.body === null) &&
    Array.isArray(value.labels) && value.labels.every((label) => typeof label?.name === "string") &&
    Array.isArray(value.assignees) && value.assignees.every((assignee) => typeof assignee?.login === "string");
}

// GitHub allows a visitor without an account 60 requests an hour, so a complete list is
// kept for the rest of the browser session and reused for a quarter of an hour.
const KEEP_FOR = 15 * 60 * 1000;
const storageKey = (repository) => `physlib-open-issues:${repository}`;

function savedIssues(repository) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey(repository)));
    if (saved && Date.now() - saved.at < KEEP_FOR && Array.isArray(saved.issues) && saved.issues.every(isGitHubIssue)) return saved.issues;
  } catch {
    // Nothing usable was kept.
  }
  return null;
}

function saveIssues(repository, issues) {
  try {
    // Only what the page reads is kept.
    const rows = issues.map(({ number, title, body, labels, assignees }) => ({
      number, title, body,
      labels: labels.map(({ name }) => ({ name })),
      assignees: assignees.map(({ login }) => ({ login })),
    }));
    sessionStorage.setItem(storageKey(repository), JSON.stringify({ at: Date.now(), issues: rows }));
  } catch {
    // Storage is full or switched off; the list is read again next time.
  }
}

async function readOpenIssues(repository) {
  const kept = savedIssues(repository);
  if (kept) return { issues: kept, complete: true };

  const issues = new Map();
  for (let page = 1; page <= 10; page++) {
    try {
      const query = new URLSearchParams({ state: "open", sort: "created", direction: "desc", per_page: "100", page: String(page) });
      const response = await fetch(`https://api.github.com/repos/${repository}/issues?${query}`, {
        headers: { Accept: "application/vnd.github+json" },
        signal: AbortSignal.timeout(5_000),
      });
      if (!response.ok) break;
      const rows = await response.json();
      if (!Array.isArray(rows) || !rows.every((row) => isGitHubIssue(row) || isPullRequest(row))) break;
      for (const issue of rows.filter(isGitHubIssue)) issues.set(issue.number, issue);
      if (!response.headers.get("link")?.includes('rel="next"')) {
        const all = [...issues.values()];
        saveIssues(repository, all);
        return { issues: all, complete: true };
      }
    } catch {
      break;
    }
  }
  return { issues: [...issues.values()], complete: false };
}

const reading = new Map();

// A repository's open issues, read from GitHub in the browser, newest first:
//   { issues, complete }   `complete` is false when GitHub could not be read to the end
// (it refused, limited the visitor's requests, or took too long). Never rejects.
export function getOpenIssues(repository) {
  if (!reading.has(repository)) {
    const read = readOpenIssues(repository).finally(() => reading.delete(repository));
    reading.set(repository, read);
  }
  return reading.get(repository);
}

// The Lean files named in the text of the exemptions file, sorted and without repeats,
// or null when a line is not the path of a Lean file.
export function parseDocumentationFiles(text) {
  const files = text.split("\n").map((line) => line.trim()).filter(Boolean);
  if (files.some((path) => !path.endsWith(".lean") || path.split("/").some(
    (part) => !part || part === "." || part === "..",
  ))) return null;
  return [...new Set(files)].sort();
}

export const documentationFilesUrl = (repository) =>
  `https://raw.githubusercontent.com/${repository}/master/${documentationExemptions}`;

// The Lean files that still need a module docstring, read from the library on GitHub, or
// null when the list could not be read. Never rejects.
export async function getDocumentationFiles(repository) {
  try {
    const response = await fetch(documentationFilesUrl(repository), { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) return null;
    return parseDocumentationFiles(await response.text());
  } catch {
    return null;
  }
}

function todoKeywords(item) {
  return [item.category, item.file, item.name, item.tag, item.legacyTag, item.content].join(" ");
}

export function leanTask(item, site) {
  return {
    id: `lean-${item.tag}`,
    repository: repositoryOf(site.github),
    title: textPreview(item.content, 160) || item.name,
    detail: item.file,
    href: item.githubLink,
    kinds: ["todo"],
    source: "Lean TODO",
    keywords: todoKeywords(item),
    todoItem: item,
  };
}

// The subfield a file of the library belongs to, from its path.
export function subfieldFromPath(path) {
  const [library, subject] = path.split("/");
  if (library === "QuantumInfo") return "Quantum Information";
  if ((library === "Physlib" || library === "PhyslibAlpha") && subject && !subject.includes(".")) {
    return subject.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  }
}

// An issue suggesting an edit to an API map records the map's file in a comment.
export function apiMapSubfield(body) {
  const record = body?.match(/<!--\s*api-map-edit\r?\n([^\r\n]+)\r?\n-->/)?.[1];
  if (!record) return;
  try {
    const meta = JSON.parse(record);
    if (meta?.format === "api-map-edit" && typeof meta.file === "string" && meta.file.endsWith("/API-map.md")) {
      return subfieldFromPath(meta.file);
    }
  } catch {
    // A malformed suggestion does not establish a subfield.
  }
}

export function documentationTask(path, site) {
  return {
    id: `docs-${path}`,
    repository: repositoryOf(site.github),
    title: path.replace(/\.lean$/, "").split("/").slice(-2).join(" / "),
    detail: path,
    href: `${site.github}/blob/master/${path.split("/").map(encodeURIComponent).join("/")}`,
    kinds: ["documentation"],
    source: "Needs a module docstring",
    subfield: subfieldFromPath(path),
  };
}

// The tabs an issue is listed under.
export function issueKinds(title, labels, isTodo) {
  const kinds = ["issue"];
  if (isTodo) kinds.push("todo");
  const wikiTitle = /\b(?:wiki[\s-]+articles?|api[\s-]+maps?)\b/i;
  const wikiLabel = /^(?:wiki(?:[\s-]+articles?)?|api(?:[\s-]+maps?)?)$/i;
  if (wikiTitle.test(title) || labels.some((label) => wikiLabel.test(label))) {
    kinds.push("api-map");
  }
  return kinds;
}

// The task for an open issue of `repository` ("owner/name"). `linkedTodo` is the entry
// of the TODO list the issue was opened for, when there is one.
export function issueTask(repository, issue, linkedTodo, site) {
  const libraryRepository = repositoryOf(site.github);
  const labels = issue.labels.map(({ name }) => name);
  const subfield = apiMapSubfield(issue.body);
  const { text, unreviewed } = issueBody(issue.body);
  const href = `https://github.com/${repository}/issues/${issue.number}`;
  const guideUrl = repository === libraryRepository
    ? `${site.origin}/getting-started#first-contribution`
    : `${site.websiteRepo}/tree/main/web2`;
  return {
    id: repository === libraryRepository ? `issue-${issue.number}` : `website-issue-${issue.number}`,
    repository,
    title: issue.title,
    detail: linkedTodo?.file || textPreview(text, 220) || labels.join(", "),
    href,
    kinds: issueKinds(issue.title, labels, Boolean(linkedTodo)),
    source: `GitHub #${issue.number}`,
    keywords: [labels.join(" "), linkedTodo && todoKeywords(linkedTodo)].filter(Boolean).join(" "),
    todoItem: linkedTodo,
    labels,
    assignees: issue.assignees.map(({ login }) => login),
    nextStep: issue.assignees.length === 0 ? {
      action: "volunteer_on_github",
      discussionUrl: href,
      guideUrl,
      agentBrief: [
        `${repository}#${issue.number} — ${issue.title}`,
        href,
        "Check the current assignees and recent comments. If this work is available, help me draft a comment describing the part I would like to take on.",
        `Contribution guide: ${guideUrl}`,
      ].join("\n\n"),
    } : undefined,
    subfield,
    unreviewed: unreviewed || undefined,
  };
}

// Unassigned good first issues lead, then help wanted, then the other unassigned issues;
// assigned issues come after them, and tasks that are not issues last.
export function issuePriority(task) {
  if (!task.kinds.includes("issue")) return 4;
  if (task.assignees?.length !== 0) return 3;
  if (task.labels?.some((label) => /^good first issue$/i.test(label))) return 0;
  if (task.labels?.some((label) => /^help[- ]wanted$/i.test(label))) return 1;
  return 2;
}

// Every task, from what could be read:
//   todo                 the TODO data (src/lib/todo.js's readTodo), or null when it is unavailable
//   issues, complete     the library's open issues (getOpenIssues)
//   documentationFiles   the files needing a module docstring, or null when unavailable
//   includeSavedIssues   when the issues are incomplete, add the issues saved in the TODO data
// An issue opened for a Lean TODO (its body carries "<!-- physlib-todo-tag: <tag> -->") is
// shown as that TODO with the issue attached, and the TODO is not listed a second time.
export function buildFindTasks({ todo, issues, complete, documentationFiles, site, includeSavedIssues = true }) {
  const libraryRepository = repositoryOf(site.github);

  const leanTodos = new Map();
  for (const item of todo?.TODOItem ?? []) {
    if (!item.isGitHubIssue) leanTodos.set(item.tag, item);
  }

  const linkedTags = new Set();
  const issueTasks = new Map();
  for (const issue of issues) {
    const linkedTag = issue.body?.match(/<!--\s*physlib-todo-tag:\s*(\d+)\s*-->/)?.[1];
    const linkedTodo = linkedTag ? leanTodos.get(linkedTag) : undefined;
    if (linkedTodo) linkedTags.add(linkedTodo.tag);
    const task = issueTask(libraryRepository, issue, linkedTodo, site);
    issueTasks.set(task.id, task);
  }

  if (includeSavedIssues && !complete) {
    for (const item of todo?.TODOItem ?? []) {
      const number = item.githubLink.startsWith(`${site.github}/issues/`)
        ? item.githubLink.match(/\/issues\/(\d+)$/)?.[1]
        : undefined;
      if (!item.isGitHubIssue || !number || issueTasks.has(`issue-${number}`)) continue;
      issueTasks.set(`issue-${number}`, {
        id: `issue-${number}`,
        repository: libraryRepository,
        title: item.name,
        detail: textPreview(item.content, 220),
        href: item.githubLink,
        kinds: issueKinds(item.name, [], false),
        source: `Saved GitHub #${number}`,
      });
    }
  }

  const tasks = [
    ...[...issueTasks.values()].sort((a, b) => issuePriority(a) - issuePriority(b)),
    ...[...leanTodos.values()].filter((item) => !linkedTags.has(item.tag)).map((item) => leanTask(item, site)),
    ...(documentationFiles ?? []).map((path) => documentationTask(path, site)),
  ];

  return {
    tasks,
    issuesAvailable: complete,
    documentationAvailable: documentationFiles !== null,
    leanTodosAvailable: todo !== null,
  };
}

// ─── What the page shows ──────────────────────────────────────────────────

// The address of a Lean TODO within Find a Task: its tab, a search for its tag, and its row.
export function todoTaskPath(tag) {
  const encoded = encodeURIComponent(tag);
  return `/tasks?type=todo&q=${encoded}#${encoded}`;
}

export function taskSubfield(task) {
  return task.todoItem ? todoSubfield(task.todoItem) : task.subfield;
}

// The subfields offered on a tab, in alphabetical order. The issues tab has none.
export function tabSubfields(tasks, type) {
  if (type === "issue") return [];
  return Array.from(new Set(
    tasks.filter((task) => task.kinds.includes(type)).map(taskSubfield).filter(Boolean),
  )).sort((a, b) => a.localeCompare(b, "en"));
}

// What the part of the address after "?" selects:
//   type        the tab ("issue" unless ?type= names another)
//   query       ?q=
//   subfield    ?subfield=
//   unassigned  ?unassigned=1
// A parameter given more than once is ignored.
export function readTaskFilters(search) {
  const params = new URLSearchParams(search);
  const one = (name) => (params.getAll(name).length === 1 ? params.get(name) : undefined);
  return {
    type: taskKinds.find(([key]) => key === one("type"))?.[0] ?? "issue",
    query: one("q") ?? "",
    subfield: one("subfield") ?? "",
    unassigned: one("unassigned") === "1",
  };
}

// The page's address with the filters written into it, and no "#part". Other parameters
// are kept.
export function writeTaskFilters(href, { type, query, subfield, unassigned }) {
  const url = new URL(href);
  url.hash = "";
  if (type === "issue") url.searchParams.delete("type");
  else url.searchParams.set("type", type);
  if (query.trim()) url.searchParams.set("q", query.trim());
  else url.searchParams.delete("q");
  if (subfield && type !== "issue") url.searchParams.set("subfield", subfield);
  else url.searchParams.delete("subfield");
  if (unassigned && type === "issue") url.searchParams.set("unassigned", "1");
  else url.searchParams.delete("unassigned");
  return url.toString();
}

// What a tab lists.
//   matchingSearch   the tasks matching the search, on any tab (the tabs' counts come from it)
//   subfields        the subfields the tab offers
//   subfield         the chosen one, or "" when the tab does not have it (as from an old link)
//   results          the tasks to list
//   filtered         whether a search or filter is narrowing the list
export function taskView(tasks, { type, query, subfield: chosenSubfield, unassigned }) {
  const subfields = tabSubfields(tasks, type);
  const subfield = subfields.includes(chosenSubfield) ? chosenSubfield : "";
  const matchingSearch = filterTaskSearch(tasks, query);
  const results = matchingSearch.filter((task) => {
    if (!task.kinds.includes(type)) return false;
    if (subfield && subfield !== taskSubfield(task)) return false;
    return type !== "issue" || !unassigned || task.assignees?.length === 0;
  });
  const filtered = query.trim().length > 0 || subfield !== "" || (type === "issue" && unassigned);
  return { matchingSearch, subfields, subfield, results, filtered };
}

export const countOfKind = (tasks, kind) => tasks.filter((task) => task.kinds.includes(kind)).length;
