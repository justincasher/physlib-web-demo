// The Lean module import graph, coloured by whether each file still needs module
// documentation. Styled by src/styles/pages/documentation-guide.css.
//
// The graph engine (d3, Graphviz compiled to WebAssembly, and d3-graphviz) and the graph
// itself (my_graph.dot) are loaded from physlib.io, which builds and serves them.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Section } from "./prose.jsx";
import { site } from "../lib/site.js";

const repository = "leanprover-community/physlib";
const sourceRoot = `https://github.com/${repository}/blob/master/`;
const exemptionsPath = "scripts/lint/exemptions/module_doc_no_lint.txt";

async function fetchExemptions(signal) {
  const response = await fetch(`https://raw.githubusercontent.com/${repository}/master/${exemptionsPath}`, { signal });
  if (!response.ok) throw new Error("Failed to load documentation exemptions");
  const paths = (await response.text()).split("\n").map((line) => line.trim()).filter(Boolean);
  if (paths.some((path) => !path.endsWith(".lean") || path.split("/").some((part) => !part || part === "." || part === ".."))) {
    throw new Error("Invalid documentation exemptions list");
  }
  return [...new Set(paths)].sort();
}

function sourceUrl(path) {
  return sourceRoot + path.split("/").map(encodeURIComponent).join("/");
}

// Keyed by src, so repeat calls (e.g. React Strict Mode's mount/unmount/remount) await
// the same load rather than each adding its own <script>.
const scriptLoads = new Map();
const scriptElements = new Map();

function loadScript(src) {
  let promise = scriptLoads.get(src);
  if (!promise) {
    promise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      // async=false keeps the downloads parallel but runs the scripts in insertion order.
      script.async = false;
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        scriptLoads.delete(src);
        scriptElements.delete(src);
        reject(new Error(`Failed to load ${src}`));
      };
      scriptElements.set(src, script);
      document.head.appendChild(script);
    });
    scriptLoads.set(src, promise);
  }
  return promise;
}

// Order matters: d3-graphviz expects window.d3 to exist when it runs. The @hpcc-js/wasm
// tag is there for d3-graphviz's web worker, which finds this <script> by its src and
// loads it, so the layout runs off the main thread.
const ENGINE_SCRIPTS = [
  `${site.origin}/graph-assets/d3.min.js`,
  `${site.origin}/graph-assets/@hpcc-js/wasm-graphviz.umd.js`,
  `${site.origin}/graph-assets/d3-graphviz.min.js`,
];

let enginePromise = null;

// Start downloading the graph engine. Safe to call more than once, and safe to call
// early, while the graph data is still being fetched.
function preloadGraphvizEngine() {
  if (!enginePromise) {
    const attempt = Promise.all(ENGINE_SCRIPTS.map(loadScript)).then(() => undefined);
    enginePromise = attempt;
    attempt.catch(() => {
      // Forget a failed attempt entirely, so "Try again" really retries.
      for (const src of ENGINE_SCRIPTS) {
        scriptLoads.delete(src);
        scriptElements.get(src)?.remove();
        scriptElements.delete(src);
      }
      if (enginePromise === attempt) enginePromise = null;
    });
  }
  return enginePromise;
}

let importGraphPromise = null;

// The module import graph, fetched once per page load and shared by every caller.
function loadImportGraphDot() {
  if (!importGraphPromise) {
    const attempt = fetch(`${site.origin}/my_graph.dot`).then((response) => {
      if (!response.ok) throw new Error("Failed to load the import graph");
      return response.text();
    });
    importGraphPromise = attempt;
    attempt.catch(() => {
      if (importGraphPromise === attempt) importGraphPromise = null;
    });
  }
  return importGraphPromise;
}

