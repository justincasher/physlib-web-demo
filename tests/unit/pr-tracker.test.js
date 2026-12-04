import test from "node:test";
import assert from "node:assert/strict";
import {
  GITHUB_REPO, PR_PAGE_SIZE, labelTone, tableRows, parseReviewReport, reportQueues, pullsPageUrl, hasNextPage,
  isRateLimited, rateLimitReset, filterLabels, queueSets, categorize, countByFilter, defaultFilter, initialFilter,
  searchText, matchingPulls, daysSince, ageLabel, ageTone, visiblePulls, nextSort, pageOf, viewSearch,
  workloadGroups, activityWindows, netTrend,
} from "../../src/lib/pr-tracker.js";

const DAY = 24 * 60 * 60 * 1000;
const now = Date.parse("2026-06-30T12:00:00Z");
const daysAgo = (days) => new Date(now - days * DAY).toISOString();

// A pull request as GitHub's API sends it, with fields the table does not use.
const raw = (number, fields = {}) => ({
  number,
  title: `Pull request ${number}`,
  html_url: `${GITHUB_REPO}/pull/${number}`,
  draft: false,
  created_at: daysAgo(number),
  user: { login: `author${number}`, id: number },
  labels: [],
  requested_reviewers: [],
  requested_teams: [],
  body: "not shown",
  ...fields,
});
const label = (name) => ({ name, color: "ededed", id: 1 });
const numbers = (list) => list.map((pr) => pr.number);

const pulls = tableRows([
  raw(1, { title: "Zeeman effect", labels: [label("t-quantum-mechanics")] }),
  raw(2, { title: "add Maxwell lemmas", requested_reviewers: [{ login: "alice" }], requested_teams: [{ slug: "maintainers" }] }),
  raw(3, { title: "Draft of tensors", draft: true }),
  raw(4, { title: "Fix typo", labels: [label("awaiting-author")], requested_reviewers: [{ login: "bob" }] }),
  raw(5, { title: "Bump Mathlib", labels: [label("review-claimed")], user: null }),
]);

const report = (fields = {}) => ({
  openPRs: [raw(1), raw(2), raw(3, { draft: true })].map(({ requested_reviewers, requested_teams, ...pr }) => pr),
  unreviewedPRs: [{ number: 1 }],
  awaitingAuthorPRs: [{ number: 2 }],
  busyThreshold: 3,
  busy: [["alice", 4]],
  moderate: [["bob", 1]],
  quiet: [["carol", 0]],
  mergedRecently: [{ number: 10 }],
  openedRecently: [{ number: 11 }, { number: 12 }],
  mergedLast7d: [{ number: 10 }, { number: 13 }, { number: 14 }],
  openedLast7d: [{ number: 11 }],
  mergedLast30d: [{ number: 10 }],
  openedLast30d: [{ number: 11 }],
  ...fields,
});

test("a label's tone comes from what it says", () => {
  assert.equal(labelTone("t-quantum-mechanics"), "accent");
  assert.equal(labelTone("awaiting-author"), "warning");
  assert.equal(labelTone("blocked-by-other-PR"), "warning");
  assert.equal(labelTone("WIP"), "warning");
  assert.equal(labelTone("RFC"), "warning");
  assert.equal(labelTone("ready-to-merge"), "success");
  assert.equal(labelTone("reviewer-approved"), "success");
  assert.equal(labelTone("documentation"), "neutral");
  assert.equal(labelTone("T-upper-case"), "neutral");
  assert.equal(labelTone("wip-later"), "neutral");
});

test("only the fields the table shows are kept from GitHub's pull requests", () => {
  assert.deepEqual(pulls[1], {
    number: 2, title: "add Maxwell lemmas", html_url: `${GITHUB_REPO}/pull/2`, draft: false, created_at: daysAgo(2),
    user: { login: "author2" }, labels: [], reviewers: ["alice", "maintainers"],
  });
  assert.equal(pulls[4].user, null);
  assert.deepEqual(pulls[0].labels, [{ name: "t-quantum-mechanics", color: "ededed" }]);
});

test("a pull request the table cannot show is refused", () => {
  assert.throws(() => tableRows([raw(1, { html_url: "https://example.org/pull/1" })]));
  assert.throws(() => tableRows([raw(1, { title: " " })]));
  assert.throws(() => tableRows([raw(0)]));
  assert.throws(() => tableRows([raw(1, { draft: "no" })]));
  assert.throws(() => tableRows([raw(1, { created_at: "yesterday" })]));
  assert.throws(() => tableRows([raw(1, { user: {} })]));
  assert.throws(() => tableRows([raw(1, { labels: [{ name: "x", color: "red" }] })]));
  assert.throws(() => tableRows({ message: "API rate limit exceeded" }));
});

