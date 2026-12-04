import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import PageShell from "../components/PageShell.jsx";
import { site, to } from "../lib/site.js";
import { readable } from "../lib/libraryTree.js";
import { claimCounts } from "../lib/apiMapArticle.js";
import {
  API_STATUS_LABEL, apiMapAddress, isGlobeFragment, makeSidebarManifest, moduleReferences, newApiMapAddress, parseWikiFile, readFragment,
  readNewApiMapQuery, resolveApiMap, wikiFileDestination, apiStatusKind,
} from "../lib/apiMaps.js";
import { ApiMapsSidebar } from "../components/api-maps/ApiMapsSidebar.jsx";
import { WikiSearch } from "../components/api-maps/WikiSearch.jsx";
import { ApiDetailView } from "../components/api-maps/ApiDetailView.jsx";
import { ApiFlowchart } from "../components/api-maps/ApiFlowchart.jsx";
import { CreateApiMap } from "../components/api-maps/CreateApiMap.jsx";
import { isPlainClick, scrollToApiMapArticle, selectApiMapEntry } from "../components/api-maps/navigation.js";
import { StatusDot } from "../components/api-maps/icons.jsx";
import "../styles/pages/api-maps.css";

// The API Maps page. One address shows three things:
//   /api-maps                     the opening view: search, and where to start
//   /api-maps#Physlib/Some/Folder the API Map of that folder
//   /api-maps?new=1               "Create an API Map" (optionally &path=…&title=…)
// A list of every map, as a tree of Physlib's folders, stays beside all three.

