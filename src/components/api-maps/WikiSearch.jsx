// The search box on the opening view of the API Maps page: finds maps by the words of
// their title or folder.
import { useMemo, useState } from "react";
import { to } from "../../lib/site.js";
import { SEARCH_PAGE_SIZE, articleAddress, searchArticles, searchWords } from "../../lib/apiMaps.js";

//   manifest  { articles } once the maps have loaded
//   failed    the maps could not be loaded
//   onRetry   try loading them again
export function WikiSearch({ manifest, failed, onRetry }) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(SEARCH_PAGE_SIZE);
  const searching = searchWords(query).length > 0;
  const matches = useMemo(() => searchArticles(manifest?.articles ?? [], query), [manifest, query]);

  return (
    <div className="apimap-search">
      <label htmlFor="wiki-search">Search API Maps</label>
      <input
        id="wiki-search"
        type="search"
        className="apimap-input"
        autoComplete="off"
        placeholder="Topic or article title"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setLimit(SEARCH_PAGE_SIZE);
        }}
      />
      {searching && (
        <div>
          <p className="apimap-hint" role="status">
            {manifest
              ? matches.length ? `${matches.length} ${matches.length === 1 ? "result" : "results"}` : "No matching articles."
              : failed ? "The API Map index could not be loaded." : "Searching…"}
          </p>
          {failed && !manifest && <button type="button" className="apimap-textbutton" onClick={onRetry}>Try again</button>}
          {matches.length > 0 && (
            <ul className="apimap-rows">
              {matches.slice(0, limit).map((article) => (
                <li key={article.kind + article.target}>
                  <a href={to(articleAddress(article))}>
                    <span>{article.title}</span>
                    <span>{article.folder}/</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          {matches.length > limit && (
            <button type="button" className="apimap-textbutton" onClick={() => setLimit(limit + SEARCH_PAGE_SIZE)}>Show more results</button>
          )}
        </div>
      )}
    </div>
  );
}
