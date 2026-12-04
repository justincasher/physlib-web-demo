// The logic of the PR Queue (/pr-tracker): reading the pull request list and the review
// report, sorting pull requests into queues, searching, sorting and paging them.

export const GITHUB_REPO = "https://github.com/leanprover-community/physlib";
export const PULLS_API = "https://api.github.com/repos/leanprover-community/physlib/pulls";
// Same report the "/reviews" Zulip bot command sends - see
// https://github.com/Alex-Zughaid/PhyslibBots (zulip-dm-bots/src/index.js)
export const REPORT_API = "https://zulip-dm-relay.alexzughaid.workers.dev/report";

export const PR_PAGE_SIZE = 10;

// ── Label tones ──────────────────────────────────────────────────────────────

// The tone for a GitHub label, from what the label says: one of "neutral", "accent",
// "warning", "success".
export function labelTone(name) {
  if (/^t-/.test(name)) return "accent"; // a physics topic
  if (/^(awaiting|blocked|wip$|rfc$)/i.test(name)) return "warning"; // held up
  if (/^(ready|reviewer-approved$)/i.test(name)) return "success"; // cleared to merge
  return "neutral";
}

// ── Reading the responses ────────────────────────────────────────────────────

function hasNumber(pr) {
  return !!pr && Number.isSafeInteger(pr.number) && pr.number > 0;
}

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function reviewerLogins(value) {
  if (!Array.isArray(value)) return undefined;
  return value.flatMap((entry) => {
    // People carry a login; requested teams carry a slug.
    const { login, slug } = entry ?? {};
    return hasText(login) ? [login] : hasText(slug) ? [slug] : [];
  });
}

// Validate the fields shown in the table and omit the rest of GitHub's REST payload.
// Throws if a pull request is not what the table expects.
export function tableRows(prs) {
  if (!Array.isArray(prs)) throw new Error("Invalid pull request list in tracker response");
  return prs.map((pr) => {
    if (!hasNumber(pr) || !hasText(pr.title) || pr.html_url !== `${GITHUB_REPO}/pull/${pr.number}` ||
        typeof pr.draft !== "boolean" || !hasText(pr.created_at) || !Number.isFinite(Date.parse(pr.created_at))) {
      throw new Error("Invalid pull request in tracker response");
    }
    if ((pr.user !== null && !hasText(pr.user?.login)) || !Array.isArray(pr.labels) ||
        !pr.labels.every((label) => label && hasText(label.name) &&
          typeof label.color === "string" && /^[0-9a-f]{6}$/i.test(label.color))) {
      throw new Error("Invalid author or labels in tracker response");
    }
    const { number, title, html_url, draft, created_at, user, labels } = pr;
    const people = reviewerLogins(pr.requested_reviewers);
    const teams = reviewerLogins(pr.requested_teams);
    // GitHub's pull request list supplies the requested reviewers; the review report's
    // `openPRs` does not, so `reviewers` is left undefined there.
    const reviewers = people && [...people, ...(teams ?? [])];
    return {
      number, title, html_url, draft, created_at,
      user: user && { login: user.login },
      labels: labels.map(({ name, color }) => ({ name, color })),
      ...(reviewers && { reviewers }),
    };
  });
}

// The review report, checked. Returns null if it is not what the page expects.
export function parseReviewReport(report) {
  try {
    if (!report || typeof report !== "object") return null;
    const activity = [
      report.unreviewedPRs, report.awaitingAuthorPRs, report.mergedRecently, report.openedRecently,
      report.mergedLast7d, report.openedLast7d, report.mergedLast30d, report.openedLast30d,
    ];
    const workloads = [report.busy, report.moderate, report.quiet];
    if (!Number.isFinite(report.busyThreshold) ||
        !activity.every((list) => Array.isArray(list) && list.every(hasNumber)) ||
        !workloads.every((group) => Array.isArray(group) && group.every(
          (entry) => Array.isArray(entry) && hasText(entry[0]) &&
            Number.isSafeInteger(entry[1]) && entry[1] >= 0,
        ))) return null;
    return { ...report, openPRs: tableRows(report.openPRs) };
  } catch {
    return null;
  }
}

// The queues the review report puts pull requests in, as lists of numbers.
export function reportQueues(report) {
  return {
    unreviewed: report.unreviewedPRs.map((pr) => pr.number),
    awaiting: report.awaitingAuthorPRs.map((pr) => pr.number),
  };
}