// The maps and Physlib's folders are large, so they are fetched when the page opens
// rather than being part of it. physlib.io answers the same questions from its server
// (/api/api-map and /api/roadmap-sidebar); here they are worked out in the browser.
//   { status: "loading" | "ready" | "failed", apiMap, native, retry }
function useApiMapData() {
  const [state, setState] = useState({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setState({ status: "loading" });
    Promise.all([import("../data/APIMap.json"), import("../data/RoadmapNativeFolders.json")])
      .then(([maps, native]) => { if (current) setState({ status: "ready", apiMap: maps.default, native: native.default }); })
      .catch(() => { if (current) setState({ status: "failed" }); });
    return () => { current = false; };
  }, [attempt]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}

// "/api-maps", "/api-maps/" and "/api-maps.html" are the same page.
const pageOf = (pathname) => pathname.replace(/\/$/, "").replace(/\.html$/, "");

// The opening view: a search box, then every map, listed under its area of physics with
// how far its claims have been formalized.
function Home({ nodes, manifest, failed, onRetry }) {
  const areas = useMemo(() => {
    const byArea = new Map();
    for (const node of nodes ?? []) {
      const area = node.path.split("/")[1] ?? "Physlib";
      if (!byArea.has(area)) byArea.set(area, []);
      byArea.get(area).push(node);
    }
    return [...byArea].map(([area, maps]) => ({ area, label: readable(area), maps: maps.sort((a, b) => a.title.localeCompare(b.title)) })).sort((a, b) => a.label.localeCompare(b.label));
  }, [nodes]);
  return (
    <div className="apimap-home">
      <WikiSearch manifest={manifest} failed={failed} onRetry={onRetry} />
      <div className="apimap-legend">
        <ul aria-label="Article formalization progress">
          {Object.keys(API_STATUS_LABEL).map((status) => (
            <li key={status}><StatusDot status={status} />{API_STATUS_LABEL[status]}</li>
          ))}
        </ul>
        <a href={to(newApiMapAddress())}>Create an API Map</a>
      </div>
      <div className="apimap-areas">
      {areas.map(({ area, label, maps }) => (
        <section key={area} aria-labelledby={`area-${area}`} className="apimap-area">
          <h2 id={`area-${area}`}>{label}</h2>
          <ul>
            {maps.map((node) => {
              const { done, total } = claimCounts(node);
              return (
                <li key={node.path}>
                  <a href={to(apiMapAddress(node.path))}>
                    <StatusDot status={apiStatusKind(node)} />
                    <span>{node.title}</span>
                    <span>{total > 0 ? `${done} of ${total}` : "No claims yet"}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      </div>
    </div>
  );
}

export default function ApiMapsPage() {
  const { status, apiMap, native, retry } = useApiMapData();
  const start = useMemo(() => readNewApiMapQuery(window.location.search), []);
  const [fragment, setFragment] = useState(() => readFragment(window.location.hash));
  const shouldScroll = useRef(true);

  const nodes = apiMap?.nodes;
  // The list the side list and the search work from. It is an error for a map to live
  // in a folder Physlib's folder tree does not know.
  const manifest = useMemo(() => {
    if (!nodes || !native) return undefined;
    try { return makeSidebarManifest(native, nodes); } catch { return undefined; }
  }, [nodes, native]);
  const listFailed = status === "failed" || (status === "ready" && !manifest);

  // Lean module -> documentation page. The documentation's index is not part of this
  // site's data, so there are none yet and links to Lean files go to their source.
  const referencePaths = useMemo(() => moduleReferences([], native), [native]);

  // Every address that opens the reader: the maps, and the maps they cite.
  const apiPaths = useMemo(() => new Set((nodes ?? []).flatMap((node) => [node.path, ...node.parents.map((parent) => parent.path)])), [nodes]);

  const fileBookmark = parseWikiFile(fragment);
  const isApi = !start.isNew && status === "ready" && (apiPaths.has(fragment) || fragment === "dependency-map");
  const waiting = !start.isNew && status !== "ready" && Boolean(fragment);
  const resolved = useMemo(() => (isApi ? resolveApiMap(nodes, fragment) : null), [isApi, nodes, fragment]);

  useEffect(() => {
    function update(event) {
      const next = readFragment(window.location.hash);
      // Old links to the Globe's own views.
      if (isGlobeFragment(next)) {
        window.location.replace(to("/globe") + window.location.search + window.location.hash);
        return;
      }
      // Old bookmarks of a Lean file open that file's documentation.
      const file = parseWikiFile(next);
      const docs = file && wikiFileDestination(file, referencePaths);
      if (docs) {
        window.location.replace(to(docs));
        return;
      }
      shouldScroll.current = !(event instanceof CustomEvent && event.detail?.scrollToArticle === false);
      setFragment(next);
    }
    // A link to a map anywhere on the page is followed without loading the page again.
    function followLink(event) {
      if (start.isNew || !isPlainClick(event)) return;
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      const href = anchor?.getAttribute("href");
      if (!href || !anchor || anchor.hasAttribute("download") || anchor.getAttribute("target") === "_blank") return;
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin || pageOf(url.pathname) !== pageOf(window.location.pathname) || url.search !== window.location.search || !url.hash) return;
      let path;
      try { path = decodeURIComponent(url.hash.slice(1)); } catch { return; }
      if (!apiPaths.has(path)) return;
      event.preventDefault();
      selectApiMapEntry(url.hash.slice(1), { scrollToArticle: true });
    }
    update();
    window.addEventListener("hashchange", update);
    document.addEventListener("click", followLink);
    return () => {
      window.removeEventListener("hashchange", update);
      document.removeEventListener("click", followLink);
    };
  }, [apiPaths, referencePaths, start.isNew]);

  useLayoutEffect(() => {
    if (!isApi || !shouldScroll.current) return;
    if (fragment === "dependency-map") document.getElementById("dependency-map")?.scrollIntoView({ block: "start" });
    else scrollToApiMapArticle();
  }, [fragment, isApi]);

  useEffect(() => {
    document.title = `${start.isNew ? "Create an API Map" : "API Maps"} · ${site.name}`;
  }, [start.isNew]);

  const loadProblem = (
    <p role="alert" className="apimap-line">
      This API Map could not be loaded. <button type="button" className="apimap-textbutton" onClick={retry}>Try again</button>
    </p>
  );
  const loadingLine = <p role="status" className="apimap-line">Loading API Map…</p>;

  const title = start.isNew ? "Create an API Map" : (resolved?.current?.title ?? "API Maps");
  const intro = start.isNew
    ? "Choose a topic, explain the physics, and link to the Lean results that formalize it."
    : resolved?.current
      ? undefined
      : "Each API Map describes the physics in a Physlib folder in plain words, and links each claim to the Lean result that formalizes it. You can read one, or write one, without knowing Lean.";

  return (
    <PageShell wide title={title} intro={intro}>
      <div className="apimap-layout">
        <ApiMapsSidebar manifest={manifest} failed={listFailed} active={start.isNew ? "" : fragment} isHome={!start.isNew && !fragment} />

        <div className="apimap-main">
          {start.isNew ? (
            <>
              <a href={to("/api-maps")} className="apimap-back">← API Maps</a>
              {status === "ready" ? <CreateApiMap apiMap={apiMap} referencePaths={referencePaths} start={start} /> : status === "failed" ? loadProblem : loadingLine}
            </>
          ) : (
            <>
              <div hidden={isApi || waiting || Boolean(fileBookmark)}>
                <Home nodes={nodes} manifest={manifest} failed={listFailed} onRetry={retry} />
              </div>
              {fileBookmark && status !== "loading" && (
                <p role="status" className="apimap-line">
                  The current Documentation index has no page for <code className="apimap-code">{fileBookmark.path.replaceAll("/", ".")}</code>.{" "}
                  <a className="apimap-link" href={site.docs} target="_blank" rel="noopener noreferrer">Browse Documentation →</a>
                </p>
              )}
              {waiting && !(fileBookmark && status !== "loading") && (status === "failed" ? loadProblem : loadingLine)}
              {isApi && (
                <section id="api-map-reader" aria-label="Selected article">
                  <ApiDetailView apiMap={apiMap} resolved={resolved} referencePaths={referencePaths} />
                  <section id="dependency-map" className="apimap-dependency">
                    <h3 className="apimap-h2">Dependency map</h3>
                    <p className="apimap-hint">See which articles this one cites, which articles cite it, and how the topics connect.</p>
                    <ApiFlowchart nodes={nodes} activePath={fragment} />
                  </section>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </PageShell>
  );
}
