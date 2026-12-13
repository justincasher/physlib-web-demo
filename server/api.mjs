// The two JSON endpoints of physlib.io that other programs read, served on the
// physlib-web server behind Caddy (see README, Deployment). The Physlib Arena
// (physlib-community/PhyslibFrontier-meta, Arena/backend) reads both.
//
//   GET /api/tasks       Find a Task's list, filtered and paged. Parameters, each at most once:
//                          q           words to match in titles, summaries, labels, Lean details
//                          kind        issue | todo | documentation | api-map
//                          repository  library | website (omit for both)
//                          label       an exact GitHub issue label, ignoring case
//                          unassigned  true | false: only issues with no assignee
//                          limit       1 to 100 (default 20)     offset   0 or more (default 0)
//                        Answers { tasks, total, limit, offset, nextOffset, sources }.
//   GET /api/api-map     The API maps: the tree only, or everything with ?view=articles.
//
// It is the same as the previous site's /api/tasks and /api/api-map (kernel-science/
// physlib-website, web2/src/app/api), built from this site's own task rules
// (src/features/tasks) and data (src/data). GitHub is read without a token, so open issues
// are kept for a quarter of an hour; set GITHUB_TOKEN to read it more often.
//
//   node server/api.mjs        listens on 127.0.0.1:8787 (PORT and HOST change that)
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  buildFindTasks, documentationFilesUrl, isGitHubIssue, issuePriority, issueTask,
  parseDocumentationFiles, repositoryOf, textPreview,
} from "../src/features/tasks/findTasks.js";
import { filterTaskSearch } from "../src/features/tasks/taskSearch.js";
import { readTodo } from "../src/features/tasks/todo.js";
import { site } from "../src/site/site.js";

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "127.0.0.1";
const KEEP_FOR = (process.env.GITHUB_TOKEN ? 5 : 15) * 60 * 1000;
const data = (file) => JSON.parse(readFileSync(resolve(import.meta.dirname, "../src/data", file), "utf8"));

const todo = readTodo(data("TODO.json"), data("TODOTags.json"));
const apiMap = data("APIMap.json");
const apiMapTree = {
  ...apiMap,
  directories: [],
  nodes: apiMap.nodes.map((node) => ({ ...node, abstract: "", content: [], leanReferences: [], references: [] })),
};
const libraryRepository = repositoryOf(site.github);
const websiteRepository = repositoryOf(site.websiteRepo);

// ─── Reading GitHub, kept for KEEP_FOR ────────────────────────────────────────

const kept = new Map(); // key -> { at, value } or { reading }

function remember(key, read) {
  const entry = kept.get(key);
  if (entry?.reading) return entry.reading;
  if (entry && Date.now() - entry.at < KEEP_FOR) return Promise.resolve(entry.value);
  const reading = read().then((value) => {
    // An incomplete answer is not kept for long, so the next request tries again.
    kept.set(key, { at: value?.complete === false ? Date.now() - KEEP_FOR + 60_000 : Date.now(), value });
    return value;
  }, () => {
    kept.delete(key);
    return null;
  });
  kept.set(key, { ...entry, reading });
  return reading;
}

const githubHeaders = {
  Accept: "application/vnd.github+json",
  "User-Agent": "physlib-web-api",
  ...(process.env.GITHUB_TOKEN && { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }),
};

// { issues, complete }: a repository's open issues, newest first.
const openIssues = (repository) => remember(`issues:${repository}`, async () => {
  const issues = new Map();
  for (let page = 1; page <= 10; page++) {
    const query = new URLSearchParams({ state: "open", sort: "created", direction: "desc", per_page: "100", page: String(page) });
    let response;
    try {
      response = await fetch(`https://api.github.com/repos/${repository}/issues?${query}`, {
        headers: githubHeaders, signal: AbortSignal.timeout(10_000),
      });
    } catch {
      break;
    }
    if (!response.ok) break;
    const rows = await response.json();
    if (!Array.isArray(rows)) break;
    for (const issue of rows.filter((row) => !row.pull_request && isGitHubIssue(row))) issues.set(issue.number, issue);
    if (!response.headers.get("link")?.includes('rel="next"')) return { issues: [...issues.values()], complete: true };
  }
  return { issues: [...issues.values()], complete: false };
});

// The Lean files without a module docstring, or null.
const documentationFiles = () => remember("documentation", async () => {
  const response = await fetch(documentationFilesUrl(libraryRepository), { signal: AbortSignal.timeout(10_000) });
  return response.ok ? parseDocumentationFiles(await response.text()) : null;
});

// ─── /api/tasks ───────────────────────────────────────────────────────────────

class QueryError extends Error {}

const kinds = new Set(["issue", "todo", "documentation", "api-map"]);
const repositories = new Set(["library", "website"]);