// The address of one page of GitHub's open pull request list.
export function pullsPageUrl(page, perPage) {
  return `${PULLS_API}?${new URLSearchParams({ state: "open", per_page: String(perPage), page: String(page) })}`;
}

// Whether GitHub's "Link" header says there is another page.
export function hasNextPage(linkHeader) {
  return !!linkHeader && linkHeader.includes('rel="next"');
}

// Whether a response status means GitHub (or the network in front of it) is refusing
// requests for now: unauthenticated calls are limited to 60 an hour per visitor.
export function isRateLimited(status) {
  return status === 403 || status === 429;
}

// When the limit lifts, from GitHub's "x-ratelimit-reset" (seconds since 1970) or
// "retry-after" (seconds from now) header. Returns a Date, or null if neither says.
export function rateLimitReset({ reset, retryAfter }, now = Date.now()) {
  const at = Number(reset);
  if (reset != null && reset !== "" && Number.isFinite(at) && at > 0) return new Date(at * 1000);
  const wait = Number(retryAfter);
  if (retryAfter != null && retryAfter !== "" && Number.isFinite(wait) && wait >= 0) return new Date(now + wait * 1000);
  return null;
}

// ── Queues ───────────────────────────────────────────────────────────────────

// "no-reviewer" ("Needs Reviewer") = ready for review and nobody has been asked to
// review it yet (matches the report's unreviewedPRs exactly when the report is
// available). "review" ("Needs Action") = a reviewer is assigned, the PR is not awaiting
// its author and is not a draft - i.e. a reviewer needs to act on it.
export const filterLabels = [
  { key: "no-reviewer", label: "Needs Reviewer", hint: "Ready for review, with no reviewer yet." },
  { key: "review", label: "Needs Action", hint: "A reviewer is assigned and the review is pending." },
  { key: "awaiting", label: "Awaiting Author", hint: "A reviewer has asked for changes." },
  { key: "draft", label: "Draft", hint: "Not ready for review yet." },
  { key: "all", label: "All", hint: "" },
];

// Used to sort PRs into queues from GitHub's own data when the review report is
// unavailable.
const awaitingAuthorLabel = /^awaiting[- ]author$/i;
const reviewClaimedLabel = /^review[- ]claimed$/i;

// The numbers of the pull requests awaiting their author and of those with no reviewer.
// Without the review report's `queues`, they are worked out from GitHub's labels and
// requested reviewers.
export function queueSets(prs, queues) {
  return {
    awaiting: new Set(
      queues
        ? queues.awaiting
        : prs.filter((p) => p.labels.some((l) => awaitingAuthorLabel.test(l.name))).map((p) => p.number),
    ),
    unreviewed: new Set(
      queues
        ? queues.unreviewed
        : prs
            .filter((p) => p.reviewers?.length === 0 && !p.labels.some((l) => reviewClaimedLabel.test(l.name)))
            .map((p) => p.number),
    ),
  };
}

export function categorize(pr, sets) {
  if (pr.draft) return "draft";
  if (sets.awaiting.has(pr.number)) return "awaiting";
  if (sets.unreviewed.has(pr.number)) return "no-reviewer";
  return "review";
}

// How many of `prs` each filter shows.
export function countByFilter(prs, sets) {
  const counts = { "no-reviewer": 0, review: 0, awaiting: 0, draft: 0, all: prs.length };
  for (const pr of prs) counts[categorize(pr, sets)] += 1;
  return counts;
}

// Open on the PRs a new reviewer can pick up, when there are any.
export function defaultFilter(counts, hasQueues) {
  return counts["no-reviewer"] > 0 ? "no-reviewer" : hasQueues ? "review" : "all";
}

// The filter a "?show=" value asks for, or the default if it names none.
export function initialFilter(show, fallback) {
  if (show === "all" || show === "none") return show;
  const chosen = new Set((show ?? "").split(","));
  const valid = filterLabels.filter(({ key }) => key !== "all" && chosen.has(key)).map(({ key }) => key);
  return valid.length === 4 ? "all" : valid.join(",") || fallback;
}

// Each status is independently selectable; All toggles the complete selection.
export function selectedFilters(filter) {
  return filter === "all" ? filterLabels.filter(({ key }) => key !== "all").map(({ key }) => key)
    : filter === "none" ? [] : filter.split(",");
}

