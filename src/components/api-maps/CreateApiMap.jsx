// Starting a new API Map. A short guide to writing one comes first, then where the map
// will live (a folder of Physlib that has no map yet, or an area Physlib does not cover
// at all), then the source editor with a skeleton map to fill in. Publishing files a
// GitHub issue with the finished file; GitHub's new-file editor is offered for those
// who would rather open a pull request.
import { useEffect, useMemo, useState } from "react";
import { to } from "../../lib/site.js";
import { apiMapAddress } from "../../lib/apiMaps.js";
import { newApiMapPathProblem, newApiMapProblem, newApiMapTemplate, parseFullApiMap } from "../../lib/apiMapArticle.js";
import { newApiMapIssue, newFileUrl } from "../../lib/apiMapIssue.js";
import { ArticleContext } from "./ArticleProse.jsx";
import { Callout } from "./ArticleView.jsx";
import { ArticleEditor } from "./ArticleEditor.jsx";

const GUIDE_URL = "https://github.com/leanprover-community/physlib/blob/master/docs/API_MAP_GUIDE.md";

function WritingGuide({ examplePath }) {
  return (
    <section className="apimap-guide" aria-labelledby="apimap-guide-title">
      <h2 id="apimap-guide-title" className="apimap-h2">How to write an API Map</h2>
      <p>
        An API Map covers one area of physics in Physlib.
        It explains the physics in words, and points from each statement to
        the Lean declarations that formalize it.
      </p>
      <ol>
        <li>
          <b>One article per topic.</b> Save it in the Physlib folder it describes.
        </li>
        <li>
          <b>Fixed headings.</b> A <code className="apimap-code"># Title</code>, then{" "}
          <code className="apimap-code">## Abstract (Alpha)</code> (one paragraph, no citations),{" "}
          <code className="apimap-code">## Content (Alpha)</code> (prose, split by{" "}
          <code className="apimap-code">###</code> subsections),{" "}
          <code className="apimap-code">## Lean References</code> and{" "}
          <code className="apimap-code">## References</code>.
        </li>
        <li>
          <b>Content first.</b> State the physics as you would to a colleague
          who does not know the Lean names. End each claim with a Lean citation
          such as <code className="apimap-code">[1]</code>, one number per bracket. If it
          still needs to be formalized, mark it <code className="apimap-code">[TODO]</code>.
        </li>
        <li>
          <b>Lean references.</b> Number them from 1 and cite each one. An entry is
          the file and its declarations, e.g.{" "}
          <code className="apimap-code">1. Physlib/SpaceAndTime/Time/Basic.lean — `Time`, `Time.val`</code>.
        </li>
        <li>
          <b>Literature and other API Maps</b> go under References and are
          cited with curly brackets, <code className="apimap-code">{"{1}"}</code>. Don&apos;t
          put links in the text itself.
        </li>
        <li>
          <b>New articles start as Alpha.</b>{" "}
          Physlib changes their status after review.
        </li>
      </ol>
      <p>
        <a href={GUIDE_URL} target="_blank" rel="noopener noreferrer" className="apimap-external">Read the full guide</a>
        {examplePath && (
          <>
            {" "}or{" "}
            <a href={to(apiMapAddress(examplePath))} className="apimap-link">see an example</a>
          </>
        )}
        . Before opening a pull request, check the file with <code className="apimap-code">lake exe api_map_lint</code>.
      </p>
    </section>
  );
}

