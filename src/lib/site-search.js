// The rules of Search (/search): what is searched, how a query is matched and how the
// results are ordered. They are those of the Physlib website's search
// (web2/src/lib/physlib-site-search.ts), which runs on its server; here the same index is
// put together in the browser from the site's own data.
//
// A result is { kind, title, href, description }. An entry of the index is a result
// with the text it is matched by.

// The kinds of result, in the order their filters are listed: [one, many].
export const kinds = {
  declaration: ["Declaration", "Declarations"],
  module: ["Module", "Modules"],
  page: ["Page", "Pages"],
  todo: ["TODO", "TODOs"],
  "api-map": ["API map", "API maps"],
  reference: ["Reference", "References"],
};

export const exampleQueries = ["harmonic oscillator", "Wick's theorem", "Lorentz group", "getting started"];
export const RESULT_LIMIT = 40;
export const QUERY_LIMIT = 200;
const docsRoot = "https://physlib.io/docs/";

// Lower-case words, with camelCase and Lean names split where a reader sees a word start.
export function words(text) {
  return text.normalize("NFKC")
    .replace(/([\p{Ll}\d])([\p{Lu}])/gu, "$1 $2")
    .replace(/([\p{Lu}])([\p{Lu}][\p{Ll}])/gu, "$1 $2")
    .toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
}

export function clip(text, length) {
  return text.length <= length ? text : text.slice(0, length - 1).trimEnd() + "…";
}

export function entry(kind, title, href, summary, extra = "") {
  const description = summary.replace(/\s+/g, " ").trim();
  return {
    result: { kind, title, href, description: clip(description, 220) },
    title: words(title),
    shortTitle: kind === "declaration" || kind === "module" ? words(title.split(".").at(-1)) : "",
    qualifiedName: title.toLowerCase(),
    text: words([description, extra].join(" ")),
  };
}

// What the page's address asks for: "?q=<query>&scope=<kind>".
export function readSearchParams(search) {
  const params = new URLSearchParams(search);
  const query = (params.get("q") ?? "").trim().slice(0, QUERY_LIMIT);
  const value = params.get("scope");
  return { query, scope: value && Object.hasOwn(kinds, value) ? value : "all" };
}

export function resultsUrl(query, scope = "all") {
  const params = new URLSearchParams({ q: query });
  if (scope !== "all") params.set("scope", scope);
  return `/search?${params}`;
}

export function todoTaskHref(tag) {
  const encoded = encodeURIComponent(tag);
  return `/tasks?type=todo&q=${encoded}#${encoded}`;
}

// The site's pages. `to` turns a page's address into the link to use for it. The Lean
// documentation is listed only when there are Lean results to go with it.
export function pageEntries({ pages, aliases = {}, headings = {}, hasDocs, to = (href) => href }) {
  const paths = new Set([...Object.keys(pages), ...Object.keys(aliases)]);
  return Array.from(paths)
    .filter((href) => !href.startsWith("/docs/") || hasDocs)
    .map((href) => {
      const labels = aliases[href] ?? [];
      const [title, description] = pages[href] ?? [labels[labels.length - 1], labels[0]];
      return entry("page", title, to(href), description, [...labels, ...(headings[href] ?? [])].join(" "));
    });
}

// The Lean modules and declarations of public/data/declarations.json:
//   { repository, revision, files: { "Physlib/A/B.lean": [[name, kind, line], …] } }
// A module links to its page of the Lean documentation and a declaration to its line of
// the source at the revision the data was read from. Instances without a name are left out.
export function leanEntries(data) {
  if (!data?.files) return [];
  const rows = [];
  for (const [path, declarations] of Object.entries(data.files)) {
    const module = path.replace(/\.lean$/, "").replaceAll("/", ".");
    const encoded = path.split("/").map(encodeURIComponent).join("/");
    rows.push(entry("module", module, docsRoot + encoded.replace(/\.lean$/, ".html"), "Lean module", module));
    for (const [name, kind, line] of declarations) {
      if (name.includes("«anonymous instance")) continue;
      rows.push(entry("declaration", name, `https://github.com/${data.repository}/blob/${data.revision}/${encoded}#L${line}`,
        `${kind} in ${module}`, `${kind} ${module}`));
    }
  }
  return rows;
}

// The API maps of src/data/APIMap.json.
export function apiMapEntries(apiMap, to = (href) => href) {
  return (apiMap?.nodes ?? []).map((node) => {
    const content = node.content.flatMap((section) => [section.intro,
      ...section.subsections.map((sub) => sub.title + " " + sub.body)]);
    return entry("api-map", node.title, to("/api-maps#" + node.path), node.abstract, [node.path, ...content].join(" "));
  });
}

