import { useEffect, useMemo, useState } from "react";
import PageShell from "../components/PageShell.jsx";
import { Section } from "../components/prose.jsx";
import { site } from "../lib/site.js";
import {
  REPORT_API, tableRows, parseReviewReport, reportQueues, pullsPageUrl, hasNextPage,
  isRateLimited, rateLimitReset, filterLabels, queueSets, countByFilter, defaultFilter, initialFilter, searchWords,
  matchingPulls, daysSince, ageLabel, visiblePulls, nextSort, pageOf, viewSearch, workloadGroups,
  activityWindows, netTrend, selectedFilters, toggleFilter, initialPageSize,
} from "../lib/pr-tracker.js";
import "../styles/pages/pr-tracker.css";

const external = { target: "_blank", rel: "noopener noreferrer" };

// The review report, asked of the reviewer bot when the page opens; null if it cannot
// be reached or is not what the page expects.
async function getReviewReport() {
  try {
    const response = await fetch(REPORT_API, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return null;
    return parseReviewReport(await response.json());
  } catch {
    return null;
  }
}

// GitHub allows a visitor 60 requests an hour without signing in, so ask for the largest
// pages it gives and keep a complete list for five minutes, for a reload or a return visit.
const PULLS_PER_PAGE = 100;
const MAX_PULL_PAGES = 5;
const KEPT_PULLS = "physlib:pr-tracker:pulls";
const KEPT_FOR = 5 * 60 * 1000;

function keptPulls() {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEPT_PULLS));
    if (kept && Date.now() - kept.at < KEPT_FOR && Array.isArray(kept.prs)) return kept.prs;
  } catch {
    // nothing kept, or storage is unavailable
  }
  return null;
}

