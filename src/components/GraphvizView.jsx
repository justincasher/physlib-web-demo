// A Graphviz graph of Lean modules that can be panned, zoomed and searched, with every
// mode the Dependency Graphs page uses: the precomputed library overview, the packed
// layout, tracing a module's imports, and choosing a module or a grouped subject.
// Styled by src/styles/graphviz-view.css.
//
// The graph engine (d3, Graphviz compiled to WebAssembly, and d3-graphviz) and the graph
// itself (my_graph.dot) are static files of this site, under public/graph-assets/ and
// public/. They are loaded with <script> tags and fetch when a graph is first drawn.
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { SUBJECT_COLORS } from "../lib/dependency-graph.mjs";
import { overviewFilename } from "../lib/dependency-overview.mjs";
import "../styles/graphviz-view.css";

// Keyed by src, so repeat calls - e.g. React Strict Mode's dev-only
// mount/unmount/remount cycle - await the *same* load rather than each
// racing to check "is a <script> tag already in the DOM", which is true
// well before that tag's own load event has actually fired.
const scriptLoads = new Map();
const scriptElements = new Map();

function loadScript(src) {
  let promise = scriptLoads.get(src);
  if (!promise) {
    promise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      // A script inserted from JS is async by default, i.e. runs whenever it
      // arrives. async=false keeps the *download* parallel but makes the
      // browser execute these in insertion order, so the three engine
      // scripts below can all be requested at once.
      s.async = false;
      s.onload = () => resolve();
      s.onerror = () => {
        s.remove();
        scriptLoads.delete(src);
        scriptElements.delete(src);
        reject(new Error(`Failed to load ${src}`));
      };
      scriptElements.set(src, s);
      document.head.appendChild(s);
    });
    scriptLoads.set(src, promise);
  }
  return promise;
}

// Order matters: d3-graphviz expects window.d3 to exist when it runs. The
// @hpcc-js/wasm tag is there for d3-graphviz's web worker, which finds this
// <script> by its src and importScripts() it, so dot layout runs off the
// main thread.
const ENGINE_SCRIPTS = [
  "/graph-assets/d3.min.js",
  "/graph-assets/@hpcc-js/wasm-graphviz.umd.js",
  "/graph-assets/d3-graphviz.min.js",
];

let localEngine = null;
function loadLayoutEngine() {
  if (!localEngine) {
    const pending = loadScript(ENGINE_SCRIPTS[1]).then(() => window["@hpcc-js/wasm"].Graphviz.load());
    localEngine = pending;
    pending.catch(() => { if (localEngine === pending) localEngine = null; });
  }
  return localEngine;
}

let enginePromise = null;

