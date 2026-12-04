// The rules of the API Maps page (/api-maps): how far along a map is, how the maps are
// arranged into the side list and the dependency map, how they are searched, and how the
// address (the part after "?" and after "#") says which view and which map is shown.
//
// A map is a node of src/data/APIMap.json:
//   { path, file, title, alpha, abstract, abstractHeading, url,
//     content: [{ heading, alpha, intro, subsections: [{ title, body }] }],
//     leanReferences: [{ index, file, exists, declarations: [{ text, fullName, kind, line, doc, signature }] }],
//     references: [{ index, text, apiMap }],
//     requirements: [{ done, citations, alpha }],
//     parents: [{ name, path }] }
// `path` is the map's folder in Physlib, and is also what follows "#" in a link to it.

// ─── Status ─────────────────────────────────────────────────────────────────

// How far along a map is, from its claims: each is a run of [n] citations, done unless
// one of them is [TODO]. One of "none", "unstarted", "partial", "complete".
export function apiStatusKind(node) {
  const total = node.requirements.length;
  if (total === 0) return "none";
  const done = node.requirements.filter((r) => r.done).length;
  if (done === total) return "complete";
  if (done === 0) return "unstarted";
  return "partial";
}

export const API_STATUS_LABEL = {
  none: "No claims yet",
  unstarted: "Not started",
  partial: "In progress",
  complete: "Complete",
};

// The line under a map's name in the dependency map.
export function apiStatusText(node) {
  const total = node.requirements.length;
  const done = node.requirements.filter((r) => r.done).length;
  switch (apiStatusKind(node)) {
    case "none": return "No claims yet";
    case "complete": return "Complete";
    case "unstarted": return `0/${total} claims formalized`;
    default: return `${done}/${total} claims formalized`;
  }
}

// ─── The maps by folder ─────────────────────────────────────────────────────

// The maps arranged by where they live in Physlib's folders. This is the order the
// previous / next arrows step through. Only folders on the way to some map appear, and
// a run of folders holding no map and only one subfolder collapses into a single entry
// ("Particles/BeyondTheStandardModel").
//   entry: { path, label, node (or null), children }
function toFolderEntry(trie, labelPrefix = "") {
  if (!trie.node && trie.children.size === 1) {
    const [only] = trie.children.values();
    if (!only.node) return toFolderEntry(only, `${labelPrefix}${trie.segment}/`);
  }
  const children = [...trie.children.values()].sort((a, b) => a.segment.localeCompare(b.segment)).map((child) => toFolderEntry(child));
  return { path: trie.path, label: trie.node ? trie.node.title : `${labelPrefix}${trie.segment}`, node: trie.node, children };
}

// One entry per library root ("Physlib", "QuantumInfo", …) that holds a map.
export function buildFolderTree(nodes) {
  const roots = new Map();
  for (const node of nodes) {
    const segments = node.path.split("/");
    let level = roots;
    let current = null;
    segments.forEach((segment, i) => {
      let next = level.get(segment);
      if (!next) {
        next = { path: segments.slice(0, i + 1).join("/"), segment, node: null, children: new Map() };
        level.set(segment, next);
      }
      current = next;
      level = next.children;
    });
    if (current) current.node = node;
  }
  return [...roots.values()]
    .sort((a, b) => a.segment.localeCompare(b.segment))
    .map((root) => ({
      path: root.path,
      label: root.segment,
      node: root.node,
      children: [...root.children.values()].sort((a, b) => a.segment.localeCompare(b.segment)).map((child) => toFolderEntry(child)),
    }));
}

// The maps in that order, top to bottom.
export function flattenFolderTree(tree) {
  const out = [];
  const walk = (entries) => {
    for (const entry of entries) {
      if (entry.node) out.push(entry.node);
      walk(entry.children);
    }
  };
  walk(tree);
  return out;
}

// What the page shows for the address `activePath`:
//   entries   the maps in menu order
//   index     where the map being shown is in that order
//   missing   true for a map other maps cite but nobody has written yet
//   current   { path, title, node } (node is null for a missing map), or undefined
// A path that names nothing falls back to the first map, so the page is never blank.
export function resolveApiMap(nodes, activePath) {
  const entries = flattenFolderTree(buildFolderTree(nodes));
  const found = entries.findIndex((entry) => entry.path === activePath);
  let citedName = null;
  for (const node of nodes) {
    const parent = node.parents.find((p) => p.path === activePath);
    if (parent) { citedName = parent.name; break; }
  }
  const missing = found < 0 && citedName !== null;
  const index = found >= 0 ? found : 0;
  const current = missing
    ? { path: activePath, title: citedName, node: null }
    : entries[index] && { path: entries[index].path, title: entries[index].title, node: entries[index] };
  return { entries, index, missing, current };
}

