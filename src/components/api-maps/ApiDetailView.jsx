// One API Map: where it lives, the previous / next arrows, its status and actions, and
// below them the article, or the editor when the reader is suggesting a change.
import { useCallback, useEffect, useMemo, useState } from "react";
import { dependentsByPath } from "../../lib/apiMaps.js";
import { buildArticle, editFileUrl, newSectionPositions, newSectionTarget, validateNewSection, wholeArticleTarget } from "../../lib/apiMapArticle.js";
import { editIssue } from "../../lib/apiMapIssue.js";
import { ArticleContext } from "./ArticleProse.jsx";
import { ArticleReadView, Breadcrumb, Callout, MissingApiMapView } from "./ArticleView.jsx";
import { ArticleEditor } from "./ArticleEditor.jsx";
import { scrollToApiMapArticle, scrollToArticleId, selectApiMapEntry } from "./navigation.js";
import { ArrowIcon } from "./icons.jsx";

// Where a new section goes: at the start of the Alpha content, or after one of its
// sections. A map without Alpha content gets a new such section, so there is nothing
// to choose.
function NewSectionPosition({ node, location, onChange }) {
  const positions = newSectionPositions(node);
  const current = positions.find((p) => location.endsWith(`after \`### ${p}\``)) ?? "";
  return (
    <label className="apimap-position">
      <span>Place it</span>
      {positions.length > 0 ? (
        <select value={current} onChange={(event) => onChange(event.target.value || null)}>
          <option value="">At the start of the content</option>
          {positions.map((p) => <option key={p} value={p}>After “{p}”</option>)}
        </select>
      ) : (
        <span className="apimap-quiet">in a new Alpha content section, after the existing content</span>
      )}
    </label>
  );
}

