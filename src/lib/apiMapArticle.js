// Turning an API-map.md (as src/data/APIMap.json carries it) into the sections of the
// article shown on /api-maps, and back into Markdown for the edit view.
//
// The article mirrors the file's own shape: the abstract is the lead, each "###"
// subsection of the content is a section, and the Lean references and the literature
// references close the article. Every piece a reader can edit keeps the exact Markdown
// it came from, so a suggested edit is a diff against the real file text.

// ─── Links ──────────────────────────────────────────────────────────────────

export function sourceUrl(repo, branch, file, line) {
  return `https://github.com/${repo}/blob/${branch}/${file}${line ? `#L${line}` : ""}`;
}

// Where a declaration named in a Lean reference leads: its source on GitHub, and its
// documentation page when `referencePaths` (module -> page) has one for the file.
export function declarationLinks({ repo, branch, commit, referencePaths }, file, decl) {
  const page = referencePaths[file.replace(/\.lean$/, "")];
  const docs = page && decl.fullName ? `${page}#${encodeURIComponent(decl.fullName)}` : page;
  return { source: sourceUrl(repo, commit || branch, file, decl.line), docs };
}

export function historyUrl(repo, branch, file) {
  return `https://github.com/${repo}/commits/${branch}/${file}`;
}

export function treeUrl(repo, branch, dir) {
  return `https://github.com/${repo}/tree/${branch}/${dir}`;
}

// GitHub's editor for an existing file. It forks and opens a pull request on commit.
export function editFileUrl(repo, branch, file) {
  return `https://github.com/${repo}/edit/${branch}/${file}`;
}

// The open issues filed about one API map, Physlib's equivalent of a talk page.
export function talkUrl(repo, title) {
  const q = `is:issue is:open label:API "${title}"`;
  return `https://github.com/${repo}/issues?q=${encodeURIComponent(q)}`;
}