// Who cites each map: path -> the maps that list it among their parents.
export function dependentsByPath(nodes) {
  const map = new Map();
  for (const node of nodes) {
    for (const parent of node.parents) {
      const list = map.get(parent.path) ?? [];
      list.push(node);
      map.set(parent.path, list);
    }
  }
  return map;
}

// ─── The maps by citation (the dependency map's graph) ──────────────────────

// Depth-first flattening of the forest below.
export function flattenApiMapForest(forest) {
  const out = [];
  const walk = (entries) => {
    for (const entry of entries) {
      out.push(entry);
      walk(entry.children);
    }
  };
  walk(forest);
  return out;
}

// Each map's first parent, preferring one that has its own API-map.md and falling back
// to the first unwritten one. The citations form a graph, not a tree; picking one edge
// per map is what makes a tree drawable at all.
function buildPrimaryParentMap(nodes) {
  const byPath = new Map(nodes.map((n) => [n.path, n]));
  const map = new Map();
  for (const node of nodes) {
    const realParent = node.parents.find((p) => byPath.has(p.path));
    const parent = realParent ?? node.parents[0];
    if (parent) map.set(node.path, parent);
  }
  return map;
}

// Nests every map under its primary parent, and gives every cited-but-unwritten map its
// own top-level entry (with `node` null) so it is still visible and clickable.
//   entry: { path, title, node, primaryParentPath, children }
export function buildApiMapForest(nodes) {
  const byPath = new Map(nodes.map((n) => [n.path, n]));
  const primaryParentOf = buildPrimaryParentMap(nodes);

  const childrenOf = new Map();
  for (const node of nodes) {
    const parent = primaryParentOf.get(node.path);
    if (parent) {
      const siblings = childrenOf.get(parent.path) ?? [];
      siblings.push(node);
      childrenOf.set(parent.path, siblings);
    }
  }

  // The citations can contain a cycle among written maps (two maps each listing the
  // other as a parent). Every chain of primary parents either ends (at a root or an
  // unwritten map) or loops back on itself; find each loop's entry point so that it
  // becomes the top-level entry the rest nests under. Without this a map stuck in a
  // cycle has no root to hang from and disappears from the tree.
  const walkState = new Map();
  const cycleEntries = new Set();
  function findCycleEntries(path) {
    if (walkState.has(path)) return;
    walkState.set(path, "visiting");
    const parent = primaryParentOf.get(path);
    if (parent && byPath.has(parent.path)) {
      if (walkState.get(parent.path) === "visiting") cycleEntries.add(parent.path);
      else findCycleEntries(parent.path);
    }
    walkState.set(path, "done");
  }
  for (const node of nodes) findCycleEntries(node.path);

  const byTitle = (a, b) => a.title.localeCompare(b.title);
  // So that a map is never drawn under more than one top-level entry.
  const placed = new Set();

  // `parentPath` is the parent the entry is actually drawn under: null for a top-level
  // entry, including a map that roots the forest because it is a cycle's entry point.
  function toEntry(path, title, node, parentPath, pathVisited) {
    placed.add(path);
    const children = (childrenOf.get(path) ?? [])
      .filter((child) => !pathVisited.has(child.path) && !placed.has(child.path))
      .sort(byTitle)
      .map((child) => toEntry(child.path, child.title, child, path, new Set(pathVisited).add(child.path)));
    return { path, title, node, primaryParentPath: parentPath, children };
  }

  const realRoots = nodes.filter((n) => {
    const parent = primaryParentOf.get(n.path);
    return !parent || cycleEntries.has(n.path);
  });

  // Every unwritten map that is somebody's primary parent, in first-cited order.
  const phantomRoots = [];
  for (const node of nodes) {
    const parent = primaryParentOf.get(node.path);
    if (parent && !byPath.has(parent.path) && !phantomRoots.some((p) => p.path === parent.path)) phantomRoots.push(parent);
  }

  const forest = [
    ...realRoots.map((n) => toEntry(n.path, n.title, n, null, new Set([n.path]))),
    ...phantomRoots.filter((p) => !placed.has(p.path)).map((p) => toEntry(p.path, p.name, null, null, new Set([p.path]))),
  ];
  return forest.sort(byTitle);
}

