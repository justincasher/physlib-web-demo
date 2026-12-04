// The dependency map under an article: which maps it cites and which cite it (the list
// view), or every map drawn as a tree of boxes joined by the citations (the graph view).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { apiStatusKind, apiStatusText, buildApiMapForest, citationNeighbours } from "../../lib/apiMaps.js";
import { isPlainClick, selectApiMapEntry } from "./navigation.js";
import { StatusDot, ExternalArrowIcon } from "./icons.jsx";

const views = [
  { value: "selected", label: "List View" },
  { value: "full", label: "Graph View" },
];

function MapLinks({ items, activePath }) {
  return (
    <ul className="apimap-maplinks">
      {items.map(({ path, title, node }) => (
        <li key={path}>
          {/* Followed by hand: a plain "#path" link would also move the page. */}
          <a
            href={`#${path}`}
            aria-current={path === activePath ? "true" : undefined}
            onClick={(event) => {
              if (!isPlainClick(event)) return;
              event.preventDefault();
              selectApiMapEntry(path);
            }}
          >
            <StatusDot status={node ? apiStatusKind(node) : "missing"} />
            <span>
              <span>{title}</span>
              <span>{node ? apiStatusText(node) : "Article missing"}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function SelectedApi({ nodes, activePath }) {
  const selected = useMemo(() => citationNeighbours(nodes, activePath), [nodes, activePath]);
  if (!selected) return <p className="apimap-hint">No API Maps yet.</p>;
  return (
    <div className="apimap-neighbours">
      <h4>{selected.title}</h4>
      <div>
        {[{ title: "Cites", items: selected.cites }, { title: "Cited by", items: selected.citedBy }].map(({ title, items }) => (
          <section key={title}>
            <h5>{title} · {items.length}</h5>
            {items.length ? <MapLinks items={items} activePath={activePath} /> : <p className="apimap-hint">None</p>}
          </section>
        ))}
      </div>
    </div>
  );
}

// Centres a box in the graph by scrolling only the graph's own sideways scroller.
// Deliberately not `scrollIntoView`, which is free to scroll the page as well:
// selecting a map should never move the page under the reader.
function centerHorizontally(el) {
  const container = el.closest("[data-api-flowchart-scroller]");
  if (!container) return;
  const box = el.getBoundingClientRect();
  const view = container.getBoundingClientRect();
  // The box's midpoint in the scroller's own coordinates.
  const boxCenter = container.scrollLeft + (box.left - view.left) + box.width / 2;
  const left = Math.max(0, Math.min(boxCenter - container.clientWidth / 2, container.scrollWidth - container.clientWidth));
  if (Math.abs(left - container.scrollLeft) > 1) container.scrollTo({ left, behavior: "smooth" });
}

function FlowNode({ entry, activePath, onSelect }) {
  const { path, title, node, children, primaryParentPath } = entry;
  const isActive = path === activePath;
  // Only one parent becomes this box's connecting line; any others are still real
  // dependencies, so they are named in the box instead of being dropped.
  const otherParents = node ? node.parents.filter((p) => p.path !== primaryParentPath) : [];

  return (
    <li className="api-tree__node">
      <span className="api-tree__arrow" aria-hidden="true" />
      <div className="api-tree__box">
        <a
          // Not the bare path: the address after "#" is the path, and a matching id
          // would make the browser jump down here on every link to a map.
          id={`flow-${path}`}
          href={`#${path}`}
          onClick={(event) => {
            event.preventDefault();
            onSelect(path, event.currentTarget);
          }}
          title={node ? title : `${title} (article missing)`}
          data-api-status={node ? apiStatusKind(node) : "missing"}
          className={isActive ? "is-active" : undefined}
        >
          <span className="api-tree__title">{title}</span>
          <span className="api-tree__status">{node ? apiStatusText(node) : "Article missing"}</span>
          {otherParents.length > 0 && <span className="api-tree__also">Also cites: {otherParents.map((p) => p.name).join(", ")}</span>}
        </a>
        {node && (
          <a href={node.url} target="_blank" rel="noopener noreferrer" title="View the API Map on GitHub" aria-label={`View ${title} on GitHub`} className="api-tree__source">
            <ExternalArrowIcon />
          </a>
        )}
      </div>
      {children.length > 0 && (
        <ul className="api-tree__branch">
          {children.map((child) => <FlowNode key={child.path} entry={child} activePath={activePath} onSelect={onSelect} />)}
        </ul>
      )}
    </li>
  );
}

// `activePath` is the map being read.
export function ApiFlowchart({ nodes, activePath }) {
  const [view, setView] = useState("selected");
  const scroller = useRef(null);

  function stepGraph(direction) {
    const panel = scroller.current;
    if (panel) panel.scrollBy({ left: direction * panel.clientWidth * 0.8, behavior: "smooth" });
  }

  // Selecting from the graph changes the article above it, whose height varies a lot
  // between maps, so the graph gets pushed up or down under the pointer even though the
  // page was not scrolled. Record where the clicked box sat in the window, then put it
  // back after the page is redrawn, so the graph appears to stay still.
  const anchor = useRef(null);

  const handleSelect = useCallback((path, boxEl) => {
    anchor.current = { el: boxEl, top: boxEl.getBoundingClientRect().top };
    selectApiMapEntry(path);
  }, []);

  // No dependency list: this must run after whichever redraw resized the article, and
  // it does nothing unless a click in the graph set the anchor. A layout effect, so the
  // correction lands in the same frame as the change that caused the shift.
  useLayoutEffect(() => {
    const pending = anchor.current;
    if (!pending) return;
    anchor.current = null;
    const delta = pending.el.getBoundingClientRect().top - pending.top;
    if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: "auto" });
  });

  // Bring the selected map's box into view in the graph, a frame later so that the
  // redraw that marks it lands before the scroll starts.
  useEffect(() => {
    if (!activePath || view !== "full") return undefined;
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(`flow-${activePath}`);
      if (el) centerHorizontally(el);
    });
    return () => cancelAnimationFrame(frame);
  }, [activePath, view]);

  const forest = useMemo(() => (view === "full" ? buildApiMapForest(nodes) : []), [nodes, view]);

  return (
    <>
      <div aria-label="Dependency map view" role="group" className="apimap-views">
        {views.map(({ value, label }) => (
          <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)}>{label}</button>
        ))}
      </div>
      {view === "selected" && <SelectedApi nodes={nodes} activePath={activePath} />}
      {view === "full" && (
        <>
          <div className="apimap-graph-bar">
            <p className="apimap-hint">Dashed boxes mark cited topics without an API Map.</p>
            <div>
              <button type="button" onClick={() => stepGraph(-1)} aria-label="Scroll graph left">←</button>
              <button type="button" onClick={() => stepGraph(1)} aria-label="Scroll graph right">→</button>
            </div>
          </div>
          <div ref={scroller} data-api-flowchart-scroller className="apimap-graph">
            <ul className="api-tree">
              {forest.map((entry) => <FlowNode key={entry.path} entry={entry} activePath={activePath} onSelect={handleSelect} />)}
            </ul>
          </div>
        </>
      )}
    </>
  );
}