function parseQuery(params) {
  const seen = new Set();
  for (const key of params.keys()) {
    if (seen.has(key)) throw new QueryError(`Pass ${key} only once.`);
    seen.add(key);
  }
  const unknown = [...seen].filter((key) => !["q", "kind", "repository", "label", "unassigned", "limit", "offset"].includes(key));
  if (unknown.length) throw new QueryError(`Unknown parameter: ${unknown.join(", ")}.`);
  const get = (key) => params.get(key) ?? undefined;
  const number = (key, low, high, fallback) => {
    const value = get(key);
    if (value === undefined) return fallback;
    if (!/^\d+$/.test(value) || Number(value) < low || Number(value) > high) {
      throw new QueryError(`${key}: a whole number from ${low}${Number.isFinite(high) ? ` to ${high}` : ""}.`);
    }
    return Number(value);
  };
  const q = (get("q") ?? "").trim();
  if (q.length > 200) throw new QueryError("q: at most 200 characters.");
  const kind = get("kind");
  if (kind !== undefined && !kinds.has(kind)) throw new QueryError("kind: issue, todo, documentation or api-map.");
  const repository = get("repository");
  if (repository !== undefined && !repositories.has(repository)) throw new QueryError("repository: library or website.");
  const label = get("label")?.trim();
  if (label !== undefined && (label.length < 1 || label.length > 100)) throw new QueryError("label: 1 to 100 characters.");
  const unassigned = get("unassigned");
  if (unassigned !== undefined && unassigned !== "true" && unassigned !== "false") throw new QueryError("unassigned: true or false.");
  return {
    q, kind, repository, label, unassigned: unassigned === "true",
    limit: number("limit", 1, 100, 20), offset: number("offset", 0, Infinity, 0),
  };
}

function taskRecord(task) {
  const item = task.todoItem;
  return {
    id: task.id,
    title: task.title,
    summary: item ? textPreview(item.content, 220) : task.detail,
    kinds: task.kinds,
    repository: task.repository,
    source: task.source,
    url: task.href,
    labels: task.labels,
    assignees: task.assignees,
    nextStep: task.nextStep,
    unreviewed: task.unreviewed,
    todo: item ? { tag: item.tag, file: item.file.replaceAll(".", "/") + ".lean", line: item.line, url: item.githubLink } : undefined,
  };
}

async function searchTasks({ q, kind, repository, label, unassigned, limit, offset }) {
  const wantLibrary = repository !== "website";
  const wantWebsite = repository !== "library" && kind !== "todo" && kind !== "documentation";
  const [libraryIssues, files, websiteIssues] = await Promise.all([
    wantLibrary ? openIssues(libraryRepository) : null,
    wantLibrary ? documentationFiles() : null,
    wantWebsite ? openIssues(websiteRepository) : null,
  ]);
  const library = wantLibrary ? buildFindTasks({
    todo,
    issues: libraryIssues?.issues ?? [],
    complete: libraryIssues?.complete ?? false,
    documentationFiles: files ?? null,
    site,
    includeSavedIssues: false,
  }) : null;
  const website = wantWebsite ? {
    tasks: (websiteIssues?.issues ?? []).map((issue) => issueTask(websiteRepository, issue, undefined, site)),
    complete: websiteIssues?.complete ?? false,
  } : null;

  const requestedLabel = label?.toLowerCase();
  const results = filterTaskSearch([...(library?.tasks ?? []), ...(website?.tasks ?? [])], q).filter((task) =>
    (!kind || task.kinds.includes(kind)) &&
    (!requestedLabel || task.labels?.some((name) => name.toLowerCase() === requestedLabel)) &&
    (!unassigned || task.assignees?.length === 0),
  ).sort((a, b) => issuePriority(a) - issuePriority(b));

  return {
    tasks: results.slice(offset, offset + limit).map(taskRecord),
    total: results.length,
    limit,
    offset,
    nextOffset: offset + limit < results.length ? offset + limit : null,
    sources: {
      ...(library && {
        libraryIssues: library.issuesAvailable,
        leanTodos: library.leanTodosAvailable,
        documentation: library.documentationAvailable,
      }),
      ...(website && { websiteIssues: website.complete }),
    },
  };
}

// ─── The server ───────────────────────────────────────────────────────────────

function send(response, status, body, maxAge = 0) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": maxAge ? `public, max-age=${maxAge}` : "no-store",
    "Access-Control-Allow-Origin": "*",
  });
  response.end(JSON.stringify(body));
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");
  if (request.method !== "GET" && request.method !== "HEAD") return send(response, 405, { error: "Use GET." });
  try {
    if (url.pathname === "/api/tasks") return send(response, 200, await searchTasks(parseQuery(url.searchParams)), 60);
    if (url.pathname === "/api/api-map") {
      return send(response, 200, url.searchParams.get("view") === "articles" ? apiMap : apiMapTree, 300);
    }
    return send(response, 404, { error: "Not found." });
  } catch (error) {
    if (error instanceof QueryError) return send(response, 400, { error: error.message });
    console.error(error);
    return send(response, 500, { error: "Something went wrong." });
  }
});

server.listen(PORT, HOST, () => console.log(`physlib-web api on http://${HOST}:${PORT}`));