// The open pull requests, from GitHub's public API. Returns { prs, complete, limited }:
// `prs` is null if none could be loaded, `complete` is false if only the first pages
// were, and `limited` says GitHub refused (403 or 429), with `resets` when it will stop.
async function getPublicPulls() {
  const kept = keptPulls();
  if (kept) return { prs: kept, complete: true };

  const rows = new Map();
  let limited = false;
  let resets = null;
  // Follow GitHub's pagination while bounding the requests made by a single page view.
  for (let page = 1; page <= MAX_PULL_PAGES; page++) {
    try {
      const response = await fetch(pullsPageUrl(page, PULLS_PER_PAGE), {
        headers: { Accept: "application/vnd.github+json" },
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) {
        if (isRateLimited(response.status)) {
          limited = true;
          resets = rateLimitReset({ reset: response.headers.get("x-ratelimit-reset"), retryAfter: response.headers.get("retry-after") });
        }
        break;
      }
      for (const pr of tableRows(await response.json())) rows.set(pr.number, pr);
      if (!hasNextPage(response.headers.get("link"))) {
        const prs = [...rows.values()];
        try {
          sessionStorage.setItem(KEPT_PULLS, JSON.stringify({ at: Date.now(), prs }));
        } catch {
          // storage is unavailable; ask again next time
        }
        return { prs, complete: true };
      }
    } catch {
      break;
    }
  }
  return { prs: rows.size ? [...rows.values()] : null, complete: false, limited, resets };
}

// Load the table independently: a slow reviewer bot must not delay GitHub's list
// (or its session cache). A valid report takes precedence whenever it arrives.
async function loadTracker(publish) {
  let reportResult;
  let pullsResult;
  let reportDone = false;
  function update() {
    if (reportResult) publish(reportResult);
    else if (pullsResult) publish({ ...pullsResult, reportPending: !reportDone });
  }
  await Promise.all([
    getReviewReport().then((report) => {
      reportDone = true;
      if (report) reportResult = { report, prs: report.openPRs, complete: true, queues: reportQueues(report) };
      update();
    }),
    getPublicPulls().then((pulls) => {
      pullsResult = { report: null, ...pulls };
      update();
    }),
  ]);
}

const allOnGithub = <a href={`${site.github}/pulls`} {...external}>View all on GitHub →</a>;

const columns = [
  { key: "title", label: "Pull Request", width: "50%" },
  { key: "author", label: "Author", width: "20%" },
  { key: "age", label: "Age", width: "10%" },
  { key: "labels", label: "Labels", width: "20%" },
];

// Previous / next controls for the table, with a "Showing a–b of n" count.
function Pager({ page, pageCount, total, pageSize, onChange }) {
  const go = (next) => {
    onChange(next);
    document.getElementById("pr-table")?.scrollIntoView({ block: "start" });
  };
  return (
    <nav aria-label="Pages of pull requests" className="prq-pager">
      <p aria-live="polite">{total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} of {total}</p>
      <div>
        <button type="button" disabled={page <= 1} onClick={() => go(page - 1)}>← Previous</button>
        <button type="button" disabled={page >= pageCount} onClick={() => go(page + 1)}>Next →</button>
      </div>
    </nav>
  );
}

// The search box, the queues, and the table of pull requests.
//   prs      the open pull requests
//   queues   the review report's queues, as { unreviewed, awaiting } lists of numbers;
//            without it, pull requests are sorted into queues from GitHub's own data
function Tracker({ prs, queues }) {
  const sets = useMemo(() => queueSets(prs, queues), [prs, queues]);
  const fallback = defaultFilter(countByFilter(prs, sets), !!queues);

  // "?show=" and "?q=" in the address choose the queue and the search.
  const [filter, setFilter] = useState(() => initialFilter(new URLSearchParams(window.location.search).get("show"), fallback));
  const [query, setQuery] = useState(() => new URLSearchParams(window.location.search).get("q") ?? "");
  const [paging, setPaging] = useState({ key: "", page: 1 });
  const [sort, setSort] = useState({ key: "age", dir: "asc" });

  const [pageSize, setPageSize] = useState(() => initialPageSize(new URLSearchParams(window.location.search).get("size")));

  function updateView(nextFilter, nextQuery, nextSize = pageSize) {
    setPageSize(nextSize);
    setFilter(nextFilter);
    setQuery(nextQuery);
    const url = new URL(window.location.href);
    url.search = viewSearch(url.search, { filter: nextFilter, query: nextQuery, fallback, pageSize: nextSize });
    // Keep a shareable URL without adding a history entry per keystroke.
    window.history.replaceState(null, "", url);
  }

  const searching = searchWords(query).length > 0;
  const matching = useMemo(() => matchingPulls(prs, query), [prs, query]);
  const counts = countByFilter(matching, sets);
  const visible = useMemo(() => visiblePulls(matching, { filter, sort, sets }), [matching, filter, sort, sets]);

  // The table is paged; any change of filter, search or sort returns to page 1.
  const pagingKey = `${filter}|${query}|${sort.key}|${sort.dir}|${pageSize}`;
  const { page, pageCount, items: pageRows } = pageOf(visible, paging.key === pagingKey ? paging.page : 1, pageSize);

  const selected = selectedFilters(filter);
  const pager = <Pager page={page} pageCount={pageCount} total={visible.length} pageSize={pageSize} onChange={(next) => setPaging({ key: pagingKey, page: next })} />;

  return (
    <div className="prq">
      <input
        className="prq-search"
        type="search"
        value={query}
        onChange={(event) => updateView(filter, event.target.value)}
        placeholder="Search by title, number, author, or label"
        aria-label="Search pull requests"
      />

      {/* The queues are the filter: independent checkboxes for combining statuses. */}
      <div role="group" aria-label="Review status" className="prq-queues">
        {filterLabels.map(({ key, label }) => (
          <label key={key}>
            <input type="checkbox" checked={key === "all" ? filter === "all" : selected.includes(key)}
              ref={key === "all" ? (node) => { if (node) node.indeterminate = selected.length > 0 && selected.length < 4; } : undefined}
              onChange={() => updateView(toggleFilter(filter, key), query)} />
            {label} <span>{counts[key]}</span>
          </label>
        ))}
      </div>
      {searching && <p role="status" className="prq-status">
        {searching && (
          <>
            Showing {visible.length} matching &ldquo;{query.trim()}&rdquo;.{" "}
            <button type="button" className="prq-link" onClick={() => updateView(filter, "")}>Clear search</button>
          </>
        )}
      </p>}

      <div className="prq-toolbar">
        <label className="prq-page-size">Rows per page
          <select value={pageSize} onChange={(event) => updateView(filter, query, Number(event.target.value))}>
            {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
        {pager}
      </div>
      <div id="pr-table" className="prq-table">
        <table>
          <thead>
            <tr>
              {columns.map(({ key, label, width }) => (
                <th key={key} scope="col" style={{ width }} aria-sort={sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                  <button type="button" onClick={() => setSort((previous) => nextSort(previous, key))} title={`Sort by ${label.toLowerCase()}`}>
                    {label}{" "}
                    <span aria-hidden="true">{sort.key === key ? (sort.dir === "asc" ? "▲" : "▼") : ""}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={4} className="prq-empty">
                  {searching ? "No pull requests in the selected statuses match your search." : "No pull requests in the selected statuses."}{" "}
                  {filter !== "all" && (
                    <button type="button" className="prq-link" onClick={() => updateView("all", query)}>Show all open pull requests</button>
                  )}
                </td>
              </tr>
            )}
            {pageRows.map((pr) => {
              const days = daysSince(pr.created_at);
              return (
                <tr key={pr.number}>
                  <td>
                    <a className="prq-title" href={pr.html_url} {...external}>{pr.title}</a>
                    <div className="prq-meta">
                      #{pr.number}
                      {pr.reviewers && pr.reviewers.length > 0 && <> · review requested from {pr.reviewers.join(", ")}</>}
                      {" · "}
                      <a href={`${pr.html_url}/files`} {...external}>changes →</a>
                    </div>
                  </td>
                  <td>
                    {pr.user ? (
                      <a className="prq-author" href={`https://github.com/${encodeURIComponent(pr.user.login)}`} {...external}>{pr.user.login}</a>
                    ) : "unknown"}
                  </td>
                  <td title={`Opened ${pr.created_at.slice(0, 10)}`} className="prq-age">{ageLabel(days)}</td>
                  <td>
                    <div className="prq-labels">
                      {pr.labels.map((label) => (
                        <button
                          key={label.name}
                          type="button"
                          onClick={() => updateView(filter, label.name)}
                          title={`Show pull requests labeled ${label.name}`}
                          className="prq-tag"
                        >
                          {label.name}
                        </button>
                      ))}
                      {pr.draft && <span className="prq-tag prq-tag-neutral">draft</span>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pager}
    </div>
  );
}

// How many pull requests are waiting for a reviewer, how much each reviewer has on, and
// how many pull requests were opened and merged lately.
function ReviewerLoad({ report }) {
  return (
    <details id="reviewer-load" className="prq-summary" open={window.location.hash === "#reviewer-load"}>
      <summary>Reviewer workload and activity</summary>
      <dl className="prq-load">
        <div>
          <dt><span className="prq-dot prq-dot-danger" aria-hidden="true" />In need of reviewer</dt>
          <dd className="prq-load-count">{report.unreviewedPRs.length}</dd>
        </div>
        {workloadGroups(report).map((group) => (
          <div key={group.label}>
            <dt><span className={`prq-dot prq-dot-${group.tone}`} aria-hidden="true" />{group.label} ({group.entries.length})</dt>
            <dd>
              {group.entries.length === 0 ? (
                <span className="prq-none">none</span>
              ) : (
                <ul>
                  {group.entries.map(([login, count]) => (
                    <li key={login}>
                      <a href={`https://github.com/${login}`} {...external}>{login}</a>
                      {count > 0 && <span> ({count})</span>}
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        ))}
      </dl>

      <table className="prq-activity">
        <thead>
          <tr>
            <th scope="col">Time frame</th>
            <th scope="col">PRs Opened</th>
            <th scope="col">PRs Merged</th>
            <th scope="col">Net</th>
          </tr>
        </thead>
        <tbody>
          {activityWindows(report).map((row) => {
            const trend = netTrend(row.opened, row.merged);
            return (
              <tr key={row.label}>
                <td>{row.label}</td>
                <td>{row.opened}</td>
                <td>{row.merged}</td>
                <td className={`prq-net prq-net-${trend.tone}`}>{trend.text}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </details>
  );
}

export default function PrTrackerPage() {
  // undefined while the report and GitHub are being asked.
  const [loaded, setLoaded] = useState(undefined);
  useEffect(() => {
    let current = true;
    loadTracker((result) => current && setLoaded(result));
    return () => { current = false; };
  }, []);

  const resets = loaded?.resets
    ? new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(loaded.resets)
    : null;

  return (
    <PageShell
      wide
      title="Pull Request Queue"
      intro={
        <>
          Open pull requests, grouped by what they are waiting for. To review one, comment{" "}
          <code>claim</code> on it and follow the{" "}
          <a href={`${site.github}/blob/master/docs/ReviewGuidelines.md`} {...external}>review guidelines →</a>
          .
        </>
      }
    >
      {(loaded === undefined || (!loaded.prs && loaded.reportPending)) && <p role="status" className="prq-notice">Loading pull requests…</p>}

      {loaded && !loaded.prs && !loaded.reportPending && (
        <p role="status" className="prq-notice prq-unavailable">
          {loaded.limited ? (
            <>
              GitHub is not answering requests from your network for now: it allows 60 an hour without signing in.{" "}
              {allOnGithub} or try again {resets ? `after ${resets}` : "later"}.
            </>
          ) : (
            <>The open pull request list is unavailable right now. {allOnGithub} or try again in a few minutes.</>
          )}
        </p>
      )}

      {loaded?.prs && (
        <>
          {!loaded.complete && (
            <p role="status" className="prq-notice prq-unavailable">
              Only the first {loaded.prs.length} open pull requests could be loaded
              {loaded.limited ? `: GitHub allows 60 requests an hour without signing in${resets ? `, and will answer again after ${resets}` : ""}` : ""}
              . {allOnGithub}
            </p>
          )}
          <Tracker prs={loaded.prs} queues={loaded.queues} />
        </>
      )}

      {loaded?.report && <ReviewerLoad report={loaded.report} />}
      {loaded?.reportPending && <p role="status" className="prq-notice">Loading reviewer report…</p>}
      {loaded && !loaded.report && !loaded.reportPending && (
        <Section id="reviewer-load" title="Current reviewer load">
          <p className="prq-notice">
            The reviewer report is unavailable right now{loaded.prs ? ", so the pull requests above are sorted into queues from GitHub's labels and requested reviewers" : ""}.{" "}
            <a href={`${site.origin}/pr-tracker#reviewer-load`} {...external}>See the reviewer load on physlib.io →</a>
          </p>
        </Section>
      )}
    </PageShell>
  );
}
