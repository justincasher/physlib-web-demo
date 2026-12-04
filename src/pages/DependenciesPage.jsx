import { useCallback, useEffect, useMemo, useState } from "react";
import PageShell from "../components/PageShell.jsx";
import GraphvizView, { loadImportGraphDot } from "../components/GraphvizView.jsx";
import DependencySubjectOverview from "../components/DependencySubjectOverview.jsx";
import { to } from "../lib/site.js";
import { filterDot, moduleNames, ROOT_MODULE, subjectSummary } from "../lib/dependency-graph.mjs";
import { expandSubjectDot } from "../lib/subject-module-graph.mjs";
import {
  defaultSelection, spaceSelection, premadeViews, readDependenciesSearch, selectionHref, sameSelection,
  shortName, describeSelection, missingModules, initialFocus, subjectOfModule,
} from "../lib/dependencies.js";
import "../styles/pages/dependencies.css";

// The address of a view of this page.
const viewHref = (selection, subject, module) => to(selectionHref(selection, subject, module));

// One side of the Customizer: the modules ticked so far, a filter, and every module.
function ModulePicker({ title, hint, nodes, selected, onToggle, onClear, prefix }) {
  const [filter, setFilter] = useState("");
  const needle = filter.trim().toLowerCase();
  const visible = useMemo(
    () => (nodes ?? []).filter((node) => node.toLowerCase().includes(needle)),
    [nodes, needle],
  );
  const chosen = useMemo(() => new Set(selected), [selected]);

  return (
    <div className="dep-picker">
      <div className="dep-picker-head">
        <h3>{title}</h3>
        <span className="dep-picker-count">{selected.length} selected</span>
        {selected.length > 0 && (
          <button type="button" onClick={onClear} className="dep-link dep-picker-clear">Clear</button>
        )}
      </div>
      <p className="dep-picker-hint">{hint}</p>
      {selected.length > 0 && (
        <ul className="dep-chosen">
          {selected.map((node) => (
            <li key={node}>
              <button type="button" onClick={() => onToggle(node)} title={`Remove ${node}`}>
                {shortName(node)} <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        type="search"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
        placeholder="Filter modules…"
        aria-label={`Filter ${title.toLowerCase()}`}
      />
      <div className="dep-modules">
        {nodes === null ? (
          <p>Loading modules…</p>
        ) : visible.length === 0 ? (
          <p>No modules match “{filter.trim()}”.</p>
        ) : (
          visible.map((node) => (
            <label key={node}>
              <input
                type="checkbox"
                id={`${prefix}-${node}`}
                checked={chosen.has(node)}
                onChange={() => onToggle(node)}
              />
              {node}
            </label>
          ))
        )}
      </div>
    </div>
  );
}

function Dependencies() {
  const [rawDot, setRawDot] = useState(null);
  const nodes = useMemo(() => rawDot === null ? null : moduleNames(rawDot).sort(), [rawDot]);
  const [loadFailed, setLoadFailed] = useState(false);
  // What the graph is showing (null until the URL has been read on mount).
  const [applied, setApplied] = useState(null);
  const [expandedName, setExpandedName] = useState(null);
  const [selectedModule, setSelectedModule] = useState(null);
  const isEverything = applied !== null && sameSelection(applied, defaultSelection);
  const isSpace = applied !== null && sameSelection(applied, spaceSelection);
  const slice = useMemo(() => rawDot && applied
    ? filterDot(rawDot, applied.sources, applied.targets) : null, [rawDot, applied]);
  const visible = useMemo(() => slice ? moduleNames(slice) : [], [slice]);
  const includeRoot = expandedName === ROOT_MODULE || (visible.length === 1 && visible[0] === ROOT_MODULE);
  const subjects = useMemo(() => slice ? subjectSummary(slice, visible, includeRoot) : [], [slice, visible, includeRoot]);
  const expanded = subjects.find((s) => s.name === expandedName);
  const focusName = expanded?.name
    ?? subjects.find((s) => s.name === (applied ? initialFocus(applied) : null))?.name
    ?? subjects[0]?.name;
  // What the pickers below have ticked; becomes `applied` on "Render Graph".
  const [draft, setDraft] = useState(defaultSelection);

  useEffect(() => {
    loadImportGraphDot()
      .then(setRawDot)
      .catch(() => setLoadFailed(true));

    const syncFromUrl = () => {
      const { selection, subject, module } = readDependenciesSearch(window.location.search);
      setApplied(selection);
      setDraft(selection);
      setExpandedName(subject);
      setSelectedModule(module);
    };
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  const getDot = useMemo(() => {
    if (!slice) return null;
    return async () => expanded ? expandSubjectDot(slice, expanded.name) : slice;
  }, [slice, expanded]);

  const show = useCallback((selection) => {
    setApplied(selection);
    setDraft(selection);
    setExpandedName(null);
    setSelectedModule(null);
    const href = viewHref(selection);
    if (window.location.pathname + window.location.search + window.location.hash !== href) {
      history.pushState(null, "", href);
    }
    document.getElementById("graph")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const selectSubject = useCallback((name, module = null) => {
    if (!applied) return;
    setExpandedName(name);
    setSelectedModule(module);
    // Keep the reader in the pane they used. Both panes update in place.
    const href = viewHref(applied, name, module) + location.hash;
    if (location.pathname + location.search + location.hash !== href) {
      history.pushState(null, "", href);
    }
  }, [applied]);
  const selectModule = useCallback((name) => {
    selectSubject(subjectOfModule(name), name);
  }, [selectSubject]);

  const toggle = (side, node) =>
    setDraft((prev) => ({
      ...prev,
      [side]: prev[side].includes(node)
        ? prev[side].filter((n) => n !== node)
        : [...prev[side], node],
    }));

  // A shared link can outlive the modules it names (files get moved and
  // renamed); say so instead of silently drawing an empty or partial graph.
  const missing = useMemo(() => nodes && applied ? missingModules(nodes, applied) : [], [nodes, applied]);

  const dirty = applied !== null && !sameSelection(applied, draft);

  return (
    <div className="dep">
      <section className="dep-section" aria-labelledby="graph">
        <h2 id="graph">Dependency Graph</h2>
        <nav aria-label="Premade Views" className="dep-views">
          <span>Premade Views</span>
          {premadeViews.map(({ label, selection }) => {
            const active = applied !== null && sameSelection(applied, selection);
            return (
              <a
                key={label}
                href={viewHref(selection)}
                aria-current={active ? "true" : undefined}
                onClick={(event) => {
                  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  show(selection);
                }}
              >
                {label}
              </a>
            );
          })}
        </nav>
        {missing.length > 0 && (
          <p role="alert" className="dep-missing">
            This link names {missing.length === 1 ? "a module" : "modules"} not in Physlib,
            so {missing.length === 1 ? "it was" : "they were"} ignored:{" "}
            <span>{missing.join(", ")}</span>
          </p>
        )}
        {loadFailed ? (
          <p role="alert" className="dep-note">The dependency graph could not be loaded. Reload to try again.</p>
        ) : !rawDot || !applied ? (
          <p role="status" className="dep-note dep-loading">Loading dependencies…</p>
        ) : (
          <>
            <div id="module-graph" className="dep-graph">
              <div className="dep-graph-head">
                <h3>
                  {expanded ? expanded.label : `${visible.length} ${visible.length === 1 ? "Module" : "Modules"}`}
                </h3>
                {expanded ? (
                  <button type="button" onClick={() => selectSubject(null)} className="dep-link">
                    Show All {visible.length} Modules
                  </button>
                ) : focusName && (
                  <a href="#subject-dependencies" className="dep-link">Subject Dependencies →</a>
                )}
              </div>
              <GraphvizView
                getDot={getDot}
                overview={(isEverything || isSpace) && !expanded}
                packedLayout
                fitAll
                selectedModule={selectedModule}
                onSelectModule={selectModule}
                onOpenSubject={selectSubject}
                height="clamp(14rem, 50cqw, min(65svh, 33rem))"
                label="Physlib module dependency graph"
              />
            </div>
            {focusName && (
              <DependencySubjectOverview
                subjects={subjects}
                focusName={focusName}
                onFocusSubject={selectSubject}
              />
            )}
          </>
        )}
      </section>

      <section className="dep-section" aria-labelledby="custom-graph">
        <h2 id="custom-graph">Customizer</h2>
        <p className="dep-section-intro">
          Select sources and targets, then click Render Graph. An empty list
          means no restriction on that side. Selected modules are drawn with a
          double outline.
        </p>

        {loadFailed ? (
          <p role="alert" className="dep-note">
            The module list could not be loaded. Reload the page to try again.
          </p>
        ) : (
          <>
            <div className="dep-pickers">
              <ModulePicker
                title="Sources"
                hint="Show what builds on these."
                nodes={nodes}
                selected={draft.sources}
                onToggle={(node) => toggle("sources", node)}
                onClear={() => setDraft((prev) => ({ ...prev, sources: [] }))}
                prefix="src"
              />
              <ModulePicker
                title="Targets"
                hint="Show what these need."
                nodes={nodes}
                selected={draft.targets}
                onToggle={(node) => toggle("targets", node)}
                onClear={() => setDraft((prev) => ({ ...prev, targets: [] }))}
                prefix="tgt"
              />
            </div>

            <div className="dep-render">
              <button type="button" onClick={() => show(draft)} disabled={!dirty}>
                Render Graph
              </button>
              <p role="status">
                {dirty
                  ? `Will show: ${describeSelection(draft).replace(/^E/, "e")}.`
                  : ""}
              </p>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export default function DependenciesPage() {
  return (
    <PageShell
      wide
      title="Dependency Graphs"
      intro="Follow the arrows from prerequisites to the modules that import them. Select a module to expand its subject, or use the Customizer to trace a path between modules."
    >
      <Dependencies />
    </PageShell>
  );
}