// `start` is what the address asked for: { path, title } (see readNewApiMapQuery).
export function CreateApiMap({ apiMap, referencePaths, start }) {
  const { repo, branch, commit, nodes, directories } = apiMap;
  const byPath = useMemo(() => new Map(nodes.map((n) => [n.path, n])), [nodes]);
  const dirPaths = useMemo(() => new Set(directories.map((d) => d.path)), [directories]);
  const mapped = useMemo(() => new Set([...nodes.map((n) => n.path), ...directories.filter((d) => d.hasApiMap).map((d) => d.path)]), [nodes, directories]);

  const [where, setWhere] = useState("existing");
  const [existingPath, setExistingPath] = useState("");
  const [newPath, setNewPath] = useState("");
  const [filter, setFilter] = useState("");
  const [seed, setSeed] = useState({ title: "", key: 0 });
  const [text, setText] = useState(() => newApiMapTemplate(""));

  // A link to an unwritten map arrives with a folder and a title to start from.
  useEffect(() => {
    if (start.path) {
      if (dirPaths.has(start.path)) {
        setWhere("existing");
        setExistingPath(start.path);
        setFilter(start.path);
      } else {
        setWhere("new");
        setNewPath(start.path);
      }
    }
    if (start.title) {
      setSeed((s) => ({ title: start.title, key: s.key + 1 }));
      setText(newApiMapTemplate(start.title));
    }
  }, [dirPaths, start.path, start.title]);

  const path = (where === "existing" ? existingPath : newPath).trim().replace(/^\/+|\/+$/g, "");
  const pathProblem = newApiMapPathProblem(path, where, mapped, dirPaths);

  const candidates = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return directories.filter((d) => !q || d.path.toLowerCase().includes(q)).slice(0, 200);
  }, [directories, filter]);

  const context = useMemo(
    () => ({ repo, branch, commit, referencePaths, leanReferences: [], references: [], byPath }),
    [repo, branch, commit, referencePaths, byPath],
  );

  const issue = newApiMapIssue({ title: parseFullApiMap(text).title, path, where, commit });
  const validate = (file) => pathProblem ?? newApiMapProblem(file);

  const option = (value, title, note) => (
    <label className={`apimap-choice ${where === value ? "is-active" : ""}`}>
      <input type="radio" name="where" value={value} checked={where === value} onChange={() => setWhere(value)} />
      <span>
        <span>{title}</span>
        <span>{note}</span>
      </span>
    </label>
  );

  const examplePath = byPath.has("Physlib/SpaceAndTime/Time") ? "Physlib/SpaceAndTime/Time" : (nodes[0]?.path ?? null);

  return (
    <ArticleContext.Provider value={context}>
      <div className="apimap apimap-create">
        <WritingGuide examplePath={examplePath} />

        <h2 className="apimap-h2"><span>1. Where will it live?</span></h2>
        <div className="apimap-choices">
          {option("existing", "In an existing part of Physlib", "A folder with Lean files that still needs an API Map.")}
          {option("new", "In a new area", "A topic that Physlib could cover. Mark results to formalize with [TODO].")}
        </div>

        {where === "existing" ? (
          <div className="apimap-dirs">
            <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Search folders, e.g. Electromagnetism" aria-label="Search folders" className="apimap-input" />
            <ul className="apimap-dirlist" role="listbox" aria-label="Folders">
              {candidates.map((d) => {
                const selected = existingPath === d.path;
                return (
                  <li key={d.path}>
                    {mapped.has(d.path) ? (
                      <a href={to(apiMapAddress(d.path))} className="apimap-dir is-mapped" title="Read this API Map">
                        <span>{d.path}</span>
                        <span>Read article →</span>
                      </a>
                    ) : (
                      <button type="button" role="option" aria-selected={selected} onClick={() => setExistingPath(d.path)} className={`apimap-dir ${selected ? "is-selected" : ""}`}>
                        <span>{d.path}</span>
                        <span>{d.leanFiles} Lean file{d.leanFiles === 1 ? "" : "s"}</span>
                      </button>
                    )}
                  </li>
                );
              })}
              {candidates.length === 0 && <li className="apimap-dir-none">No folder matches. If the area is not in Physlib yet, choose “In a new area”.</li>}
            </ul>
          </div>
        ) : (
          <label className="apimap-field">
            <span>Folder of the new area</span>
            <input value={newPath} onChange={(event) => setNewPath(event.target.value)} placeholder="e.g. Physlib/Optics/GeometricOptics" className="apimap-input apimap-input-mono" />
            <span className="apimap-hint">Choose where it fits among Physlib&apos;s existing top-level folders, so the Lean files can follow later.</span>
          </label>
        )}

        <p className={`apimap-path-status ${pathProblem ? "" : "is-ready"}`}>
          {pathProblem ?? <>The article will be saved at <code className="apimap-code">{path}/API-map.md</code>.</>}
        </p>

        <h2 className="apimap-h2"><span>2. Write it</span></h2>
        <ArticleEditor
          key={seed.key}
          notice={
            <Callout>
              Replace the placeholder text and keep the headings. <b>Preview</b> shows the page as readers will see it.
            </Callout>
          }
          initial={newApiMapTemplate(seed.title)}
          shape="file"
          context={context}
          repo={repo}
          issue={issue}
          validate={validate}
          onTextChange={setText}
          footer={
            <>
              Comfortable with Git?{" "}
              {pathProblem ? (
                <a aria-disabled="true" className="apimap-quiet">Create the file on GitHub</a>
              ) : (
                <a href={newFileUrl(repo, branch, path, text)} target="_blank" rel="noopener noreferrer" className="apimap-external">Create the file on GitHub</a>
              )}{" "}
              to open a pull request directly{pathProblem ? " (choose a folder first)" : ""}.
            </>
          }
        />
      </div>
    </ArticleContext.Provider>
  );
}
