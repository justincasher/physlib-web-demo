import { useEffect, useMemo, useState } from "react";
import PageShell from "../components/PageShell.jsx";
import { site, to } from "../lib/site.js";
import { pages, pageAliases, pageHeadings } from "../lib/site-search-pages.js";
import { kinds, exampleQueries, QUERY_LIMIT, readSearchParams, resultsUrl, buildIndex, searchIndex, resultFilters } from "../lib/site-search.js";
import "../styles/pages/search.css";

const external = { target: "_blank", rel: "noopener noreferrer" };
// Results that leave the site (the Lean documentation, the source, GitHub issues, and
// pages not brought over yet) open in a new tab.
const linkProps = (href) => (/^https?:/.test(href) ? external : {});
const plainClick = (event) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

// Everything that is searched, put together the first time a search is made: the pages
// listed in src/lib/site-search-pages.js, the Lean modules and declarations of
// /data/declarations.json, and the API maps, TODO entries and references of src/data.
let indexPromise;
function loadIndex() {
  if (!indexPromise) {
    const attempt = Promise.all([
      fetch("/data/declarations.json").then((response) => {
        if (!response.ok) throw new Error("Failed to load the Lean declarations");
        return response.json();
      }),
      import("../data/APIMap.json"),
      import("../data/TODO.json"),
      import("../data/TODOTags.json"),
      import("../data/References.json"),
    ]).then(([declarations, apiMap, todos, todoTags, references]) => buildIndex({
      pages, aliases: pageAliases, headings: pageHeadings, declarations,
      apiMap: apiMap.default, todos: todos.default, todoTags: todoTags.default, references: references.default, to,
    }));
    indexPromise = attempt;
    // Forget a failed attempt, so "Try again" really retries.
    attempt.catch(() => { if (indexPromise === attempt) indexPromise = undefined; });
  }
  return indexPromise;
}

function Results({ query, scope, onNavigate }) {
  const [index, setIndex] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    loadIndex()
      .then((rows) => { if (!cancelled) setIndex(rows); })
      .catch((error) => {
        console.error(error);
        if (!cancelled) setFailed(true);
      });
    return () => { cancelled = true; };
  }, [attempt]);

  const data = useMemo(() => (index ? searchIndex(index, query, scope) : null), [index, query, scope]);

  if (failed) {
    return (
      <p role="alert" className="search-status search-alert">
        Search is temporarily unavailable.{" "}
        <a href={to(resultsUrl(query, scope))} onClick={(event) => { if (plainClick(event)) { event.preventDefault(); setAttempt((n) => n + 1); } }}>Try again</a>
      </p>
    );
  }
  if (!data) return <p role="status" className="search-status">Searching…</p>;

  const { results, counts, total } = data;
  const { allCount, filters } = resultFilters(counts, scope);

  return (
    <section aria-label="Search results" className="search-results">
      {(allCount > 0 || scope !== "all") && (
        <nav aria-label="Filter search results" className="search-filters">
          {filters.map((filter) => (
            <a
              key={filter.scope}
              href={to(resultsUrl(query, filter.scope))}
              aria-current={filter.scope === scope ? "page" : undefined}
              onClick={(event) => { if (plainClick(event)) { event.preventDefault(); onNavigate(query, filter.scope, false); } }}
            >
              {filter.label} <span>{filter.count.toLocaleString("en")}</span>
            </a>
          ))}
        </nav>
      )}
      {total === 0 ? (
        <p role="status" className="search-none">
          No {scope === "all" ? "results" : kinds[scope][1].toLowerCase()} found for “{query}”.
          {" "}Try a shorter term or a Lean name.
        </p>
      ) : (
        <>
          <p role="status" className="search-count">
            {results.length < total ? `Showing ${results.length} of ` : ""}
            {total.toLocaleString("en")} {total === 1 ? "result" : "results"} for “{query}”
          </p>
          <ul className="search-list">
            {results.map((result) => (
              <li key={`${result.kind}-${result.href}-${result.title}`}>
                <p className="search-kind">{kinds[result.kind][0]}</p>
                <a
                  href={result.href}
                  className={result.kind === "declaration" || result.kind === "module" ? "search-title is-lean" : "search-title"}
                  {...linkProps(result.href)}
                >
                  {result.title}
                </a>
                {result.description && <p className="search-description">{result.description}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Search() {
  const [{ query, scope }, setParams] = useState(() => readSearchParams(window.location.search));

  useEffect(() => {
    const syncFromUrl = () => setParams(readSearchParams(window.location.search));
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  // Show a search and put it in the address, so it can be shared and gone back to.
  const navigate = (nextQuery, nextScope, scroll = true) => {
    const href = to(resultsUrl(nextQuery, nextScope));
    if (window.location.pathname + window.location.search !== href) history.pushState(null, "", href);
    setParams(readSearchParams(window.location.search));
    if (scroll) window.scrollTo(0, 0);
  };

  return (
    <div className="search">
      <form
        key={query}
        action={to("/search")}
        role="search"
        className="search-form"
        onSubmit={(event) => {
          event.preventDefault();
          navigate(new FormData(event.currentTarget).get("q") ?? "", scope);
        }}
      >
        <label htmlFor="physlib-query" className="sr-only">Search Physlib</label>
        <input
          id="physlib-query"
          name="q"
          type="search"
          maxLength={QUERY_LIMIT}
          defaultValue={query}
          placeholder="Search by keyword or Lean name"
        />
        {scope !== "all" && <input type="hidden" name="scope" value={scope} />}
        <button type="submit">Search</button>
      </form>
      <p className="search-note">
        This matches names and keywords. For natural-language queries, use{" "}
        <a href={site.semanticSearch} {...external}>
          semantic search on PhyslibSearch <span aria-hidden="true">→</span>
        </a>
        .
      </p>
      {!query && (
        <p className="search-examples">
          Try{" "}
          {exampleQueries.map((example, index) => (
            <span key={example}>
              {index > 0 && ", "}
              <a
                href={to(resultsUrl(example, "all"))}
                onClick={(event) => { if (plainClick(event)) { event.preventDefault(); navigate(example, "all"); } }}
              >
                {example}
              </a>
            </span>
          ))}
          .
        </p>
      )}
      {query && <Results query={query} scope={scope} onNavigate={navigate} />}
    </div>
  );
}

export default function SearchPage() {
  return (
    <PageShell wide title="Search Physlib" intro="Find Lean declarations, modules, pages, TODOs, API maps, and references.">
      <Search />
    </PageShell>
  );
}