// "Physlib/SpaceAndTime/Time" -> "Physlib.SpaceAndTime.Time".
export const moduleOf = (path) => path.replace(/\//g, ".");

// A link written in an article may only lead to a web page, an e-mail address, another
// page of this site or a place on the page. Anything else gives null.
export function safeUrl(href) {
  if (typeof href !== "string") return null;
  const value = href.trim();
  if (/^(https?:|mailto:)/i.test(value)) return value;
  if (/^[/#?]/.test(value) && !value.startsWith("//")) return value;
  return null;
}

// ─── Sections ───────────────────────────────────────────────────────────────

// What a suggested edit does to API-map.md, in the terms a bot applying it would need
// (see apiMapIssue.js). Headings are given without their "## " / "### " markers.
//   { op: "replace-abstract", heading }              replace the body of the abstract
//   { op: "replace-section", section }               replace "## section", heading and all
//   { op: "replace-subsection", section, subsection } replace "### subsection" of "## section"
//   { op: "replace-article" }                        everything from the abstract to "## Lean References"
//   { op: "add-subsection", section, after, create } insert a new "### " subsection
//   { op: "create-file" }                            create the file
//
// What a reader's edit replaces in the file (an "edit target"):
//   { label, location, source, shape, operation }
// `shape` is "lead" (the abstract alone), "section" (one section, starting at its
// heading), "article" (the whole editable article) or "new" (a section not there yet).

const slug = (s) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");

function contentSectionSource(c) {
  return [`## ${c.heading}`, ...(c.intro ? [c.intro] : []), ...c.subsections.map((s) => `### ${s.title}\n\n${s.body}`)].join("\n\n");
}

// Builds the article for a map's sections. Takes the pieces rather than the node so the
// edit preview can run a reader's edited Markdown through it.
//   { lead, leadAlpha, leadEdit, intro: [{ body, alpha }],
//     sections: [{ id, number, title, level (2 or 3), body, alpha, edit }] }
export function buildArticle(abstractHeading, abstract, content) {
  const sections = [];
  const intro = [];
  const used = new Set();
  const uniqueId = (title) => {
    let id = `apimap-${slug(title) || "section"}`;
    for (let n = 2; used.has(id); n++) id = `apimap-${slug(title)}-${n}`;
    used.add(id);
    return id;
  };

  // A single content section (every current map) flattens: its subsections become the
  // article's sections. With both "## Content" and "## Content (Alpha)", each is a
  // section and its subsections nest.
  const nested = content.length > 1;
  content.forEach((c, ci) => {
    if (nested) {
      sections.push({
        id: uniqueId(c.heading),
        number: String(ci + 1),
        title: c.heading,
        level: 2,
        body: c.intro,
        alpha: c.alpha,
        edit: {
          label: c.heading,
          location: `the whole \`## ${c.heading}\` section`,
          source: contentSectionSource(c),
          shape: "section",
          operation: { op: "replace-section", section: c.heading },
        },
      });
    } else if (c.intro) {
      intro.push({ body: c.intro, alpha: c.alpha });
    }
    c.subsections.forEach((s, si) => {
      sections.push({
        id: uniqueId(s.title),
        number: nested ? `${ci + 1}.${si + 1}` : String(si + 1),
        title: s.title,
        level: nested ? 3 : 2,
        body: s.body,
        alpha: c.alpha,
        edit: {
          label: s.title,
          location: `the subsection \`### ${s.title}\` of \`## ${c.heading}\``,
          source: `### ${s.title}\n\n${s.body}`,
          shape: "section",
          operation: { op: "replace-subsection", section: c.heading, subsection: s.title },
        },
      });
    });
  });

  return {
    lead: abstract,
    leadAlpha: abstractHeading.endsWith("(Alpha)"),
    leadEdit: {
      label: "Abstract",
      location: `the \`## ${abstractHeading}\` section`,
      source: abstract,
      shape: "lead",
      operation: { op: "replace-abstract", heading: abstractHeading },
    },
    intro,
    sections,
  };
}

// The editable part of an API-map.md (abstract and content) as Markdown.
export function articleSource(node) {
  return [`## ${node.abstractHeading}`, node.abstract, ...node.content.map(contentSectionSource)].join("\n\n");
}

export function wholeArticleTarget(node) {
  return {
    label: "the abstract and content",
    location: "everything from the abstract down to `## Lean References`",
    source: articleSource(node),
    shape: "article",
    operation: { op: "replace-article" },
  };
}

export const NEW_SECTION_TITLE = "Title of the new section";

// The skeleton a new section starts from.
export const NEW_SECTION_TEMPLATE = [
  `### ${NEW_SECTION_TITLE}`,
  "",
  "State the concept as you would explain it to a colleague, then cite the Lean",
  "declarations that formalize it. [TODO]",
].join("\n");

// The subsections a new section can be placed after: those of the map's
// "## Content (Alpha)", where new text goes since it is not yet reviewed.
export function newSectionPositions(node) {
  return node.content.find((c) => c.alpha)?.subsections.map((s) => s.title) ?? [];
}

// Adding a section. New text is unreviewed, so it goes into "## Content (Alpha)", after
// the subsection `after` or at its start when `after` is null. When the map has no such
// section, it goes into a new one after the existing content.
export function newSectionTarget(node, after) {
  const alpha = node.content.find((c) => c.alpha);
  let location;
  let operation;
  if (alpha) {
    location = after
      ? `a new subsection of \`## ${alpha.heading}\`, placed after \`### ${after}\``
      : `a new subsection at the start of \`## ${alpha.heading}\``;
    operation = { op: "add-subsection", section: alpha.heading, after };
  } else {
    const last = node.content[node.content.length - 1];
    location = last
      ? `a new subsection in a new \`## Content (Alpha)\` section, placed after \`## ${last.heading}\``
      : "a new subsection in a new `## Content (Alpha)` section, placed after the abstract";
    operation = { op: "add-subsection", section: "Content (Alpha)", after: null, create: { after: last ? last.heading : null } };
  }
  return { label: "New section", location, source: NEW_SECTION_TEMPLATE, shape: "new", operation };
}

// The skeleton of a new section must have been turned into a real section. Returns the
// problem to show, or null.
export function validateNewSection(text) {
  const heading = text.split("\n").find((l) => /^### /.test(l));
  if (!heading) return "Start the section with a ### title.";
  if (heading.slice(4).trim() === NEW_SECTION_TITLE) return "Give the section a title.";
  if (text.trim() === NEW_SECTION_TEMPLATE.trim()) return "Write the section first.";
  return null;
}

// Reads Markdown back into abstract and content: the inverse of `articleSource`, used
// to preview an edit. Like Physlib's own reader it is forgiving: a "###" before any
// "##" lands in an untitled content section.
export function parseArticleSource(text) {
  let abstractHeading = "Abstract";
  const abstract = [];
  const content = [];
  let mode = "abstract";
  let sub = null;
  let intro = [];
  let current = null;
  const flush = () => {
    if (current) {
      if (sub) current.subsections.push({ title: sub.title, body: sub.body.join("\n").trim() });
      current.intro = intro.join("\n").trim();
    }
    sub = null;
    intro = [];
  };
  const openContent = (heading) => {
    flush();
    current = { heading, alpha: heading.endsWith("(Alpha)"), intro: "", subsections: [] };
    content.push(current);
    mode = "content";
  };
  for (const line of text.split("\n")) {
    if (/^## /.test(line)) {
      const heading = line.slice(3).trim();
      if (/^Abstract/.test(heading)) {
        flush();
        current = null;
        mode = "abstract";
        abstractHeading = heading;
      } else {
        openContent(heading);
      }
      continue;
    }
    if (/^### /.test(line)) {
      if (!current) openContent("Content (Alpha)");
      if (sub) current.subsections.push({ title: sub.title, body: sub.body.join("\n").trim() });
      sub = { title: line.slice(4).trim(), body: [] };
      continue;
    }
    if (mode === "abstract") abstract.push(line);
    else if (sub) sub.body.push(line);
    else intro.push(line);
  }
  flush();
  return { abstractHeading, abstract: abstract.join("\n").trim(), content };
}

// ─── Citations ──────────────────────────────────────────────────────────────

// A citation is of kind "lean" ([n], a Lean reference) or "lit" ({n}, literature).
export const citeKey = (kind, n) => `${kind}-${n}`;
export const referenceId = (kind, n) => `apimap-ref-${kind}-${n}`;

// Code spans, display maths and inline maths, which citations and Markdown leave alone.
const PROTECTED = /(`[^`\n]*`|(?<!\\)\$\$[\s\S]+?(?<!\\)\$\$|(?<![\\$])\$(?!\$)(?:\\.|[^\\$\n])+\$(?!\$))/;

// Rewrites the map's citation syntax into Markdown links the article's renderer picks
// out by their "#cite-…" address: [n] (Lean), {n} (literature) and [TODO] (not yet
// formalized), set flush against the text they cite, as footnote marks are. Each
// citation gets a unique id, recorded in `occurrences` (a Map from citeKey to ids, in
// reading order) so the reference lists can link back to it.
export function linkCitations(markdown, occurrences, idPrefix) {
  const record = (kind, n) => {
    const key = citeKey(kind, n);
    const list = occurrences.get(key) ?? [];
    const id = `${idPrefix}-${key}-${list.length}`;
    list.push(id);
    occurrences.set(key, list);
    return `[${n}](#cite-${kind}-${n}-${id})`;
  };
  return markdown
    .split(PROTECTED)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part
            .replace(/[ \t]*(?:\n[ \t]*)?\[(TODO|\d+(?:\s*,\s*\d+)*)\](?!\()/g, (_, inner) =>
              inner === "TODO"
                ? "[TODO](#cite-todo)"
                : inner
                    .split(",")
                    .map((n) => record("lean", Number(n.trim())))
                    .join(""),
            )
            .replace(/[ \t]*(?:\n[ \t]*)?\{\s*(\d+)\s*\}/g, (_, n) => record("lit", Number(n))),
    )
    .join("");
}

// Reads a "#cite-…" address back into what it cites: { kind, n, id }, { kind: "todo" },
// or null.
export function parseCiteHref(href) {
  if (href === "#cite-todo") return { kind: "todo" };
  const m = href.match(/^#cite-(lean|lit)-(\d+)-(.+)$/);
  return m ? { kind: m[1], n: Number(m[2]), id: m[3] } : null;
}

export function findLeanReference(refs, n) {
  return refs.find((r) => r.index === n);
}

export function findReference(refs, n) {
  return refs.find((r) => r.index === n);
}

// "a", "b", …, "z", "aa", …: the labels of the literature references.
export function backlinkLabel(i) {
  let s = "";
  let n = i;
  do {
    s = String.fromCharCode(97 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}

// The folder of the API map a literature reference points at, or null.
export function referencedApiMap(text) {
  return text.match(/((?:Physlib|PhyslibAlpha|QuantumInfo)\/[^\s,;)]*?)\/API-map\.md/)?.[1] ?? null;
}

// How a reference to another API map is named in the reference list. Undefined when
// the entry is only the file's path, and the map's own title should be used.
export function apiMapReferenceLabel(reference) {
  const name = reference.text.split("—")[0].replace(/\s*API map\s*$/i, "").trim();
  return name === `${reference.apiMap}/API-map.md` ? undefined : name;
}

// A literature reference's text, with its bare web addresses made into Markdown links.
export function linkBareUrls(text) {
  return text.replace(/https?:\/\/[^\s<>]+[^\s<>.,;:)]/g, (url) => `<${url}>`);
}

// ─── Maths ──────────────────────────────────────────────────────────────────

// Maths is taken out of the Markdown before it is parsed, so that "_" and "*" inside a
// formula are not read as emphasis, and put back as it is drawn. Each formula is
// replaced by a marker made of two characters that never occur in ordinary text.
const MATH_OPEN = "";
const MATH_CLOSE = "";
const MATH_MARKER = new RegExp(`${MATH_OPEN}(\\d+)${MATH_CLOSE}`);

// { text, math: [{ tex, display }] }: the Markdown with $…$ and $$…$$ replaced by markers.
export function extractMath(markdown) {
  const math = [];
  const text = markdown
    .split(PROTECTED)
    .map((part, i) => {
      if (i % 2 === 0 || part.startsWith("`")) return part;
      const display = part.startsWith("$$");
      math.push({ tex: display ? part.slice(2, -2).trim() : part.slice(1, -1), display });
      return `${MATH_OPEN}${math.length - 1}${MATH_CLOSE}`;
    })
    .join("");
  return { text, math };
}

// Splits a run of text at its markers: strings, and { tex, display } for each formula.
export function splitMath(text, math) {
  return text
    .split(MATH_MARKER)
    .map((part, i) => (i % 2 === 0 ? part : (math[Number(part)] ?? "")))
    .filter((part) => part !== "");
}

// The same text with every formula written out again as it was typed, for code.
export function restoreMath(text, math) {
  return splitMath(text, math)
    .map((part) => (typeof part === "string" ? part : part.display ? `$$${part.tex}$$` : `$${part.tex}$`))
    .join("");
}

// The few character references Markdown text may carry ("&amp;", "&#8212;").
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", copy: "©" };

export function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name) => {
    if (name[0] === "#") {
      const code = name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

// ─── Status ─────────────────────────────────────────────────────────────────

// Which parts of a map are Alpha. The abstract and the content are marked separately
// ("## Abstract (Alpha)", "## Content (Alpha)"), so a map can have a reviewed abstract
// over Alpha content, or the reverse, or both "## Content" and "## Content (Alpha)".
//   { abstract, content ("all", "some" or "none"), any, mixed }
// `mixed` means some parts are Alpha and others are not; then each Alpha part is marked
// where it appears.
export function alphaParts(node) {
  const alphaSections = node.content.filter((c) => c.alpha).length;
  const content =
    node.content.length === 0
      ? node.alpha ? "all" : "none"
      : alphaSections === node.content.length ? "all" : alphaSections > 0 ? "some" : "none";
  const any = node.alpha || content !== "none";
  return { abstract: node.alpha, content, any, mixed: any && !(node.alpha && content === "all") };
}

// What is Alpha, in words: "the abstract", "part of the content", …
export function alphaPartsPhrase(parts) {
  return [
    parts.abstract ? "the abstract" : null,
    parts.content === "all" ? "the content" : parts.content === "some" ? "part of the content" : null,
  ]
    .filter(Boolean)
    .join(" and ");
}

export function claimCounts(node) {
  return { done: node.requirements.filter((r) => r.done).length, total: node.requirements.length };
}

// The article's "On this page" list: its sections, then "See also", "Lean declarations"
// and "References" numbered on from them.
export function tableOfContents(node, article) {
  const toc = article.sections.map(({ id, number, title, level }) => ({ id, number, title, level }));
  const extra = [
    { id: "apimap-see-also", title: "See also", show: node.parents.length > 0 },
    { id: "apimap-lean-declarations", title: "Lean declarations", show: node.leanReferences.length > 0 },
    { id: "apimap-references", title: "References", show: true },
  ];
  let n = article.sections.filter((s) => s.level === 2).length;
  for (const e of extra) if (e.show) toc.push({ id: e.id, number: String(++n), title: e.title, level: 2 });
  return toc;
}

// ─── Diff ───────────────────────────────────────────────────────────────────

// A line diff (longest common subsequence): [{ op: " ", "-" or "+", text }]. Sections
// are at most a few hundred lines, so the quadratic table is fine.
export function lineDiff(before, after) {
  // An empty text is no lines, not one blank one, so a new section diffs as all additions.
  const a = before === "" ? [] : before.split("\n");
  const b = after === "" ? [] : after.split("\n");
  const lcs = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const out = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      out.push({ op: " ", text: a[i] });
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) out.push({ op: "-", text: a[i++] });
    else out.push({ op: "+", text: b[j++] });
  }
  while (i < a.length) out.push({ op: "-", text: a[i++] });
  while (j < b.length) out.push({ op: "+", text: b[j++] });
  return out;
}

// The changed lines with `context` unchanged lines around each run. Gaps between runs
// are marked by a null.
export function diffHunks(diff, context = 2) {
  const keep = diff.map(() => false);
  diff.forEach((d, i) => {
    if (d.op === " ") return;
    for (let k = Math.max(0, i - context); k <= Math.min(diff.length - 1, i + context); k++) keep[k] = true;
  });
  const out = [];
  diff.forEach((d, i) => {
    if (keep[i]) out.push(d);
    else if (out.length && out[out.length - 1] !== null) out.push(null);
  });
  if (out[out.length - 1] === null) out.pop();
  return out;
}

export function unifiedDiff(diff) {
  return diffHunks(diff)
    .map((d) => (d === null ? "@@" : `${d.op}${d.text}`))
    .join("\n");
}

// ─── New API Maps ───────────────────────────────────────────────────────────

export const API_MAP_TITLE_PLACEHOLDER = "API Map title";
export const API_MAP_ABSTRACT_PLACEHOLDER = "Summarize the physics and the results this article covers in one paragraph. Leave citations for the main text.";

// The skeleton of a new API-map.md, in the shape docs/API_MAP_GUIDE.md asks for.
export function newApiMapTemplate(title, abstract = "") {
  return [
    `# ${title.trim() || API_MAP_TITLE_PLACEHOLDER}`,
    "",
    "## Abstract (Alpha)",
    "",
    abstract.trim() || API_MAP_ABSTRACT_PLACEHOLDER,
    "",
    "## Content (Alpha)",
    "",
    "### First concept",
    "",
    "State each concept as you would explain it to a colleague, then cite the Lean declaration that",
    "formalizes it. [1] Something not yet in Lean is marked as such. [TODO] Literature is cited with",
    "curly brackets. {1}",
    "",
    "## Lean References",
    "",
    "1. Physlib/Path/To/File.lean — `declarationName`, `anotherDeclaration`",
    "",
    "## References",
    "",
    "1. Author, *Title of book or paper*, chapter or section.",
    "",
  ].join("\n");
}

// A numbered Markdown list, wrapped lines joined onto their entry.
function numberedEntries(text) {
  const entries = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(\d+)\.\s+(.*)$/);
    if (m) entries.push({ index: Number(m[1]), text: m[2] });
    else if (entries.length) entries[entries.length - 1].text += ` ${line}`;
  }
  return entries;
}

// Reads a whole API-map.md as the reader writes it in the create view, for the preview:
// the same shape as a map of APIMap.json, with declarations left unresolved (they are
// not in Physlib yet, or not at that path).
export function parseFullApiMap(text) {
  const lines = text.split("\n");
  const titleLine = lines.find((l) => /^# /.test(l));
  const at = (heading) => lines.findIndex((l) => l.trim() === `## ${heading}`);
  const leanAt = at("Lean References");
  const litAt = at("References");
  const bodyEnd = [leanAt, litAt].filter((i) => i >= 0).sort((a, b) => a - b)[0] ?? lines.length;
  const slice = (from) => {
    if (from < 0) return "";
    const next = lines.findIndex((l, i) => i > from && /^## /.test(l));
    return lines.slice(from + 1, next < 0 ? lines.length : next).join("\n");
  };
  const article = parseArticleSource(
    lines
      .slice(0, bodyEnd)
      .filter((l) => !/^# /.test(l))
      .join("\n"),
  );
  return {
    title: titleLine ? titleLine.slice(2).trim() : "",
    ...article,
    leanReferences: numberedEntries(slice(leanAt)).map(({ index, text: entry }) => {
      const dash = entry.indexOf("—");
      return {
        index,
        file: (dash >= 0 ? entry.slice(0, dash) : entry).trim(),
        exists: true,
        declarations: [...(dash >= 0 ? entry.slice(dash + 1) : "").matchAll(/`([^`]+)`/g)].map((m) => ({ text: m[1].trim() })),
      };
    }),
    references: numberedEntries(slice(litAt)).map(({ index, text: entry }) => ({ index, text: entry, apiMap: referencedApiMap(entry) })),
  };
}

// The libraries an API map can live in.
export const API_MAP_ROOTS = ["Physlib", "PhyslibAlpha", "QuantumInfo"];

// What is wrong with the folder chosen for a new API map, or null. `where` is
// "existing" (a folder of Physlib) or "new" (an area not in Physlib yet); `mapped` and
// `directories` are Sets of the folders that have a map and of all folders.
export function newApiMapPathProblem(path, where, mapped, directories) {
  if (!path) return where === "existing" ? "Choose a folder for the article." : "Give the folder for the new area.";
  if (!API_MAP_ROOTS.includes(path.split("/")[0])) return `The folder must be inside ${API_MAP_ROOTS.join(", ")}.`;
  if (!/^[\w./-]+$/u.test(path) || path.includes("//")) return "The folder path can only contain letters, digits, _, - and /.";
  if (mapped.has(path)) return "That folder already has an API Map. Open it to suggest an edit.";
  if (where === "new" && directories.has(path)) return "That folder already exists in Physlib - choose it under “In an existing part of Physlib”.";
  return null;
}

// What is still missing from a new API-map.md before it can be filed, or null.
export function newApiMapProblem(file) {
  const parsed = parseFullApiMap(file);
  if (!parsed.title || parsed.title === API_MAP_TITLE_PLACEHOLDER || parsed.title === "Title of the API") return "Give the article a title on its first line (# Title).";
  if (!parsed.abstract || parsed.abstract === API_MAP_ABSTRACT_PLACEHOLDER || /^One paragraph saying/.test(parsed.abstract)) return "Write the abstract.";
  return null;
}