// Start downloading the site's pinned graph engine. Safe to call more than once, and
// safe to call early - e.g. on mount, while the graph data is still being fetched - so
// the two downloads overlap instead of running back to back.
export function preloadGraphvizEngine() {
  if (!enginePromise) {
    const attempt = Promise.all(ENGINE_SCRIPTS.map(loadScript)).then(() => undefined);
    enginePromise = attempt;
    attempt.catch(() => {
      // Forget a failed attempt entirely (including scripts that did load
      // but ran without their dependency), so "Try again" really retries.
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

function parseOverview(source) {
  const doc = new DOMParser().parseFromString(source, "image/svg+xml");
  const svg = doc.documentElement;
  if (!(svg instanceof SVGSVGElement) || !svg.querySelector("g.graph g.node")) return null;
  return document.importNode(svg, true);
}

// The two library overviews are laid out ahead of time and kept beside the engine, named
// by a hash of the DOT they draw. A missing or stale file is not an error: the graph is
// then laid out in the browser instead. (A static host may answer a missing file with
// its HTML page; parseOverview rejects that too.)
async function fetchOverview(dot, signal) {
  try {
    const response = await fetch(`/graph-assets/${overviewFilename(dot)}`, { signal });
    if (!response.ok) return null;
    return parseOverview(await response.text());
  } catch {
    return null;
  }
}

let importGraphPromise = null;

// The module import graph (public/my_graph.dot), fetched once per page load and shared
// by every caller.
export function loadImportGraphDot() {
  if (!importGraphPromise) {
    const attempt = fetch("/my_graph.dot").then((response) => {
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

const MATCH_STROKE = "var(--accent)";
const SELECTED_STROKE = "var(--dgv-selected)";
const HIGHLIGHT_WIDTH = "3";
const READ_SCALE = 1.4;
const ZOOM_STEP = 1.4;
const ZOOM_EXTENT = [0.001, 12];
// Below this scale node labels are unreadable smudges, so a graph that would
// need to shrink further to fit entirely is fitted by height instead.
const MIN_LEGIBLE_SCALE = 0.15;
// Module labels use 13 graph units. At less than 10 screen pixels, use the
// available space to show the subject colors and the connections between them.
const MODULE_LABEL_SCALE = 10 / 13;
const FIT_PADDING = 0.94;
// Tall enough to be useful, never taller than the viewport, and capped so it
// doesn't swallow a large monitor.
const DEFAULT_HEIGHT = "clamp(22rem, 70vh, 46rem)";

// One colour per subject, taken from the same table the graph's DOT is written from.
const TOPIC_CSS = Object.entries(SUBJECT_COLORS)
  .map(([name, color]) => `.dgv-canvas .topic-${name} { --topic-color: ${color}; }`)
  .join("\n");

function indexModuleEdges(svg, scaleArrows) {
  const neighbors = new Map();
  function add(name, link) {
    const edges = neighbors.get(name);
    if (edges) edges.push(link);
    else neighbors.set(name, [link]);
  }
  for (const edge of svg.querySelectorAll("g.edge")) {
    const [from, to] = (edge.querySelector(":scope > title")?.textContent ?? "").split("->");
    if (!from || !to) continue;
    add(from, { edge, direction: "dgv-outgoing" });
    add(to, { edge, direction: "dgv-incoming" });
    if (!scaleArrows) continue;
    // Graphviz draws its shaft to the base of the triangular arrow, whose
    // second point is the tip. Keep the shaft connected at any screen size.
    const polygon = edge.querySelector("polygon");
    const path = edge.querySelector("path");
    if (!polygon || polygon.points.numberOfItems < 3 || !path) continue;
    const tip = polygon.points.getItem(1);
    polygon.style.transformOrigin = `${tip.x}px ${tip.y}px`;
    path.setAttribute("d", `${path.getAttribute("d")} L${tip.x},${tip.y}`);
  }
  let activeName = null;
  let active = [];
  return (name) => {
    if (name === activeName) return;
    activeName = name;
    for (const { edge, direction } of active) edge.classList.remove(direction);
    active = name ? neighbors.get(name) ?? [] : [];
    for (const { edge, direction } of active) edge.classList.add(direction);
    svg.classList.toggle("dgv-trace", active.length > 0);
  };
}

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

// Props:
//   getDot          produces the dot source to draw. Pass null while the caller doesn't
//                   know yet what to draw: the view then shows its loading state at full
//                   size (so nothing below it jumps when the graph arrives).
//   overview        the library overview: use the precomputed drawing when there is one,
//                   always fit it in the panel, and hide module labels when zoomed out
//   packedLayout    lay the graph out as the compact hierarchy of dependency-layout.mjs
//   fitAll          always fit the whole graph in the panel
//   selectedModule  the module to show as selected
//   onSelectModule  called with a module's name when it is selected
//   onOpenSubject   called with a subject's name when its grouped node is chosen
//   height          the panel's height, as CSS
//   label           the drawing's accessible name
//   emptyMessage    shown instead of a blank canvas when the dot source has no nodes
export default function GraphvizView({
  getDot,
  overview = false,
  packedLayout = false,
  fitAll = false,
  selectedModule,
  onSelectModule,
  onOpenSubject,
  height = DEFAULT_HEIGHT,
  label,
  emptyMessage = "No modules match this selection.",
}) {
  const containerRef = useRef(null);
  const graphvizRef = useRef(null);
  const lastFit = useRef(null);
  const nodeIndexRef = useRef([]);
  const highlightLinks = useRef(null);
  const highlightedRef = useRef([]);
  const selectedRef = useRef(null);
  const lastClickedNode = useRef(null);
  const requestedModule = useRef(selectedModule);
  // Whether the view has already been moved to the current search's match.
  const jumpedRef = useRef(false);

  const [error, setError] = useState(null);
  const [stage, setStage] = useState("engine");
  const [nodeCount, setNodeCount] = useState(null);
  const [subjectCount, setSubjectCount] = useState(0);
  const [cropped, setCropped] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const loading = stage !== "done";
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState([]);
  const [matchIndex, setMatchIndex] = useState(0);
  const [searched, setSearched] = useState(false);
  const [selected, setSelected] = useState(null);
  const helpId = useId();
  const directional = overview || !!onSelectModule || !!onOpenSubject;
  const packed = overview || packedLayout;

  useEffect(() => {
    requestedModule.current = selectedModule;
    if (selectedModule !== undefined) {
      const entry = nodeIndexRef.current.find((node) => node.name === selectedModule);
      setSelected(entry ?? null);
    }
  }, [selectedModule]);

  useEffect(() => {
    selectedRef.current = selected;
    highlightLinks.current?.(selected?.name ?? null);
  }, [selected]);

  const selectModule = useCallback((entry) => {
    setSelected(entry);
    if (entry) onSelectModule?.(entry.name);
  }, [onSelectModule]);

  // Keep the DOM highlight in sync with React state: matches get an accent
  // outline, the selected node (from either search or a click) gets its own
  // colour and wins if it's also a match.
  useEffect(() => {
    for (const el of highlightedRef.current) setHighlight(el, null);
    const styled = [];
    for (const m of matches) {
      if (selected && m.el === selected.el) continue;
      setHighlight(m.el, MATCH_STROKE);
      styled.push(m.el);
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
    const targetScale = scale ?? READ_SCALE;

    const transform = window.d3.zoomIdentity
      .translate(cw / 2, ch / 2)
      .scale(targetScale)
      .translate(-nodeX, -nodeY);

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
    const found = nodeIndexRef.current.filter((n) => n.name.toLowerCase().includes(q));
    setMatches(found);
    setMatchIndex(0);
    // Select the first hit so there's always a clear "current" match, but
    // don't move the view until the user explicitly asks to (Enter).
    // With no hit, clear the selection so Enter cannot jump to a stale node.
    setSelected(found[0] ?? null);
  }, []);

  const goToMatch = useCallback((delta) => {
    if (matches.length === 0) return;
    const next = (matchIndex + delta + matches.length) % matches.length;
    setMatchIndex(next);
    selectModule(matches[next]);
    jumpToEntry(matches[next]);
    jumpedRef.current = true;
  }, [matches, matchIndex, jumpToEntry, selectModule]);

  const zoomBy = useCallback((factor) => {
    const gv = graphvizRef.current;
    const zoomBehavior = gv?.zoomBehavior();
    const zoomSelection = gv?.zoomSelection();
    if (!zoomBehavior || !zoomSelection || !containerRef.current) return;
    const point = [containerRef.current.clientWidth / 2, containerRef.current.clientHeight / 2];
    zoomBehavior.scaleBy(zoomSelection, factor, point);
  }, []);

  // Clicking a graph node is a two-step confirm: the first click just
  // selects it (highlight + info panel below the search box) without
  // navigating, so panning/exploring the graph can't accidentally send you
  // to GitHub. Clicking the *same*, already-selected node again opens it.
  // Delegate events because the SVG nodes are inserted after React mounts.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    function handleClick(e) {
      const target = e.target;
      // Some Graphviz layouts put the visible label beside the link.
      let nodeG = target?.closest("g.node") ?? null;
      // On a phone the fitted circles can be only a few pixels across. If a
      // tap lands just outside them, choose the nearest center within 9 px.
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
      const subject = nodeG.getAttribute("data-subject");
      if (subject) {
        e.preventDefault();
        onOpenSubject?.(subject);
        return;
      }
      const entry = nodeIndexRef.current.find((n) => n.el === nodeG);
      if (!entry) return;
      e.preventDefault();
      if (lastClickedNode.current === entry.el && selectedRef.current?.el === entry.el && entry.href) {
        window.open(entry.href, "_blank", "noopener,noreferrer");
      } else {
        lastClickedNode.current = entry.el;
        selectModule(entry);
      }
    }

    function handleKey(e) {
      if (e.key !== " " && e.key !== "Enter") return;
      const subject = e.target?.closest("g.node")?.getAttribute("data-subject");
      if (!subject) return;
      e.preventDefault();
      onOpenSubject?.(subject);
    }
    container.addEventListener("click", handleClick);
    container.addEventListener("keydown", handleKey);
    return () => {
      container.removeEventListener("click", handleClick);
      container.removeEventListener("keydown", handleKey);
    };
  }, [onOpenSubject, selectModule]);

  // The library overview always fits in the panel. For focused graphs,
  // prioritize readable labels and flag any cropping in the controls.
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
    const wanted = overview || fitAll || contain >= MIN_LEGIBLE_SCALE ? contain : heightFit;
    const scale = Math.min(READ_SCALE, Math.max(ZOOM_EXTENT[0], wanted));
    setCropped(bbox.width * scale > cw + 1 || bbox.height * scale > ch + 1);
    return window.d3.zoomIdentity
      .translate(cw / 2, ch / 2)
      .scale(scale)
      .translate(-(bbox.x + bbox.width / 2), -(bbox.y + bbox.height / 2));
  }, [overview, fitAll]);

  const resetView = useCallback(() => {
    const gv = graphvizRef.current;
    const zoomBehavior = gv?.zoomBehavior();
    const zoomSelection = gv?.zoomSelection();
    // Recomputed rather than replayed, so it is still a fit if the window
    // has been resized since the graph was drawn.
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
    setSubjectCount(0);
    setCropped(false);
    setSelected(null);
    setMatches([]);
    setMatchIndex(0);
    setQuery("");
    setSearched(false);

    const controller = new AbortController();
    let observer;

    function prepareSvg(svg) {
      if (label) svg.setAttribute("aria-label", label);
      // Pan and zoom use panel pixels on both the precomputed and live layouts.
      svg.removeAttribute("viewBox");
      svg.setAttribute("width", "100%");
      svg.setAttribute("height", "100%");

      const entries = [];
      let collapsed = 0;
      for (const node of svg.querySelectorAll("g.node")) {
        const name = node.querySelector(":scope > title")?.textContent;
        if (!name) continue;
        const link = node.querySelector("a");
        if (name.startsWith("subject:")) {
          collapsed++;
          const subject = name.slice("subject:".length);
          node.setAttribute("data-subject", subject);
          link?.setAttribute("role", "button");
          link?.setAttribute("tabindex", "0");
          link?.setAttribute("aria-label", `Expand ${subject.replace(/([a-z])([A-Z])/g, "$1 $2")} modules`);
          continue;
        }
        const href = link?.getAttribute("xlink:href") ?? link?.getAttribute("href") ?? "";
        entries.push({ name, el: node, href });
      }
      nodeIndexRef.current = entries;
      setSubjectCount(collapsed);
      setNodeCount(entries.length);
      if (requestedModule.current) {
        setSelected(entries.find((entry) => entry.name === requestedModule.current) ?? null);
      }
      const gv = graphvizRef.current;
      if (directional) {
        const highlight = indexModuleEdges(svg, packed);
        highlightLinks.current = highlight;
        const trace = (target) => {
          const name = target instanceof Element && svg.contains(target)
            ? target.closest("g.node")?.querySelector(":scope > title")?.textContent : null;
          highlight(name ?? selectedRef.current?.name ?? null);
        };
        svg.addEventListener("pointerover", (event) => trace(event.target));
        svg.addEventListener("pointerleave", () => trace(null));
        svg.addEventListener("focusin", (event) => trace(event.target));
        svg.addEventListener("focusout", (event) => trace(event.relatedTarget));
      }
      if (packed) {
        svg.classList.add("dgv-directional");
        let lastScale = 0;
        gv.zoomBehavior().on("zoom.presentation", (event) => {
          const scale = event.transform.k;
          if (scale === lastScale) return;
          lastScale = scale;
          svg.classList.toggle("dgv-overview-distant", overview && scale < MODULE_LABEL_SCALE);
          // The DOT specifies arrowsize=0.7 (seven graph units long).
          svg.style.setProperty("--dgv-head-scale", String(3 / (7 * scale)));
          svg.style.setProperty("--dgv-active-head-scale", String(7 / (7 * scale)));
        });
      }
      resetView();
      if (container) {
        observer?.disconnect();
        observer = new ResizeObserver(() => {
          // D3 stores the exact last applied transform on the zoom selection.
          // Any pan, pinch, search jump, or zoom button replaces that object.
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
        const data = getDot();
        const [dot, cachedSvg] = await Promise.all([
          data,
          overview ? data.then((source) => fetchOverview(source, controller.signal)) : null,
          packed ? loadScript(ENGINE_SCRIPTS[0]) : preloadGraphvizEngine(),
        ]);
        if (cancelled) return;
        const count = (dot.match(/^\s*"[^"]+"\s*\[/gm) ?? []).length;
        setNodeCount(count);
        if (count === 0) {
          setStage("done");
          return;
        }

        if (packed) {
          let svg = cachedSvg;
          if (!svg) {
            setStage("layout");
            const [{ layoutOverview }, engine] = await Promise.all([
              import("../lib/dependency-layout.mjs"), loadLayoutEngine(),
            ]);
            if (cancelled) return;
            svg = parseOverview(layoutOverview(engine, dot));
            if (!svg) throw new Error("Invalid dependency overview");
          }
          container.replaceChildren(svg);
          const selection = window.d3.select(svg);
          const graph = selection.select("g.graph");
          const zoom = window.d3.zoom().scaleExtent(ZOOM_EXTENT)
            .on("zoom", (event) => {
              graph.attr("transform", event.transform.toString());
            });
          selection.call(zoom);
          graphvizRef.current = {
            zoomBehavior: () => zoom,
            zoomSelection: () => selection,
            destroy: () => selection.on(".zoom", null),
          };
          prepareSvg(svg);
          return;
        }

        setStage("layout");
        const gv = window.d3.select(container).graphviz()
          .zoom(true)
          .zoomScaleExtent(ZOOM_EXTENT)
          .engine("dot");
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
      controller.abort();
      observer?.disconnect();
      highlightLinks.current = null;
      lastClickedNode.current = null;
      lastFit.current = null;
      // Each d3-graphviz instance owns a web worker holding its own copy of
      // the Graphviz wasm; without this every re-render of the graph (and
      // every visit to the page) would leave one running.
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
  }, [getDot, overview, packed, directional, label, attempt, resetView]);

  const showGraph = !loading && !error && nodeCount !== 0;

  return (
    <div className="dgv-view">
      <style>{TOPIC_CSS}</style>
      <div className="dgv-search">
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
            // First Enter shows the current match; after that Enter and
            // Shift+Enter step through the rest.
            if (!jumpedRef.current) {
              if (selected) {
                selectModule(selected);
                jumpToEntry(selected);
              }
              jumpedRef.current = true;
            } else if (matches.length > 1) {
              goToMatch(e.shiftKey ? -1 : 1);
            } else if (selected) {
              selectModule(selected);
              jumpToEntry(selected);
            }
          }}
          placeholder="Search for a module…"
          aria-label="Search for a module"
          aria-describedby={helpId}
          disabled={!showGraph}
        />
        {searched && (
          <span role="status" className="dgv-count">
            {matches.length === 0 ? "No matches" : `${matchIndex + 1} / ${matches.length}`}
          </span>
        )}
        {matches.length > 1 && (
          <div className="dgv-steps">
            <button type="button" onClick={() => goToMatch(-1)} aria-label="Previous match" title="Previous match (Shift+Enter)">←</button>
            <button type="button" onClick={() => goToMatch(1)} aria-label="Next match" title="Next match (Enter)">→</button>
          </div>
        )}
      </div>

      {selected && (
        <div className="dgv-selected">
          <span className="dgv-selected-dot" aria-hidden="true" />
          <span className="dgv-selected-name">{selected.name}</span>
          <span className="dgv-selected-actions">
            <button type="button" onClick={() => jumpToEntry(selected)}>Center</button>
            {selected.href && (
              <a href={selected.href} target="_blank" rel="noopener noreferrer">View on GitHub →</a>
            )}
          </span>
        </div>
      )}

      {showGraph && directional && (
        <p className="dgv-legend">
          <span className="dgv-legend-rule">Prerequisite → importing module</span>
          <span><span aria-hidden="true" className="dgv-legend-incoming">━━▶ </span>Imports of selected module</span>
          <span><span aria-hidden="true" className="dgv-legend-outgoing">━━▶ </span>Modules that import it</span>
        </p>
      )}
      <div
        className={`dgv-canvas ${overview ? "is-overview" : ""}`}
        style={{ height }}
        aria-busy={loading}
      >
        {loading && !error && (
          <div role="status" className="dgv-status">
            <span aria-hidden="true" className="dgv-spinner" />
            <span>
              {stage === "engine"
                ? "Loading graph…"
                : `Laying out ${nodeCount ?? ""} ${nodeCount === 1 ? "module" : "modules"}…`}
            </span>
          </div>
        )}
        {error && (
          <div role="alert" className="dgv-status">
            <span className="dgv-error">{error}</span>
            <button type="button" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
          </div>
        )}
        {!loading && !error && nodeCount === 0 && (
          <div role="status" className="dgv-status">{emptyMessage}</div>
        )}
        <div ref={containerRef} className="dgv-stage" />

        {showGraph && (
          <div className="dgv-controls">
            <button type="button" onClick={() => zoomBy(ZOOM_STEP)} aria-label="Zoom in" title="Zoom in">+</button>
            <button type="button" onClick={() => zoomBy(1 / ZOOM_STEP)} aria-label="Zoom out" title="Zoom out">−</button>
            <button type="button" onClick={resetView} className="dgv-reset" aria-label="Reset view" title="Reset view">⟲</button>
          </div>
        )}
      </div>

      {showGraph && (
        <p id={helpId} className="dgv-help">
          {nodeCount} {subjectCount > 0 && "individual "}{nodeCount === 1 ? "module" : "modules"}
          {subjectCount > 0 && ` · ${subjectCount} grouped ${subjectCount === 1 ? "subject" : "subjects"}`}
          {cropped
            ? ", not all in view. Drag to pan, scroll to zoom."
            : ". Drag to pan, scroll to zoom."}{" "}
          {directional ? "Hover or select a module to trace its imports. Press Enter to zoom to a search result." : "Click a module to select it."}
        </p>
      )}
    </div>
  );
}