// The entries of src/data/TODO.json. Lean writes most tags as 64-bit numbers, which JSON
// can only hold rounded; `exactTags` (src/data/TODOTags.json) lists every entry's tag as
// text in the same order, and is used when it has one tag for each entry.
export function todoEntries(todos, exactTags, to = (href) => href) {
  const items = todos?.TODOItem ?? [];
  const exact = Array.isArray(exactTags) && exactTags.length === items.length;
  return items.map((item, index) => {
    const tag = exact ? String(exactTags[index]) : String(item.tag);
    const kind = item.isGitHubIssue ? "GitHub issue" : item.isInformalDef ? "Informal definition"
      : item.isInformalLemma ? "Informal lemma" : item.isSemiFormalResult ? "Semiformal result"
      : item.isSorryfulResult ? "Sorryful result" : "TODO";
    const title = item.name === item.file && item.content ? clip(item.content.trim().replace(/\s+/g, " "), 95) : item.name;
    return entry("todo", title, item.isGitHubIssue ? item.githubLink : to(todoTaskHref(tag)),
      `${kind} · ${item.file} — ${item.content}`, `${item.name} ${item.category} ${tag}`);
  });
}

// The references of src/data/References.json.
export function referenceEntries(references, to = (href) => href) {
  return (references?.references ?? []).map((ref) => {
    const summary = [ref.authors.join(", "), ref.venue || ref.year].filter(Boolean).join(" · ");
    return entry("reference", ref.title ?? ref.key, to("/references#reference-" + encodeURIComponent(ref.key)),
      summary || ref.key, [ref.key, ref.year, ...ref.citations.map((citation) => citation.file)].join(" "));
  });
}

// Everything that is searched, from the data given.
export function buildIndex({ pages, aliases, headings, declarations, apiMap, todos, todoTags, references, to }) {
  const lean = leanEntries(declarations);
  return [
    ...pageEntries({ pages, aliases, headings, hasDocs: lean.length > 0, to }),
    ...lean,
    ...apiMapEntries(apiMap, to),
    ...todoEntries(todos, todoTags, to),
    ...referenceEntries(references, to),
  ];
}

function score(row, raw, phrase, terms) {
  if (row.qualifiedName === raw) return 1000;
  if (row.title === phrase) return 900;
  if (row.shortTitle === phrase) return 800;
  let points = row.title.includes(phrase) ? 90 : 0;
  if (row.text.includes(phrase)) points += 15;
  if (row.qualifiedName.includes(raw)) points += 60;
  for (const term of terms) {
    if (row.title.includes(term) || row.qualifiedName.includes(term)) points += 22;
    else if (row.text.includes(term)) points += 3;
    else return 0;
  }
  if (row.result.kind === "api-map" || row.result.kind === "page") points += 7;
  return points;
}

// The results for a query: the best RESULT_LIMIT of `scope` (a kind, or "all"), how many
// there are in that scope, and how many there are of each kind.
export function searchIndex(index, query, scope = "all") {
  const raw = query.trim().slice(0, QUERY_LIMIT).toLowerCase();
  const phrase = words(query.trim().slice(0, QUERY_LIMIT));
  const counts = { page: 0, module: 0, declaration: 0, "api-map": 0, todo: 0, reference: 0 };
  if (!phrase) return { results: [], total: 0, counts };
  const terms = [...new Set(phrase.split(" "))];
  const ranked = [];
  for (const row of index) {
    const relevance = score(row, raw, phrase, terms);
    if (relevance === 0) continue;
    counts[row.result.kind]++;
    if (scope === "all" || row.result.kind === scope) ranked.push({ result: row.result, score: relevance });
  }
  ranked.sort((a, b) => b.score - a.score || a.result.title.length - b.result.title.length
    || a.result.title.localeCompare(b.result.title));
  return { results: ranked.slice(0, RESULT_LIMIT).map((hit) => hit.result), total: ranked.length, counts };
}

// The filters above the results: "All", then each kind that has results or is chosen.
export function resultFilters(counts, scope) {
  const allCount = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const filters = [
    { scope: "all", label: "All", count: allCount },
    ...Object.entries(kinds).map(([kind, labels]) => ({ scope: kind, label: labels[1], count: counts[kind] })),
  ];
  return {
    allCount,
    filters: filters.filter((filter) => filter.count > 0 || filter.scope === scope || filter.scope === "all"),
  };
}
