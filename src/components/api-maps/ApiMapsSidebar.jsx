// The side list of the API Maps page: Physlib's folders as a tree. A folder in bold has
// an API Map, and the dot beside it shows how far its formalization has come; a folder
// without one offers a "+" to start it.
import { useEffect, useMemo, useState } from "react";
import { to } from "../../lib/site.js";
import { API_STATUS_LABEL, articleAddress, buildSidebarTree, displayedFolder, newApiMapAddress } from "../../lib/apiMaps.js";
import { readable } from "../../lib/libraryTree.js";
import { isPlainClick, onReaderView, selectApiMapEntry } from "./navigation.js";
import { Chevron, StatusDot } from "./icons.jsx";

// A folder is shown by its name in plain words, as on the Globe: "ClassicalFieldTheory"
// reads "Classical field theory".
function FolderName({ value }) {
  return readable(value);
}

//   manifest  { articles } once the maps have loaded
//   failed    the maps could not be loaded
//   active    the address after "#": the map being read, or "" on the opening view
//   isHome    the opening view is showing
export function ApiMapsSidebar({ manifest, failed, active, isHome }) {
  // On a narrow window the list is closed until asked for.
  const [open, setOpen] = useState(false);
  // The one folder that is open, by its path in the list.
  const [openPath, setOpenPath] = useState("");

  useEffect(() => {
    if (!active) setOpenPath("");
    setOpen(false);
  }, [active]);

  const selected = useMemo(() => manifest?.articles.find((article) => article.target === active), [active, manifest]);
  useEffect(() => {
    setOpenPath(selected ? displayedFolder(selected).join("/") : "");
  }, [selected]);

  const tree = useMemo(() => buildSidebarTree(manifest?.articles ?? []), [manifest]);
  const close = () => setOpen(false);

  function navigate(event, article) {
    if (!isPlainClick(event)) return;
    close();
    // From the "Create an API Map" view the link is followed as an ordinary one.
    if (!onReaderView()) return;
    event.preventDefault();
    setOpenPath(displayedFolder(article).join("/"));
    selectApiMapEntry(article.target, { scrollToArticle: true });
  }

  function branch(node) {
    const expanded = openPath === node.path || openPath.startsWith(`${node.path}/`);
    const hasChildren = node.folders.length > 0;
    const label = (expanded ? "Collapse " : "Expand ") + node.path;
    const toggle = () => setOpenPath(expanded ? node.path.split("/").slice(0, -1).join("/") : node.path);
    return (
      <li key={node.path}>
        {node.articles.length > 0 ? (
          node.articles.map((article, i) => (
            <div className="apimap-folder has-map" key={article.target}>
              <a
                href={to(articleAddress(article))}
                onClick={(event) => navigate(event, article)}
                aria-label={`Read ${article.title}, ${API_STATUS_LABEL[article.status]}`}
                title={`${article.title} · ${API_STATUS_LABEL[article.status]}`}
                aria-current={selected === article ? "page" : undefined}
                data-api-map={article.target}
              >
                <FolderName value={node.name || article.target} />
                {node.articles.length > 1 && ` (${article.target.split("/")[0]})`}
                <StatusDot status={article.status} title={API_STATUS_LABEL[article.status]} />
              </a>
              {hasChildren && i === 0 && (
                <button type="button" className="apimap-disclosure" onClick={toggle} aria-label={label} aria-expanded={expanded}>
                  <Chevron open={expanded} />
                </button>
              )}
            </div>
          ))
        ) : (
          <div className="apimap-folder is-empty">
            <button type="button" className="apimap-folder-toggle" onClick={toggle} aria-label={label} aria-expanded={expanded}>
              <span><FolderName value={node.name} /></span>
              <Chevron open={expanded} />
            </button>
            {[...node.sourceFolders].map((path) => (
              <a key={path} href={to(newApiMapAddress({ path }))} className="apimap-add-article" aria-label={`Create an API Map for ${path}`} title={`Create an API Map for ${path}`}>
                +
              </a>
            ))}
          </div>
        )}
        {expanded && hasChildren && <ul className="apimap-children">{node.folders.map(branch)}</ul>}
      </li>
    );
  }

  return (
    <aside className="apimap-sidebar" data-api-library-sidebar>
      <button className="apimap-sidebar-toggle" type="button" aria-controls="api-map-sidebar" aria-expanded={open} onClick={() => setOpen(!open)}>
        Browse articles <Chevron open={open} />
      </button>
      <nav id="api-map-sidebar" aria-label="API Maps" className="apimap-nav" data-open={open}>
        <a
          href={to("/api-maps")}
          className="apimap-nav-home"
          aria-current={isHome ? "page" : undefined}
          onClick={(event) => {
            if (!onReaderView() || !isPlainClick(event)) return;
            event.preventDefault();
            setOpen(false);
            setOpenPath("");
            selectApiMapEntry("");
            requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "instant" }));
          }}
        >
          API Maps
        </a>
        <div className="apimap-nav-scroll">
          {!manifest ? (
            <p className="apimap-nav-status" role="status">{failed ? "The article list could not be loaded." : "Loading articles…"}</p>
          ) : (
            <ul className="apimap-tree">
              {tree.articles.map((article) => branch({ path: article.target, name: article.target, sourceFolders: new Set([article.folder]), articles: [article], folders: [] }))}
              {tree.folders.map(branch)}
            </ul>
          )}
        </div>
        <a href={to(newApiMapAddress())} onClick={close} className="apimap-nav-create">Create an API Map</a>
      </nav>
    </aside>
  );
}