// What the dependency map's list view shows for `activePath`: the map's name, the maps
// it cites and the maps that cite it. Each link is { path, title, node (or undefined) }.
// Returns null when there are no maps at all.
export function citationNeighbours(nodes, activePath) {
  const byPath = new Map(nodes.map((node) => [node.path, node]));
  const referenced = nodes.flatMap((node) => node.parents).find((entry) => entry.path === activePath);
  const selected = byPath.get(activePath) ?? (referenced ? undefined : flattenFolderTree(buildFolderTree(nodes))[0]);
  const path = selected?.path ?? referenced?.path;
  if (!path) return null;
  const cites = selected?.parents.map((parent) => ({ path: parent.path, title: byPath.get(parent.path)?.title ?? parent.name, node: byPath.get(parent.path) })) ?? [];
  const citedBy = nodes
    .filter((node) => node.parents.some((parent) => parent.path === path))
    .map((node) => ({ path: node.path, title: node.title, node }));
  return { title: selected?.title ?? referenced?.name, cites, citedBy };
}

// ─── The side list ──────────────────────────────────────────────────────────

// The list of maps the side list and the search work from, as physlib.io's
// /api/roadmap-sidebar answers it. `native` is src/data/RoadmapNativeFolders.json; every
// map has to live in a folder that file knows, and it is an error if one does not.
//   article: { kind: "map", target, title, folder, status }
export function makeSidebarManifest(native, maps) {
  const folders = new Set(["Physlib", "PhyslibAlpha", ...native.quantumInfoFolders]);
  for (const entry of native.folders) {
    for (const library of [...entry.libraries, ...entry.apiMaps]) folders.add(`${library}/${entry.path.replaceAll(".", "/")}`);
  }
  const articles = maps.map((map) => {
    if (!folders.has(map.path)) throw new Error(`API map folder missing from native tree: ${map.path}`);
    return { kind: "map", target: map.path, title: map.title, folder: map.path, status: apiStatusKind(map) };
  });
  return { articles };
}

// The folders an article is listed under: its path without the leading "Physlib" or
// "PhyslibAlpha".
export function displayedFolder(article) {
  return article.folder.split("/").filter(Boolean).filter((part, i) => i !== 0 || (part !== "Physlib" && part !== "PhyslibAlpha"));
}

// The side list's tree of folders.
//   folder: { path, name, sourceFolders (a Set of Physlib folders), articles, folders }
// The root is the folder with an empty path.
export function buildSidebarTree(articles) {
  const root = { path: "", name: "", sourceFolders: new Set(), articles: [], folders: [] };
  const known = new Map([["", root]]);
  for (const item of articles) {
    let parent = root;
    const segments = displayedFolder(item);
    const source = item.folder.split("/");
    const prefix = source.slice(0, source.length - segments.length);
    for (const segment of segments) {
      prefix.push(segment);
      const path = parent.path ? `${parent.path}/${segment}` : segment;
      let next = known.get(path);
      if (!next) {
        next = { path, name: segment, sourceFolders: new Set(), articles: [], folders: [] };
        parent.folders.push(next);
        known.set(path, next);
      }
      next.sourceFolders.add(prefix.join("/"));
      parent = next;
    }
    parent.articles.push(item);
  }
  for (const node of known.values()) node.folders.sort((a, b) => a.name.localeCompare(b.name));
  return root;
}

// Where a folder's name may wrap: before a capital that follows a small letter, and
// before a "." or "/".
export function folderNameParts(value) {
  return value.split(/(?<=[a-z])(?=[A-Z])|(?=[./])/);
}

// ─── Search ─────────────────────────────────────────────────────────────────

export const SEARCH_PAGE_SIZE = 12;