// The graph with a link to GitHub on every node and, when the exemption list is known,
// red for files on it and green for files off it.
async function buildDot(files) {
  const undocumented = files && new Set(files);
  const dotText = await loadImportGraphDot();
  return dotText.replace(/"([^"]+)"\s*\[([^\]]*)\]/g, (match, name, attrs) => {
    const path = name.replace(/\./g, "/") + ".lean";
    let newAttrs = attrs + `, URL="${sourceUrl(path)}"`;
    if (undocumented) {
      const fillColor = undocumented.has(path) ? "#FFCCCC" : "#CCFFCC";
      if (newAttrs.includes("fillcolor=")) {
        newAttrs = newAttrs.replace(/fillcolor="[^"]+"/, `fillcolor="${fillColor}"`);
      } else if (newAttrs.includes("style=")) {
        newAttrs += `, fillcolor="${fillColor}"`;
      } else {
        newAttrs += `, style=filled, fillcolor="${fillColor}"`;
      }
    }
    return `"${name}" [${newAttrs}]`;
  });
}

const MATCH_STROKE = "var(--accent)";
const SELECTED_STROKE = "#16a34a";
const HIGHLIGHT_WIDTH = "3";
const READ_SCALE = 1.4;
const ZOOM_STEP = 1.4;
const ZOOM_EXTENT = [0.001, 12];
// Below this scale node labels are unreadable smudges, so a graph that would need to
// shrink further to fit entirely is fitted by height instead.
const MIN_LEGIBLE_SCALE = 0.15;
const FIT_PADDING = 0.94;

function setHighlight(el, stroke) {
  const shape = el.querySelector("circle, ellipse, polygon");
  if (!shape) return;
  // Inline style rather than attributes: the stylesheet styles the stroke, and a
  // stylesheet rule beats a presentation attribute.
  if (stroke) {
    shape.style.stroke = stroke;
    shape.style.strokeWidth = HIGHLIGHT_WIDTH;
  } else {
    shape.style.removeProperty("stroke");
    shape.style.removeProperty("stroke-width");
  }
}

