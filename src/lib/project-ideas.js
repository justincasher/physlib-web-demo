// Project ideas are generated, never written by hand. An idea is a physics topic whose
// API map still has claims that are not formalized: the map says what the topic should
// contain, and the unformalized claims are the project. The topics come from
// src/data/APIMap.json; the labeled issues are read from GitHub when the page is opened.
import { site } from "./site.js";

// Smaller directories are usually part of a neighbouring topic.
export const MIN_LEAN_FILES = 5;

const projectLabel = /^project[- ]ideas?$/i;
const libraryRepository = new URL(site.github).pathname.slice(1);

function areaOf(path) {
  const [library, subject] = path.split("/");
  const name = library === "QuantumInfo" ? "Quantum Information" : subject ?? library;
  return name.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
}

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

function firstSentence(text) {
  const plain = textPreview(text, 400);
  const end = plain.search(/[.!?](\s|$)/);
  return end === -1 ? plain : plain.slice(0, end + 1);
}

// The topics with claims left, in three groups by how many are left, and the parts of
// the library that have Lean files and no API map.
//   groups        [{ key, label, total, ideas: [{ path, title, area, summary, claims, formalized }] }]
//   total         every topic with claims left
//   roadmapCount  every API map
//   unmapped      [{ path, title, area, leanFiles }]
export async function getTopicIdeas() {
  const { default: apiMap } = await import("../data/APIMap.json");

  const ideas = apiMap.nodes
    .map((node) => ({
      path: node.path,
      title: node.title,
      area: areaOf(node.path),
      summary: firstSentence(node.abstract),
      claims: node.requirements.length,
      formalized: node.requirements.filter((requirement) => requirement.done).length,
    }))
    .filter((idea) => idea.claims > idea.formalized)
    // Nearest to finished first, so the easiest projects lead each group.
    .sort((a, b) => a.claims - a.formalized - (b.claims - b.formalized) || a.title.localeCompare(b.title));

  const left = (idea) => idea.claims - idea.formalized;
  const pick = (key, label, matches) => ({ key, label, total: matches.length, ideas: matches });
  const groups = [
    pick("small", "1 to 3 claims left", ideas.filter((idea) => left(idea) <= 3)),
    pick("medium", "4 to 9 claims left", ideas.filter((idea) => left(idea) > 3 && left(idea) < 10)),
    // The biggest gaps first, so topics with nothing formalized yet lead.
    pick("large", "10 or more claims left", ideas.filter((idea) => left(idea) >= 10).reverse()),
  ];

  // Areas with Lean files that no API map covers: neither the directory, a parent nor a
  // child has one. Support code is left out, as it is not a physics topic. Only the
  // outermost such directory of each area is listed.
  const mapped = apiMap.directories.filter((directory) => directory.hasApiMap).map((directory) => directory.path);
  const within = (inner, outer) => inner === outer || inner.startsWith(`${outer}/`);
  const candidates = apiMap.directories.filter(
    ({ path, hasApiMap, leanFiles }) =>
      !hasApiMap &&
      leanFiles >= MIN_LEAN_FILES &&
      (path === "QuantumInfo" || path.startsWith("Physlib/")) &&
      !/(^|\/)(Meta|Mathematics)(\/|$)/.test(path) &&
      !mapped.some((map) => within(path, map) || within(map, path)),
  );
  const unmapped = candidates
    .filter(({ path }) => !candidates.some((other) => other.path !== path && within(path, other.path)))
    .map(({ path, leanFiles }) => ({
      path,
      title: (path.split("/").pop() ?? path).replace(/([a-z0-9])([A-Z])/g, "$1 $2"),
      area: areaOf(path),
      leanFiles,
    }))
    .sort((a, b) => b.leanFiles - a.leanFiles);

  return {
    groups: groups.filter((group) => group.ideas.length > 0),
    unmapped,
    total: ideas.length,
    roadmapCount: apiMap.nodes.length,
  };
}

const llmNotice = /^>.*Found by a local LLM/i;

// Issues filed by the documentation-mistake finder all open with the same warning block,
// a rule and a "Summary" heading. Drop those so the preview shows what the issue is about.
function issueBody(body) {
  const lines = (body ?? "").split(/\r?\n/);
  if (!llmNotice.test(lines.find((line) => line.trim()) ?? "")) return body ?? "";
  let start = 0;
  while (start < lines.length && /^\s*(>.*|-{3,}|#{1,6}\s*Summary)?\s*$/i.test(lines[start])) start++;
  return lines.slice(start).join("\n");
}

// The address the open issues are read from, a page at a time.
export const issuesUrl = `https://api.github.com/repos/${libraryRepository}/issues`;

// The library's open issues, read from GitHub in the browser.
//   proposed          issues a maintainer has marked with the project-idea label: [{ id, title, detail, href }]
//   goodFirstIssues   how many open issues have the "good first issue" label
//   complete          false when GitHub could not be read to the end
export async function getIssueIdeas() {
  const issues = new Map();
  let complete = false;
  for (let page = 1; page <= 10; page++) {
    try {
      const query = new URLSearchParams({ state: "open", sort: "created", direction: "desc", per_page: "100", page: String(page) });
      const response = await fetch(`${issuesUrl}?${query}`, {
        headers: { Accept: "application/vnd.github+json" },
        signal: AbortSignal.timeout(5_000),
      });
      if (!response.ok) break;
      const rows = await response.json();
      if (!Array.isArray(rows)) break;
      // Pull requests come back in the same list; they are not issues.
      for (const issue of rows) if (issue && !("pull_request" in issue) && typeof issue.title === "string") issues.set(issue.number, issue);
      if (!response.headers.get("link")?.includes('rel="next"')) {
        complete = true;
        break;
      }
    } catch {
      break;
    }
  }

  const tasks = [...issues.values()].map((issue) => {
    const labels = (issue.labels ?? []).map((label) => label.name);
    return {
      id: `issue-${issue.number}`,
      title: issue.title,
      detail: textPreview(issueBody(issue.body), 220) || labels.join(", "),
      href: `https://github.com/${libraryRepository}/issues/${issue.number}`,
      labels,
      // Unassigned good first issues lead, then help wanted, then the rest; assigned issues come last.
      priority: (issue.assignees ?? []).length !== 0 ? 3
        : labels.some((label) => /^good first issue$/i.test(label)) ? 0
        : labels.some((label) => /^help[- ]wanted$/i.test(label)) ? 1
        : 2,
    };
  }).sort((a, b) => a.priority - b.priority);

  return {
    proposed: tasks.filter((task) => task.labels.some((label) => projectLabel.test(label))),
    goodFirstIssues: tasks.filter((task) => task.labels.some((label) => /^good first issue$/i.test(label))).length,
    complete,
  };
}