// `resolved` is what `resolveApiMap` (lib/apiMaps.js) found for the address:
// { entries, index, missing, current }. `referencePaths` maps a Lean module to its
// documentation page.
export function ApiDetailView({ apiMap, resolved, referencePaths }) {
  const { nodes, repo, branch, commit, generatedAt } = apiMap;
  const { entries, index, missing, current } = resolved;
  const node = current?.node ?? null;

  const byPath = useMemo(() => new Map(nodes.map((n) => [n.path, n])), [nodes]);
  // Who cites this map: "Used by" in the summary, and the maps listed for one that does
  // not exist yet.
  const dependentsOf = useMemo(() => dependentsByPath(nodes), [nodes]);

  // The edit view belongs to one map: moving to another returns to reading.
  //   { path, target, sectionId, addReference }
  const [editing, setEditing] = useState(null);
  const edit = editing && editing.path === current?.path ? editing : null;

  const startEdit = useCallback(
    (target, sectionId, addReference = false) => {
      if (!current) return;
      setEditing({ path: current.path, target, sectionId, addReference });
      requestAnimationFrame(scrollToApiMapArticle);
    },
    [current],
  );
  const stopEdit = useCallback(() => {
    const sectionId = edit?.sectionId;
    setEditing(null);
    // Back to the section the reader chose to edit.
    if (sectionId) requestAnimationFrame(() => scrollToArticleId(sectionId));
  }, [edit]);

  const go = useCallback(
    (delta) => {
      const next = entries[index + delta];
      if (next) selectApiMapEntry(next.path);
    },
    [entries, index],
  );

  // The left and right arrow keys step through the maps.
  useEffect(() => {
    // Never page away from a half-written edit.
    if (edit) return undefined;
    const onKeyDown = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (document.querySelector("dialog[open]")) return;
      const target = event.target;
      if (target?.isContentEditable || (target?.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (event.key === "ArrowLeft") go(-1);
      else if (event.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [go, edit]);

  const article = useMemo(() => (node ? buildArticle(node.abstractHeading, node.abstract, node.content) : null), [node]);

  const context = useMemo(
    () => ({ repo, branch, commit, referencePaths, leanReferences: node?.leanReferences ?? [], references: node?.references ?? [], byPath }),
    [repo, branch, commit, referencePaths, node, byPath],
  );

  if (!current) return null;

  return (
    <ArticleContext.Provider value={context}>
      <div id="api-map-article" className="apimap">
        <header className="apimap-head">
          <div className="apimap-head-row">
            <Breadcrumb path={current.path} repo={repo} branch={branch} />
            {!edit && !missing && (
              <div className="apimap-pager">
                <button type="button" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous API Map">
                  <ArrowIcon direction="left" />
                </button>
                <span>Map {index + 1} of {entries.length}</span>
                <button type="button" onClick={() => go(1)} disabled={index === entries.length - 1} aria-label="Next API Map">
                  <ArrowIcon direction="right" />
                </button>
              </div>
            )}
          </div>
          {edit ? (
            <>
              <button type="button" onClick={stopEdit} className="apimap-back">← Back to {current.title}</button>
              <h2 id="api-map-reader-title" className="apimap-edit-title">{edit.target.shape === "new" ? "Add a section" : "Suggest an edit"}</h2>
              <p className="apimap-edit-subject">
                {current.title}
                {edit.target.shape !== "article" && edit.target.shape !== "new" && <> · {edit.target.label}</>}
              </p>
            </>
          ) : null}
        </header>

        {edit && node ? (
          <ArticleEditor
            // Stable while the new section's position changes, so the text being
            // written survives it.
            key={`${node.path}:${edit.target.shape === "new" ? "new" : edit.target.location}`}
            notice={
              <Callout>
                {edit.target.shape === "new" ? (
                  <>
                    You are proposing a new section for this API Map. Give it a <code className="apimap-code">###</code> title and write it as
                    the other sections are; it is added to the Alpha content, since it has not been reviewed yet.
                  </>
                ) : (
                  <>
                    You are suggesting a change to{" "}
                    <strong>{edit.target.shape === "article" ? edit.target.label : `“${edit.target.label}”`}</strong>.
                  </>
                )}{" "}
                API Maps are files in the Physlib repository, so the suggestion is filed as a GitHub issue for a maintainer to review. Cite Lean
                declarations with <code className="apimap-code">[n]</code>, literature with <code className="apimap-code">{"{n}"}</code>,
                and mark claims not yet formalized with <code className="apimap-code">[TODO]</code>; the abstract has no citations.
              </Callout>
            }
            initial={edit.target.source}
            baseline={edit.target.shape === "new" ? "" : undefined}
            startAddingReference={edit.addReference}
            shape={edit.target.shape}
            validate={edit.target.shape === "new" ? validateNewSection : undefined}
            before={
              edit.target.shape === "new" ? (
                <NewSectionPosition node={node} location={edit.target.location} onChange={(after) => setEditing({ ...edit, target: newSectionTarget(node, after) })} />
              ) : undefined
            }
            context={context}
            repo={repo}
            issue={editIssue(node, edit.target, commit)}
            onCancel={stopEdit}
            footer={
              <>
                Comfortable with Git?{" "}
                <a href={editFileUrl(repo, branch, node.file)} target="_blank" rel="noopener noreferrer" className="apimap-external">
                  Edit the article on GitHub
                </a>{" "}
                to open a pull request directly.
              </>
            }
          />
        ) : node && article ? (
          <ArticleReadView
            node={node}
            article={article}
            dependents={dependentsOf.get(node.path) ?? []}
            repo={repo}
            branch={branch}
            generatedAt={generatedAt}
            onEdit={startEdit}
            onEditAll={() => startEdit(wholeArticleTarget(node))}
            onAddReference={() => startEdit(wholeArticleTarget(node), undefined, true)}
          />
        ) : (
          <MissingApiMapView path={current.path} title={current.title} citedBy={dependentsOf.get(current.path) ?? []} />
        )}
      </div>
    </ArticleContext.Provider>
  );
}
