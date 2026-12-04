import { useEffect, useMemo, useState } from "react";
import PageShell from "../components/PageShell.jsx";
import data from "../data/References.json";
import {
  CITED_PAGE_SIZE, filterReferences, scholarUrl, citedOrder, citedPage, groupBySubfolder, groupByAuthor,
  subfolderGroupKey, authorGroupKey, referenceAnchor, decodeReferencesHash, encodeReferencesHash,
} from "../lib/references.js";
import "../styles/pages/references.css";

const external = { target: "_blank", rel: "noopener noreferrer" };

const viewOptions = [
  { key: "cited", label: "Most Cited" },
  { key: "subfolder", label: "By Subfolder" },
  { key: "author", label: "Alphabetical by Author" },
];

// The expand/collapse marker: points right when closed and down when open.
function Chevron({ open }) {
  return (
    <svg className={`ref-chevron ${open ? "is-open" : ""}`} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
    </svg>
  );
}

function CopyLinkButton({ referenceKey }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    const url = new URL(window.location.href);
    url.hash = referenceAnchor(referenceKey);
    navigator.clipboard
      ?.writeText(url.toString())
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => {});
  };
  return <button type="button" className="ref-action" onClick={copy}>{copied ? "Link copied" : "Copy link"}</button>;
}