test("the review report is checked, and leaves the reviewers unknown", () => {
  const parsed = parseReviewReport(report());
  assert.deepEqual(numbers(parsed.openPRs), [1, 2, 3]);
  assert.equal(parsed.openPRs[0].reviewers, undefined);
  assert.deepEqual(reportQueues(parsed), { unreviewed: [1], awaiting: [2] });
  assert.equal(parseReviewReport(null), null);
  assert.equal(parseReviewReport({ error: "Too many subrequests" }), null);
  assert.equal(parseReviewReport(report({ busyThreshold: "3" })), null);
  assert.equal(parseReviewReport(report({ busy: [["alice", -1]] })), null);
  assert.equal(parseReviewReport(report({ mergedLast7d: [{ number: 0 }] })), null);
  assert.equal(parseReviewReport(report({ openPRs: [raw(1, { title: "" })] })), null);
});

test("GitHub is asked for open pull requests a page at a time", () => {
  assert.equal(pullsPageUrl(2, 100), "https://api.github.com/repos/leanprover-community/physlib/pulls?state=open&per_page=100&page=2");
  assert.ok(hasNextPage('<https://api.github.com/x?page=2>; rel="next", <https://api.github.com/x?page=3>; rel="last"'));
  assert.ok(!hasNextPage('<https://api.github.com/x?page=1>; rel="prev", <https://api.github.com/x?page=1>; rel="first"'));
  assert.ok(!hasNextPage(null));
});

test("403 and 429 mean GitHub's limit, and its headers say when the limit lifts", () => {
  assert.ok(isRateLimited(403));
  assert.ok(isRateLimited(429));
  assert.ok(!isRateLimited(500));
  assert.ok(!isRateLimited(404));
  assert.equal(rateLimitReset({ reset: "1796340256", retryAfter: null }).getTime(), 1796340256000);
  assert.equal(rateLimitReset({ reset: null, retryAfter: "60" }, now).getTime(), now + 60000);
  assert.equal(rateLimitReset({ reset: null, retryAfter: null }), null);
  assert.equal(rateLimitReset({ reset: "soon", retryAfter: "" }), null);
});

test("without the report, queues come from GitHub's labels and requested reviewers", () => {
  const sets = queueSets(pulls);
  assert.deepEqual(pulls.map((pr) => categorize(pr, sets)), ["no-reviewer", "review", "draft", "awaiting", "review"]);
  assert.deepEqual(countByFilter(pulls, sets), { "no-reviewer": 1, review: 2, awaiting: 1, draft: 1, all: 5 });
});

test("with the report, its queues decide, and a draft is always a draft", () => {
  const sets = queueSets(pulls, { unreviewed: [2, 3], awaiting: [1, 2] });
  assert.deepEqual(pulls.map((pr) => categorize(pr, sets)), ["awaiting", "awaiting", "draft", "review", "review"]);
});

test("the page opens on pull requests needing a reviewer when there are any", () => {
  assert.equal(defaultFilter({ "no-reviewer": 2 }, true), "no-reviewer");
  assert.equal(defaultFilter({ "no-reviewer": 2 }, false), "no-reviewer");
  assert.equal(defaultFilter({ "no-reviewer": 0 }, true), "review");
  assert.equal(defaultFilter({ "no-reviewer": 0 }, false), "all");
  assert.equal(initialFilter("draft", "all"), "draft");
  assert.equal(initialFilter("nonsense", "review"), "review");
  assert.equal(initialFilter(null, "no-reviewer"), "no-reviewer");
  assert.deepEqual(filterLabels.map(({ key }) => key), ["no-reviewer", "review", "awaiting", "draft", "all"]);
});

test("a search matches every word against title, number, author, labels, reviewers and draft", () => {
  assert.equal(searchText(pulls[1]), "add maxwell lemmas #2 author2 alice maintainers ");
  assert.deepEqual(numbers(matchingPulls(pulls, "MAXWELL alice")), [2]);
  assert.deepEqual(numbers(matchingPulls(pulls, "#4")), [4]);
  assert.deepEqual(numbers(matchingPulls(pulls, "t-quantum-mechanics")), [1]);
  assert.deepEqual(numbers(matchingPulls(pulls, "draft")), [3]);
  assert.deepEqual(numbers(matchingPulls(pulls, "author5")), []);
  assert.equal(matchingPulls(pulls, "   "), pulls);
});