export function toggleFilter(filter, key) {
  if (key === "all") return filter === "all" ? "none" : "all";
  const chosen = new Set(selectedFilters(filter));
  if (chosen.has(key)) chosen.delete(key);
  else chosen.add(key);
  return initialFilter([...chosen].join(","), "none");
}

export function initialPageSize(value) {
  return [10, 25, 50, 100].includes(Number(value)) ? Number(value) : PR_PAGE_SIZE;
}

// ── Search, sort and paging ──────────────────────────────────────────────────

export function searchText(pr) {
  return [
    pr.title,
    `#${pr.number}`,
    pr.user?.login ?? "",
    ...pr.labels.map((label) => label.name),
    ...(pr.reviewers ?? []),
    pr.draft ? "draft" : "",
  ].join(" ").toLowerCase();
}

export function searchWords(query) {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

// The pull requests that contain every word of the search.
export function matchingPulls(prs, query) {
  const words = searchWords(query);
  if (!words.length) return prs;
  return prs.filter((pr) => {
    const text = searchText(pr);
    return words.every((word) => text.includes(word));
  });
}

export function daysSince(dateStr, now = Date.now()) {
  return Math.floor((now - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24));
}

// How an age is written, and how much it should stand out.
export function ageLabel(days) {
  return days === 0 ? "today" : days === 1 ? "1 day" : `${days}d`;
}
export function ageTone(days) {
  return days > 30 ? "danger" : days > 14 ? "warning" : "muted";
}

// `prs` narrowed to one filter and put in order. `sort` is { key, dir } with key one of
// "title", "author", "age", "labels" and dir "asc" or "desc". The list given is left as it was.
export function visiblePulls(prs, { filter, sort, sets, now = Date.now() }) {
  const dir = sort.dir === "asc" ? 1 : -1;
  return prs
    .filter((pr) => selectedFilters(filter).includes(categorize(pr, sets)))
    .sort((a, b) => {
      if (sort.key === "title") return dir * a.title.localeCompare(b.title);
      if (sort.key === "author") return dir * (a.user?.login ?? "").localeCompare(b.user?.login ?? "");
      if (sort.key === "age") return dir * (daysSince(a.created_at, now) - daysSince(b.created_at, now));
      return dir * a.labels.map((l) => l.name).join().localeCompare(b.labels.map((l) => l.name).join());
    });
}

// Choosing the column already sorted by reverses it; choosing another starts ascending.
export function nextSort(previous, key) {
  return previous.key === key ? { key, dir: previous.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" };
}

// One page of a list. `chosen` is the page asked for (1-based); a page past the end
// falls back to the last.
export function pageOf(items, chosen = 1, pageSize = PR_PAGE_SIZE) {
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(Math.max(1, chosen), pageCount);
  return { page, pageCount, items: items.slice((page - 1) * pageSize, page * pageSize) };
}

// The "?show=…&q=…" part of the address for a view: the default filter and an empty
// search are left out. `search` is the current query string, whose other parameters are kept.
export function viewSearch(search, { filter, query, fallback, pageSize }) {
  const params = new URLSearchParams(search);
  if (filter === fallback) params.delete("show");
  else params.set("show", filter);
  if (query.trim()) params.set("q", query.trim());
  else params.delete("q");
  if (pageSize != null) {
    if (pageSize === PR_PAGE_SIZE) params.delete("size");
    else params.set("size", String(pageSize));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

// ── The reviewer summary ─────────────────────────────────────────────────────

// The reviewer groups of the report, busiest first.
export function workloadGroups(report) {
  return [
    { label: `Busy (≥${report.busyThreshold})`, tone: "danger", entries: report.busy },
    { label: "Moderate", tone: "warning", entries: report.moderate },
    { label: "Quiet", tone: "accent", entries: report.quiet },
  ];
}

// Pull requests opened and merged over the report's three time frames.
export function activityWindows(report) {
  return [
    { label: "Last 24h", opened: report.openedRecently.length, merged: report.mergedRecently.length },
    { label: "Last 7 days", opened: report.openedLast7d.length, merged: report.mergedLast7d.length },
    { label: "Last 30 days", opened: report.openedLast30d.length, merged: report.mergedLast30d.length },
  ];
}

// Approximates whether the open-PR backlog is growing or shrinking over a window, from
// the opened and merged counts.
export function netTrend(opened, merged) {
  const net = opened - merged;
  if (net === 0) return { tone: "muted", text: "→ 0" };
  return net > 0 ? { tone: "danger", text: `▲ +${net}` } : { tone: "success", text: `▼ ${net}` };
}