// One reference: its title, authors and venue, its key, and the places that cite it.
// `citations` narrows the list to one subfolder's citations in the "By Subfolder" view.
function ReferenceEntry({ reference, citations = reference.citations, highlighted = false }) {
  const [open, setOpen] = useState(false);
  const count = citations.length;
  const title = reference.title ?? reference.key;
  const scholar = scholarUrl(reference);
  const byline = [reference.authors.join(", "), reference.venue || reference.year].filter(Boolean).join(" — ");
  return (
    <div className={`ref-entry ${highlighted ? "is-linked" : ""}`}>
      <div className="ref-entry-head">
        <div>
          <p className="ref-title">{reference.url ? <a href={reference.url} {...external}>{title}</a> : title}</p>
          {byline && <p className="ref-byline">{byline}</p>}
        </div>
        <span className="ref-count">{count} citation{count !== 1 ? "s" : ""}</span>
      </div>
      <div className="ref-entry-links">
        <code>{reference.key}</code>
        {!reference.inBib && <span className="ref-missing">missing bib entry</span>}
        {scholar && <a className="ref-action" href={scholar} {...external}>Find on Google Scholar →</a>}
        <CopyLinkButton referenceKey={reference.key} />
        {count === 0 ? (
          <p className="ref-uncited">Not yet cited anywhere in the repo.</p>
        ) : (
          <>
            <button type="button" className="ref-action ref-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
              <Chevron open={open} />
              {open ? "Hide citations" : "Show citations"}
            </button>
            {open && (
              <ul className="ref-citations">
                {citations.map((c) => (
                  <li key={`${c.file}-${c.line}`}><a href={c.url} {...external}>{c.file}:{c.line}</a></li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// A titled group of references that opens and closes. Without `onToggle` it stays as it is.
function Group({ id, title, count, open, onToggle, children }) {
  return (
    <section id={id} className="ref-group">
      <h2>
        <button type="button" onClick={onToggle} disabled={!onToggle} aria-expanded={open}>
          <span>{title}</span>
          <span className="ref-count">{count}</span>
          <Chevron open={open} />
        </button>
      </h2>
      {open && <div className="ref-list">{children}</div>}
    </section>
  );
}

// Previous / next controls for a long list, with a "Showing a–b of n" count.
function Pager({ page, pageCount, total, onChange }) {
  if (pageCount <= 1) return null;
  const go = (next) => {
    onChange(next);
    document.getElementById("reference-list")?.scrollIntoView({ block: "start" });
  };
  return (
    <nav aria-label="Pages of references" className="ref-pager">
      <p aria-live="polite">Showing {(page - 1) * CITED_PAGE_SIZE + 1}–{Math.min(page * CITED_PAGE_SIZE, total)} of {total} references</p>
      <div>
        <button type="button" disabled={page <= 1} onClick={() => go(page - 1)}>← Previous</button>
        <span>Page {page} of {pageCount}</span>
        <button type="button" disabled={page >= pageCount} onClick={() => go(page + 1)}>Next →</button>
      </div>
    </nav>
  );
}

// A group's name in the side list. A path such as "Physlib/ClassicalMechanics" may wrap
// only after a "/", never in the middle of a word.
function GroupLink({ label, href, active, onClick }) {
  return (
    <li>
      <a href={href} aria-current={active ? "location" : undefined} onClick={(event) => { event.preventDefault(); onClick(); }}>
        {label.split("/").map((segment, i) => <span key={i}>{i > 0 && <>/<wbr /></>}{segment}</span>)}
      </a>
    </li>
  );
}

function References({ references }) {
  // What the address after "#" selects: the view, and within it one group or reference.
  const [selection, setSelection] = useState(() => decodeReferencesHash(window.location.hash));
  const { view } = selection;
  const [search, setSearch] = useState("");
  // Groups are open unless the visitor closed them: group key -> open or not.
  const [openOverrides, setOpenOverrides] = useState(new Map());
  // The element to scroll to once the page has been redrawn: { id, block }.
  const [jump, setJump] = useState(null);
  // The page of "Most Cited" the visitor chose, and what they were looking at when they chose it.
  const [paging, setPaging] = useState({ key: "", page: 1 });

  // The reference a "#reference-<key>" link points at, outlined in the list.
  const linkedKey = view === "cited" ? selection.reference : undefined;
  const searching = search.trim().length > 0;
  const known = useMemo(() => new Set(references.map((r) => r.key)), [references]);
  const filtered = useMemo(() => filterReferences(references, search, linkedKey), [references, search, linkedKey]);

  const citedView = useMemo(() => citedOrder(filtered), [filtered]);
  const subfolderView = useMemo(() => groupBySubfolder(filtered), [filtered]);
  const authorView = useMemo(() => groupByAuthor(filtered), [filtered]);

  // The "Most Cited" list is paged. The page resets whenever the search or the linked
  // reference changes, and a linked reference opens on its page.
  const pagingKey = `${search}|${linkedKey ?? ""}`;
  const { page, pageCount, items: citedItems } = citedPage(citedView, { chosen: paging.key === pagingKey ? paging.page : undefined, linkedKey });

  const groupKeys = view === "subfolder" ? subfolderView.map(({ subfolder }) => subfolderGroupKey(subfolder))
    : view === "author" ? authorView.map(({ letter }) => authorGroupKey(letter))
    : [];
  // While searching, every group shown holds only matching entries, so all are forced
  // open rather than hiding a match behind a group the visitor closed before searching.
  const isGroupOpen = (key) => openOverrides.get(key) ?? true;
  const displayGroupOpen = (key) => searching || isGroupOpen(key);
  const toggleGroup = (key) => setOpenOverrides((previous) => new Map(previous).set(key, !isGroupOpen(key)));
  const allOpen = groupKeys.length > 0 && groupKeys.every(isGroupOpen);
  const setAllGroups = (open) => setOpenOverrides((previous) => {
    const next = new Map(previous);
    for (const key of groupKeys) next.set(key, open);
    return next;
  });

  // A link to one reference shows it even if a search was hiding it. A link to a group
  // keeps the current search and opens that group.
  useEffect(() => {
    function applyHash() {
      const next = decodeReferencesHash(window.location.hash);
      setSelection(next);
      if (next.view === "cited" && next.reference) {
        setSearch("");
        setJump({ id: referenceAnchor(next.reference), block: "center" });
      } else if (next.view === "subfolder" && next.subfolder) {
        const key = subfolderGroupKey(next.subfolder);
        setOpenOverrides((previous) => new Map(previous).set(key, true));
        setJump({ id: key, block: "start" });
      } else if (next.view === "author" && next.letter) {
        const key = authorGroupKey(next.letter);
        setOpenOverrides((previous) => new Map(previous).set(key, true));
        setJump({ id: key, block: "start" });
      }
    }
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  useEffect(() => {
    if (jump) document.getElementById(jump.id)?.scrollIntoView({ behavior: "smooth", block: jump.block });
  }, [jump]);

  // Choosing a view or a group changes the address, so it can be linked to and the Back
  // button returns to the previous one. pushState does not announce the change itself.
  const select = (next) => {
    history.pushState(null, "", encodeReferencesHash(next));
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };

  const groupLinks = view === "author"
    ? authorView.map(({ letter }) => ({ label: letter, selection: { view: "author", letter }, active: selection.letter === letter }))
    : view === "subfolder"
      ? subfolderView.map(({ subfolder }) => ({ label: subfolder, selection: { view: "subfolder", subfolder }, active: selection.subfolder === subfolder }))
      : [];

  const clearSearch = <button type="button" className="ref-clear" onClick={() => setSearch("")}>Clear search</button>;

  return (
    <div className={`ref-layout ${groupLinks.length > 0 ? "has-groups" : ""}`}>
      {groupLinks.length > 0 && (
        <nav className="ref-groups" aria-label={view === "author" ? "Author groups" : "Subfolder groups"}>
          <p>{view === "author" ? "Authors" : "Subfolders"}</p>
          <ul>
            {groupLinks.map((link) => (
              <GroupLink key={link.label} label={link.label} href={encodeReferencesHash(link.selection)} active={link.active} onClick={() => select(link.selection)} />
            ))}
          </ul>
        </nav>
      )}

      <div className="ref-main">
        <div className="ref-controls">
          <div className="ref-views">
            {viewOptions.map(({ key, label }) => (
              <button key={key} type="button" onClick={() => select({ view: key })} aria-pressed={view === key}>{label}</button>
            ))}
            {groupKeys.length > 0 && !searching && (
              <button type="button" className="ref-all" onClick={() => setAllGroups(!allOpen)}>{allOpen ? "Collapse all" : "Expand all"}</button>
            )}
          </div>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by title, author, year, or Lean file…"
            aria-label="Search references"
          />
        </div>

        {searching && filtered.length > 0 && (
          <p role="status" className="ref-status">
            {filtered.length} of {references.length} references match &ldquo;{search.trim()}&rdquo;. {clearSearch}
          </p>
        )}

        {linkedKey && !known.has(linkedKey) && (
          <p role="status" className="ref-status ref-unknown">No reference has the key <code>{linkedKey}</code>.</p>
        )}

        {searching && filtered.length === 0 && (
          <p role="status" className="ref-status">No references match &ldquo;{search.trim()}&rdquo;. {clearSearch}</p>
        )}

        {view === "cited" && (
          <div id="reference-list" className="ref-list">
            {citedItems.map((reference) => (
              <div key={reference.key} id={referenceAnchor(reference.key)} className="ref-anchor">
                <ReferenceEntry reference={reference} highlighted={reference.key === linkedKey} />
              </div>
            ))}
            <Pager page={page} pageCount={pageCount} total={citedView.length} onChange={(next) => setPaging({ key: pagingKey, page: next })} />
          </div>
        )}

        {view === "subfolder" && (
          <div className="ref-grouped">
            {subfolderView.map(({ subfolder, entries }) => {
              const key = subfolderGroupKey(subfolder);
              return (
                <Group key={subfolder} id={key} title={subfolder} count={entries.length} open={displayGroupOpen(key)} onToggle={searching ? undefined : () => toggleGroup(key)}>
                  {entries.map(({ reference, citations }) => <ReferenceEntry key={reference.key} reference={reference} citations={citations} />)}
                </Group>
              );
            })}
          </div>
        )}

        {view === "author" && (
          <div className="ref-grouped">
            {authorView.map(({ letter, refs }) => {
              const key = authorGroupKey(letter);
              return (
                <Group key={letter} id={key} title={letter} count={refs.length} open={displayGroupOpen(key)} onToggle={searching ? undefined : () => toggleGroup(key)}>
                  {refs.map((reference) => <ReferenceEntry key={reference.key} reference={reference} />)}
                </Group>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ReferencesPage() {
  const lastUpdated = data.generatedAt
    ? new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(data.generatedAt))
    : null;
  const cited = data.references.filter((reference) => reference.citations.length > 0);
  const totalCitations = cited.reduce((sum, reference) => sum + reference.citations.length, 0);

  return (
    <PageShell
      wide
      title="References"
      intro={
        <>
          Physlib stores its references in{" "}
          <a href={`https://github.com/${data.repo}/blob/${data.branch}/docs/references.bib`} {...external}><code>docs/references.bib</code></a>
          . This page shows where each one is cited in the Lean files.
        </>
      }
    >
      <p className="ref-summary">
        {cited.length} cited references &middot; {totalCitations} citations across the repo
        {lastUpdated ? ` · Last updated: ${lastUpdated} UTC` : ""}
      </p>
      <References references={data.references} />
    </PageShell>
  );
}