test("ages are whole days, written short, and stand out when old", () => {
  assert.equal(daysSince(daysAgo(0.5), now), 0);
  assert.equal(daysSince(daysAgo(15.9), now), 15);
  assert.deepEqual([0, 1, 2, 40].map(ageLabel), ["today", "1 day", "2d", "40d"]);
  assert.deepEqual([14, 15, 30, 31].map(ageTone), ["muted", "warning", "warning", "danger"]);
});

test("the table shows one queue, sorted by the chosen column", () => {
  const sets = queueSets(pulls);
  const show = (filter, key, dir = "asc") => numbers(visiblePulls(pulls, { filter, sort: { key, dir }, sets, now }));
  assert.deepEqual(show("all", "age"), [1, 2, 3, 4, 5]);
  assert.deepEqual(show("all", "age", "desc"), [5, 4, 3, 2, 1]);
  assert.deepEqual(show("all", "title"), [...pulls].sort((a, b) => a.title.localeCompare(b.title)).map((pr) => pr.number));
  assert.deepEqual(show("all", "author")[0], 5, "a pull request with no author sorts first");
  assert.deepEqual(show("all", "labels").slice(-3), [4, 5, 1]);
  assert.deepEqual(show("review", "age", "desc"), [5, 2]);
  assert.deepEqual(show("draft", "age"), [3]);
  assert.deepEqual(numbers(pulls), [1, 2, 3, 4, 5], "the list given is left as it was");
});

test("choosing a column sorts by it, and choosing it again reverses it", () => {
  assert.deepEqual(nextSort({ key: "age", dir: "asc" }, "age"), { key: "age", dir: "desc" });
  assert.deepEqual(nextSort({ key: "age", dir: "desc" }, "age"), { key: "age", dir: "asc" });
  assert.deepEqual(nextSort({ key: "age", dir: "desc" }, "title"), { key: "title", dir: "asc" });
});

test("the table is paged", () => {
  const many = Array.from({ length: PR_PAGE_SIZE * 2 + 3 }, (_, i) => i);
  assert.deepEqual(pageOf(many).items, many.slice(0, PR_PAGE_SIZE));
  assert.equal(pageOf(many).pageCount, 3);
  assert.deepEqual(pageOf(many, 3).items, many.slice(PR_PAGE_SIZE * 2));
  assert.equal(pageOf(many, 9).page, 3, "a page past the end falls back to the last");
  assert.deepEqual(pageOf([]), { page: 1, pageCount: 1, items: [] });
});

test("the address keeps the queue and the search, leaving out the defaults", () => {
  assert.equal(viewSearch("", { filter: "review", query: "", fallback: "review" }), "");
  assert.equal(viewSearch("", { filter: "draft", query: "  t-qm  ", fallback: "review" }), "?show=draft&q=t-qm");
  assert.equal(viewSearch("?show=draft&q=old&ref=mail", { filter: "all", query: "", fallback: "all" }), "?ref=mail");
});

test("the reviewer summary groups reviewers and counts opened against merged", () => {
  const parsed = parseReviewReport(report());
  assert.deepEqual(workloadGroups(parsed).map(({ label, entries }) => [label, entries.length]), [["Busy (≥3)", 1], ["Moderate", 1], ["Quiet", 1]]);
  assert.deepEqual(activityWindows(parsed), [
    { label: "Last 24h", opened: 2, merged: 1 },
    { label: "Last 7 days", opened: 1, merged: 3 },
    { label: "Last 30 days", opened: 1, merged: 1 },
  ]);
  assert.deepEqual(netTrend(2, 1), { tone: "danger", text: "▲ +1" });
  assert.deepEqual(netTrend(1, 3), { tone: "success", text: "▼ -2" });
  assert.deepEqual(netTrend(1, 1), { tone: "muted", text: "→ 0" });
});

test("combined statuses filter by union and survive shared URLs", () => {
  const sets = queueSets(pulls);
  const filter = initialFilter("review,no-reviewer,review,unknown", "all");
  assert.equal(filter, "no-reviewer,review");
  assert.deepEqual(numbers(visiblePulls(pulls, { filter, sort: { key: "age", dir: "asc" }, sets, now })), [1, 2, 5]);
  assert.deepEqual(visiblePulls(pulls, { filter: "none", sort: { key: "age", dir: "asc" }, sets }), []);
  assert.equal(initialFilter("no-reviewer,review,awaiting,draft", "none"), "all");
  const search = viewSearch("?ref=mail", { filter, query: "", fallback: "all", pageSize: 50 });
  assert.equal(new URLSearchParams(search).get("show"), filter);
  assert.equal(new URLSearchParams(search).get("size"), "50");
});