// Text as the search compares it: "HarmonicOscillator" becomes "harmonic oscillator",
// and anything that is not a letter or a digit becomes a space.
export function searchWords(text) {
  return text
    .normalize("NFKC")
    .replace(/([\p{Ll}\d])([\p{Lu}])/gu, "$1 $2")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// The articles whose title or folder contains every word of the query.
export function searchArticles(articles, query) {
  const words = searchWords(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return articles.filter((article) => {
    const text = searchWords([article.title, article.target].join(" "));
    return words.every((word) => text.includes(word));
  });
}

// ─── Addresses ──────────────────────────────────────────────────────────────

// What follows "#" in a link to a map.
export function apiMapHash(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}

// The address of a map on this site. Pass it through `to()` before using it as a link.
export const apiMapAddress = (path) => `/api-maps#${path}`;
export const articleAddress = (article) => `/api-maps#${apiMapHash(article.target)}`;

// The address of the "Create an API Map" view. physlib.io has it at /api-maps/new; here
// it is a view of /api-maps chosen by "?new=1".
export function newApiMapAddress({ path, title } = {}) {
  return `/api-maps?new=1${path ? `&path=${encodeURIComponent(path)}` : ""}${title ? `&title=${encodeURIComponent(title)}` : ""}`;
}

// Whether the address asks for the "Create an API Map" view, and what it starts from.
export function readNewApiMapQuery(search) {
  const params = new URLSearchParams(search);
  return {
    isNew: params.has("new"),
    path: (params.get("path") ?? "").replace(/^\/+|\/+$/g, ""),
    title: params.get("title") ?? "",
  };
}

// The part after "#", decoded. Empty when it cannot be decoded.
export function readFragment(hash) {
  try { return decodeURIComponent(hash.replace(/^#/, "")); } catch { return ""; }
}

// An old bookmark of a Lean file: "file=Physlib/Foo/Bar&view=docs&anchor=name".
export function parseWikiFile(fragment) {
  const match = /^(file|verso)=([^&]+)(?:&view=docs)?(?:&anchor=(.*))?$/u.exec(fragment);
  if (!match) return undefined;
  return { kind: match[1], path: match[2], anchor: match[3] ?? "" };
}

// The bookmark for a documentation page: "/docs/Physlib/Foo/Bar.html" -> "file=Physlib/Foo/Bar".
export function docsFileFragment(pathname, hash = "") {
  const match = /^\/docs\/((?:Physlib|PhyslibAlpha|QuantumInfo)(?:\/[^/]+)*)\.html$/u.exec(pathname);
  if (!match) return undefined;
  return `file=${match[1]}${hash ? `&anchor=${hash.replace(/^#/, "")}` : ""}`;
}

// A fragment that belongs to the Globe rather than to the API Maps: "d=…", "f=…",
// "dir=…" or "project=…".
export function isGlobeFragment(fragment) {
  return /^(?:d|f|dir|project)=/.test(fragment);
}

// Where a visitor to /api-tracker is sent. On physlib.io that address is the Globe, with
// the API Map reader opening over it for a "#<map>" link. Here the reader lives on
// /api-maps, so a link to a map goes there and everything else goes to the Globe.
// physlib.io's /api-tracker/new and /api-tracker/articles are "?new=1" and "#<map>" here.
export function apiTrackerDestination(search, hash) {
  const fragment = readFragment(hash);
  const { isNew } = readNewApiMapQuery(search);
  if (isNew) return `/api-maps${search}${hash}`;
  if (!fragment || isGlobeFragment(fragment)) return `/globe${search}${hash}`;
  return `/api-maps${search}${hash}`;
}

// ─── Documentation pages ────────────────────────────────────────────────────

// Lean module -> its page in the published documentation, e.g.
//   "Physlib/SpaceAndTime/Time/Basic" -> "/docs/Physlib/SpaceAndTime/Time/Basic.html".
// `searchRows` is the documentation's search index ([{ kind, href }]); `native` is
// src/data/RoadmapNativeFolders.json, whose `formerFiles` says which files have moved.
// A module with no page in the index is left out, and links to it go to the source.
export function moduleReferences(searchRows, native) {
  const result = {};
  for (const row of searchRows) {
    if (row.kind !== "module") continue;
    const module = /^\/docs\/((?:Physlib|PhyslibAlpha|QuantumInfo)(?:\/[^/#?]+)*)\.html$/u.exec(row.href)?.[1];
    if (module) result[module] = row.href;
  }
  for (const [oldFile, currentFile] of Object.entries(native?.formerFiles ?? {})) {
    const before = oldFile.replace(/\.lean$/, "");
    const after = currentFile.replace(/\.lean$/, "");
    const destination = result[after] ?? result[before];
    if (destination) {
      result[before] ??= destination;
      result[after] ??= destination;
    }
  }
  return result;
}

// Where an old file bookmark leads: the module's documentation page, at the bookmarked
// declaration. Undefined when the documentation has no page for the module.
export function wikiFileDestination(file, referencePaths) {
  const docs = Object.hasOwn(referencePaths, file.path) ? referencePaths[file.path] : undefined;
  if (!docs) return undefined;
  return docs + (file.anchor ? `#${file.anchor.replaceAll("___", ".")}` : "");
}

// The three maps the opening view suggests, when they exist.
export const STARTING_POINTS = [
  "Physlib/ClassicalMechanics/DampedHarmonicOscillator",
  "Physlib/Cosmology/FLRW",
  "Physlib/Thermodynamics/Temperature",
];

export function startingPoints(nodes) {
  return STARTING_POINTS.flatMap((folder) => nodes.filter((node) => node.path === folder));
}