// Draws a Graphviz graph that can be panned, zoomed and searched.
//   getDot        returns a promise of the dot source; null while it is not known yet
//   label         the graph's name for screen readers
//   emptyMessage  shown instead of a blank canvas when the dot source has no nodes
function GraphvizView({ getDot, label, emptyMessage = "No modules match this selection." }) {
  const containerRef = useRef(null);
  const graphvizRef = useRef(null);
  const lastFit = useRef(null);
  const nodeIndexRef = useRef([]);
  const highlightedRef = useRef([]);
  const selectedRef = useRef(null);
  const lastClickedNode = useRef(null);
  // Whether the view has already been moved to the current search's match.
  const jumpedRef = useRef(false);

  const [error, setError] = useState(null);
  const [stage, setStage] = useState("engine");
  const [nodeCount, setNodeCount] = useState(null);
  const [cropped, setCropped] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const loading = stage !== "done";
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState([]);
  const [matchIndex, setMatchIndex] = useState(0);
  const [searched, setSearched] = useState(false);
  const [selected, setSelected] = useState(null);
  const helpId = useId();

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  // Keep the drawn highlight in step with the state: matches get a blue outline, the
  // selected node (from either search or a click) gets green and wins if it is also a match.
  useEffect(() => {
    for (const el of highlightedRef.current) setHighlight(el, null);
    const styled = [];
    for (const match of matches) {
      if (selected && match.el === selected.el) continue;
      setHighlight(match.el, MATCH_STROKE);
      styled.push(match.el);
    }
    if (selected) {
      setHighlight(selected.el, SELECTED_STROKE);
      styled.push(selected.el);
    }
    highlightedRef.current = styled;
  }, [matches, selected]);

  const jumpToEntry = useCallback((entry, scale) => {
    const gv = graphvizRef.current;
    const zoomBehavior = gv?.zoomBehavior();
    const zoomSelection = gv?.zoomSelection();
    if (!zoomBehavior || !zoomSelection || !containerRef.current) return;

    const bbox = entry.el.getBBox();
    const nodeX = bbox.x + bbox.width / 2;
    const nodeY = bbox.y + bbox.height / 2;
    const cw = containerRef.current.clientWidth;
    const ch = containerRef.current.clientHeight;
    const transform = window.d3.zoomIdentity.translate(cw / 2, ch / 2).scale(scale ?? READ_SCALE).translate(-nodeX, -nodeY);
    zoomBehavior.transform(zoomSelection, transform);
  }, []);

  const runSearch = useCallback((raw) => {
    jumpedRef.current = false;
    const q = raw.trim().toLowerCase();
    setSearched(q.length > 0);
    if (!q) {
      setMatches([]);
      setMatchIndex(0);
      return;
    }
    const found = nodeIndexRef.current.filter((node) => node.name.toLowerCase().includes(q));
    setMatches(found);
    setMatchIndex(0);
    // Select the first hit so there is always a clear "current" match, but don't move the
    // view until the reader asks to (Enter). With no hit, clear the selection so Enter
    // cannot jump to a stale node.
    setSelected(found[0] ?? null);
  }, []);

  const goToMatch = useCallback((delta) => {
    if (matches.length === 0) return;
    const next = (matchIndex + delta + matches.length) % matches.length;
    setMatchIndex(next);
    setSelected(matches[next]);
    jumpToEntry(matches[next]);
    jumpedRef.current = true;
  }, [matches, matchIndex, jumpToEntry]);

  const zoomBy = useCallback((factor) => {
    const gv = graphvizRef.current;
    const zoomBehavior = gv?.zoomBehavior();
    const zoomSelection = gv?.zoomSelection();
    if (!zoomBehavior || !zoomSelection || !containerRef.current) return;
    zoomBehavior.scaleBy(zoomSelection, factor, [containerRef.current.clientWidth / 2, containerRef.current.clientHeight / 2]);
  }, []);

  // Clicking a node is a two-step confirm: the first click just selects it (green
  // highlight and the panel below the search box) without navigating, so exploring the
  // graph can't accidentally send you to GitHub. Clicking the same, already-selected node
  // again opens it. The events are delegated because the nodes are drawn after React mounts.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    function handleClick(e) {
      const target = e.target;
      // Some Graphviz layouts put the visible label beside the link.
      let nodeG = target?.closest("g.node") ?? null;
      // On a phone the fitted nodes can be only a few pixels across. If a tap lands just
      // outside them, choose the nearest centre within 9 px.
      const svg = target?.closest("svg");
      if (!nodeG && svg && e.detail > 0 && window.matchMedia("(pointer: coarse)").matches) {
        const graph = svg.querySelector("g.graph");
        const [x, y] = window.d3.pointer(e, graph);
        let nearest = 9 / window.d3.zoomTransform(svg).k;
        for (const glyph of svg.querySelectorAll("g.node circle, g.node ellipse")) {
          const distance = Math.hypot(glyph.cx.baseVal.value - x, glyph.cy.baseVal.value - y);
          if (distance < nearest) {
            nearest = distance;
            nodeG = glyph.closest("g.node");
          }
        }
      }
      if (!nodeG || !container.contains(nodeG)) return;
      const entry = nodeIndexRef.current.find((node) => node.el === nodeG);
      if (!entry) return;
      e.preventDefault();
      if (lastClickedNode.current === entry.el && selectedRef.current?.el === entry.el && entry.href) {
        window.open(entry.href, "_blank", "noopener,noreferrer");
      } else {
        lastClickedNode.current = entry.el;
        setSelected(entry);
      }
    }

    container.addEventListener("click", handleClick);
    return () => container.removeEventListener("click", handleClick);
  }, []);

  // Prioritise readable labels, and flag any cropping in the help line.
  const fitTransform = useCallback(() => {
    const container = containerRef.current;
    const graphG = container?.querySelector("svg g");
    if (!container || !graphG || !window.d3) return null;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (cw === 0 || ch === 0) return null;
    const bbox = graphG.getBBox();
    const widthFit = (cw / (bbox.width || 1)) * FIT_PADDING;
    const heightFit = (ch / (bbox.height || 1)) * FIT_PADDING;
    const contain = Math.min(widthFit, heightFit);
    const wanted = contain >= MIN_LEGIBLE_SCALE ? contain : heightFit;
    const scale = Math.min(READ_SCALE, Math.max(ZOOM_EXTENT[0], wanted));
    setCropped(bbox.width * scale > cw + 1 || bbox.height * scale > ch + 1);
    return window.d3.zoomIdentity
      .translate(cw / 2, ch / 2)
      .scale(scale)
      .translate(-(bbox.x + bbox.width / 2), -(bbox.y + bbox.height / 2));
  }, []);

  const resetView = useCallback(() => {
    const gv = graphvizRef.current;
    const zoomBehavior = gv?.zoomBehavior();
    const zoomSelection = gv?.zoomSelection();
    // Recomputed rather than replayed, so it is still a fit if the window has been
    // resized since the graph was drawn.
    const transform = fitTransform();
    if (!zoomBehavior || !zoomSelection || !transform) return;
    lastFit.current = transform;
    zoomBehavior.transform(zoomSelection, transform);
  }, [fitTransform]);

  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;
    setError(null);
    setStage("engine");
    setNodeCount(null);
    setCropped(false);
    setSelected(null);
    setMatches([]);
    setMatchIndex(0);
    setQuery("");
    setSearched(false);

    let observer;

    function prepareSvg(svg) {
      if (label) svg.setAttribute("aria-label", label);
      // Pan and zoom use panel pixels.
      svg.removeAttribute("viewBox");
      svg.setAttribute("width", "100%");
      svg.setAttribute("height", "100%");

      const entries = [];
      for (const node of svg.querySelectorAll("g.node")) {
        const name = node.querySelector(":scope > title")?.textContent;
        if (!name) continue;
        const link = node.querySelector("a");
        const href = link?.getAttribute("xlink:href") ?? link?.getAttribute("href") ?? "";
        entries.push({ name, el: node, href });
      }
      nodeIndexRef.current = entries;
      setNodeCount(entries.length);
      const gv = graphvizRef.current;
      resetView();
      if (container) {
        observer?.disconnect();
        observer = new ResizeObserver(() => {
          // d3 stores the exact last applied transform on the zoom selection. Any pan,
          // pinch, search jump or zoom button replaces that object.
          const current = window.d3.zoomTransform(gv.zoomSelection().node());
          if (!lastFit.current || current === lastFit.current) resetView();
        });
        observer.observe(container);
      }
      setStage("done");
    }

    async function run() {
      if (!getDot || !container) return;
      try {
        const [dot] = await Promise.all([getDot(), preloadGraphvizEngine()]);
        if (cancelled) return;
        const count = (dot.match(/^\s*"[^"]+"\s*\[/gm) ?? []).length;
        setNodeCount(count);
        if (count === 0) {
          setStage("done");
          return;
        }

        setStage("layout");
        const gv = window.d3.select(container).graphviz().zoom(true).zoomScaleExtent(ZOOM_EXTENT).engine("dot");
        graphvizRef.current = gv;
        gv.onerror((message) => {
          if (cancelled) return;
          console.error(message);
          setError("The graph could not be laid out.");
          setStage("done");
        });
        gv.on("end", () => {
          const svg = container.querySelector("svg");
          if (!cancelled && svg) prepareSvg(svg);
        });
        gv.renderDot(dot);
      } catch (err) {
        if (!cancelled) {
          console.error(err);
          setError("The graph could not be loaded.");
          setStage("done");
        }
      }
    }

    run();
    return () => {
      cancelled = true;
      observer?.disconnect();
      lastClickedNode.current = null;
      lastFit.current = null;
      // Each d3-graphviz instance owns a web worker holding its own copy of Graphviz;
      // without this every redraw of the graph would leave one running.
      try {
        graphvizRef.current?.destroy();
      } catch {
        // already torn down
      }
      graphvizRef.current = null;
      nodeIndexRef.current = [];
      highlightedRef.current = [];
      container?.replaceChildren();
    };
  }, [getDot, label, attempt, resetView]);

  const showGraph = !loading && !error && nodeCount !== 0;

  return (
    <div className="gv-view">
      <div className="gv-search">
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            runSearch(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            // The first Enter shows the current match; after that Enter and Shift+Enter
            // step through the rest.
            if (!jumpedRef.current) {
              if (selected) jumpToEntry(selected);
              jumpedRef.current = true;
            } else if (matches.length > 1) {
              goToMatch(e.shiftKey ? -1 : 1);
            } else if (selected) {
              jumpToEntry(selected);
            }
          }}
          placeholder="Search for a module…"
          aria-label="Search for a module"
          aria-describedby={helpId}
          disabled={!showGraph}
        />
        {searched && (
          <span role="status" className="gv-count">
            {matches.length === 0 ? "No matches" : `${matchIndex + 1} / ${matches.length}`}
          </span>
        )}
        {matches.length > 1 && (
          <div className="gv-steps">
            <button type="button" onClick={() => goToMatch(-1)} aria-label="Previous match" title="Previous match (Shift+Enter)">←</button>
            <button type="button" onClick={() => goToMatch(1)} aria-label="Next match" title="Next match (Enter)">→</button>
          </div>
        )}
      </div>

      {selected && (
        <div className="gv-selected">
          <span className="gv-selected-dot" style={{ background: SELECTED_STROKE }} aria-hidden="true" />
          <span className="gv-selected-name">{selected.name}</span>
          <span className="gv-selected-actions">
            <button type="button" onClick={() => jumpToEntry(selected)}>Center</button>
            {selected.href && (
              <a href={selected.href} target="_blank" rel="noopener noreferrer">View on GitHub →</a>
            )}
          </span>
        </div>
      )}

      <div className="gv-canvas" aria-busy={loading}>
        {loading && !error && (
          <div role="status" className="gv-status">
            <span aria-hidden="true" className="gv-spinner" />
            <span>
              {stage === "engine"
                ? "Loading graph…"
                : `Laying out ${nodeCount ?? ""} ${nodeCount === 1 ? "module" : "modules"}…`}
            </span>
          </div>
        )}
        {error && (
          <div role="alert" className="gv-status">
            <span className="gv-error">{error}</span>
            <button type="button" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
          </div>
        )}
        {!loading && !error && nodeCount === 0 && (
          <div role="status" className="gv-status">{emptyMessage}</div>
        )}
        <div ref={containerRef} className="gv-stage" />

        {showGraph && (
          <div className="gv-controls">
            <button type="button" onClick={() => zoomBy(ZOOM_STEP)} aria-label="Zoom in" title="Zoom in">+</button>
            <button type="button" onClick={() => zoomBy(1 / ZOOM_STEP)} aria-label="Zoom out" title="Zoom out">−</button>
            <button type="button" onClick={resetView} className="gv-reset" aria-label="Reset view" title="Reset view">⟲</button>
          </div>
        )}
      </div>

      {showGraph && (
        <p id={helpId} className="gv-help">
          {nodeCount} {nodeCount === 1 ? "module" : "modules"}
          {cropped ? ", not all in view. Drag to pan, scroll to zoom." : ". Drag to pan, scroll to zoom."}{" "}
          Click a module to select it.
        </p>
      )}
    </div>
  );
}

