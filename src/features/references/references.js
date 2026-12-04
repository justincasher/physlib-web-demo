// The rules of the References page: how references are searched, ordered and grouped,
// and how the view being shown is written in the address after the "#".
//
// A reference is an entry of src/data/References.json:
//   { key, inBib, authors, authorSortKey, title, year, venue, url, count,
//     citations: [{ file, line, subfolder, url }] }

export const CITED_PAGE_SIZE = 20;

// Everything a visitor might type to find a reference: its title, authors, key, venue
// and year, and the Lean files that cite it.
export function searchText(reference) {
  return [reference.key, reference.title ?? "", ...reference.authors, reference.venue, reference.year ?? "", ...reference.citations.map((c) => c.file)]
    .join(" ")
    .toLowerCase();
}

// Every word of the query has to appear somewhere, in any order ("tong statistical",
// "landau 1976", "harmonicoscillator").
export function matchesSearch(haystack, query) {
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((term) => haystack.includes(term));
}

// The references to list. With a search, those that match it; without one, those cited
// somewhere, plus the one a "#reference-<key>" link points at even if nothing cites it.
export function filterReferences(references, search, linkedKey) {
  if (search.trim()) return references.filter((r) => matchesSearch(searchText(r), search));
  return references.filter((r) => r.citations.length > 0 || r.key === linkedKey);
}

// A Google Scholar search for a reference that has no link of its own.
export function scholarUrl(reference) {
  if (reference.url || !reference.title || reference.authors.length === 0) return null;
  return `https://scholar.google.com/scholar?q=${encodeURIComponent(`${reference.title} ${reference.authors[0]}`)}`;
}

const byTitle = (a, b) => (a.title ?? a.key).localeCompare(b.title ?? b.key);

// "Most Cited": the most cited first, then by title.
export function citedOrder(references) {
  return [...references].sort((a, b) => b.count - a.count || byTitle(a, b));
}

// The page of the "Most Cited" list to show: the one asked for, or otherwise the page
// holding the linked reference, or the first. Returns { page, pageCount, items }.
export function citedPage(ordered, { chosen, linkedKey }) {
  const pageCount = Math.max(1, Math.ceil(ordered.length / CITED_PAGE_SIZE));
  const linkedIndex = linkedKey ? ordered.findIndex((r) => r.key === linkedKey) : -1;
  const wanted = chosen ?? (linkedIndex >= 0 ? Math.floor(linkedIndex / CITED_PAGE_SIZE) + 1 : 1);
  const page = Math.min(wanted, pageCount);
  return { page, pageCount, items: ordered.slice((page - 1) * CITED_PAGE_SIZE, page * CITED_PAGE_SIZE) };
}

// "By Subfolder": [{ subfolder, entries: [{ reference, citations }] }]. A reference
// appears under every subfolder that cites it, with only that subfolder's citations.
export function groupBySubfolder(references) {
  const groups = new Map();
  for (const reference of references) {
    const bySubfolder = new Map();
    if (reference.citations.length === 0) bySubfolder.set("No citing subfolder", []);
    for (const citation of reference.citations) {
      if (!bySubfolder.has(citation.subfolder)) bySubfolder.set(citation.subfolder, []);
      bySubfolder.get(citation.subfolder).push(citation);
    }
    for (const [subfolder, citations] of bySubfolder) {
      if (!groups.has(subfolder)) groups.set(subfolder, []);
      groups.get(subfolder).push({ reference, citations });
    }
  }
  return [...groups]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([subfolder, entries]) => ({
      subfolder,
      entries: entries.sort((a, b) => b.citations.length - a.citations.length || byTitle(a.reference, b.reference)),
    }));
}

// The letter a reference is filed under: the first of its author sort key, or "#".
export function authorLetterOf(reference) {
  if (reference.authors.length === 0) return "#";
  const letter = reference.authorSortKey[0]?.toUpperCase() ?? "#";
  return /[A-Z]/.test(letter) ? letter : "#";
}

// "Alphabetical by Author": [{ letter, refs }], with "#" last.
export function groupByAuthor(references) {
  const groups = new Map();
  for (const reference of references) {
    const letter = authorLetterOf(reference);
    if (!groups.has(letter)) groups.set(letter, []);
    groups.get(letter).push(reference);
  }
  return [...groups]
    .sort((a, b) => (a[0] === "#" ? 1 : b[0] === "#" ? -1 : a[0].localeCompare(b[0])))
    .map(([letter, refs]) => ({
      letter,
      refs: refs.sort((a, b) => a.authorSortKey.localeCompare(b.authorSortKey) || a.key.localeCompare(b.key)),
    }));
}

// The ids of the things a link can point at.
export const subfolderGroupKey = (subfolder) => `subfolder:${subfolder}`;
export const authorGroupKey = (letter) => `author:${letter}`;
export const referenceAnchor = (key) => `reference-${key}`;

// What the part of the address after "#" selects:
//   { view: "cited", reference? }      "#cited", or "#reference-<key>" for one reference
//   { view: "subfolder", subfolder? }  "#subfolder" or "#subfolder:<name>"
//   { view: "author", letter? }        "#author" or "#author:<letter>"
export function decodeReferencesHash(hash) {
  const raw = hash.replace(/^#/, "");
  if (raw.startsWith("reference-")) {
    try {
      return { view: "cited", reference: decodeURIComponent(raw.slice("reference-".length)) };
    } catch {
      return { view: "cited" };
    }
  }
  for (const [view, field] of [["subfolder", "subfolder"], ["author", "letter"]]) {
    if (!raw.startsWith(view)) continue;
    const rest = raw.slice(view.length);
    if (!rest.startsWith(":")) return { view };
    try {
      return { view, [field]: decodeURIComponent(rest.slice(1)) };
    } catch {
      return { view };
    }
  }
  return { view: "cited" };
}

export function encodeReferencesHash(selection) {
  if (selection.view === "subfolder") return selection.subfolder ? `#subfolder:${encodeURIComponent(selection.subfolder)}` : "#subfolder";
  if (selection.view === "author") return selection.letter ? `#author:${encodeURIComponent(selection.letter)}` : "#author";
  return "#cited";
}

// "Last updated" for the data, in UTC, or null when the data does not say.
export function lastUpdated(generatedAt) {
  if (!generatedAt) return null;
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(generatedAt));
}