// The "Import graph" part of the Documentation Guide.
export default function ImportGraph() {
  // undefined while the exemption list is loading, null if it could not be loaded.
  const [files, setFiles] = useState();

  useEffect(() => {
    // The graph needs three things: the engine, the import graph, and the exemption list
    // from GitHub. Ask for all three at once.
    preloadGraphvizEngine().catch(() => {});
    loadImportGraphDot().catch(() => {});

    const controller = new AbortController();
    let unmounted = false;
    // The list only colours the graph, so don't let a slow or blocked
    // raw.githubusercontent.com hold the graph back indefinitely.
    const timeout = setTimeout(() => controller.abort(), 8000);
    fetchExemptions(controller.signal)
      .then((paths) => {
        if (!unmounted) setFiles(paths);
      })
      .catch(() => {
        if (!unmounted) setFiles(null);
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      unmounted = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  // null until the exemption list has loaded or failed: the graph shows its loading
  // state at full size meanwhile, so the page doesn't jump.
  const getDot = useMemo(() => (files === undefined ? null : () => buildDot(files)), [files]);

  return (
    <Section id="import-graph" title="Import graph">
      <p className="gv-intro">
        See which Lean files import each other.{" "}
        {files && (
          <>
            <span className="gv-red">Red nodes</span> are on the exemption list.{" "}
            <span className="gv-green">Green nodes</span> are outside it.{" "}
          </>
        )}
        An arrow from A to B means B imports A.
      </p>
      <GraphvizView getDot={getDot} label="Lean module import graph" emptyMessage="The import graph is empty." />
    </Section>
  );
}
