// The rules of the TODO list (/todo): how its entries are read, grouped by subfield,
// searched and labelled. Find a Task (/tasks) shows the same entries.
//
// An entry is an item of src/data/TODO.json's TODOItem:
//   { file, githubLink, line, endLine?, isInformalDef, isInformalLemma, isSemiFormalResult,
//     isSorryfulResult?, isGitHubIssue?, category, name, tag, content }
import { getItemType, itemTypes } from "./task-search.js";

// The TODO data with every tag as exact text.
//
// Lean writes most tags as unquoted 64-bit numbers, which JSON can only hold rounded.
// `exactTags` (src/data/TODOTags.json) lists the tag of every entry as text, in the same
// order. When the two files belong together each entry gets its exact tag, and the
// rounded one becomes `legacyTag` when it identifies a single entry, so old links to it
// still arrive. When they do not (TODO.json was refreshed and the tags were not), the
// tags of TODO.json are used as they are.
export function readTodo(data, exactTags) {
  const items = data.TODOItem ?? [];
  const aligned = Array.isArray(exactTags) && exactTags.length === items.length &&
    items.every((item, index) => String(item.tag) === exactTags[index] || Number(exactTags[index]) === item.tag);
  if (!aligned) {
    return { ...data, TODOItem: items.map((item) => ({ ...item, tag: String(item.tag) })) };
  }

  const exact = new Set(exactTags);
  const TODOItem = items.map((item, index) => ({ ...item, tag: exactTags[index] }));
  const aliases = new Map();
  items.forEach((item, index) => {
    const oldTag = String(item.tag);
    // Old links can resolve only when the rounded tag identified a single entry.
    if (!exact.has(oldTag)) aliases.set(oldTag, aliases.has(oldTag) ? null : TODOItem[index]);
  });
  for (const [alias, item] of aliases) {
    if (item) item.legacyTag = alias;
  }
  return { ...data, TODOItem };
}

const subjectsByNamespace = {
  ClassicalFieldTheory: "Classical Field Theory",
  ClassicalMechanics: "Classical Mechanics",
  Particles: "Particles",
  QuantumMechanics: "Quantum Mechanics",
  SpaceAndTime: "Space and Time",
  StringTheory: "String Theory",
  Units: "Units",
};

// Use the Lean module's subject when the generated list supplies only a catch-all.
export function todoSubfield(item) {
  if (item.category !== "Other" && item.category !== "Physlib Alpha") return item.category;
  const [library, subject] = item.file.split(".");
  if (library === "QuantumInfo") return "Quantum Information";
  if (library === "Physlib" || library === "PhyslibAlpha") {
    return subjectsByNamespace[subject] ?? item.category;
  }
  return item.category;
}

// The entries under their subfields, in alphabetical order: [{ name, items }].
export function groupBySubfield(items) {
  const byName = new Map();
  for (const item of items) {
    const name = todoSubfield(item);
    const group = byName.get(name);
    if (group) group.push(item);
    else byName.set(name, [item]);
  }
  return Array.from(byName, ([name, groupItems]) => ({ name, items: groupItems }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}

// The words of a search, in lower case.
export const searchWords = (query) => query.toLowerCase().match(/\S+/g) ?? [];

// The groups left after choosing a subfield ("" for all), a kind of entry ("all" or a
// key of itemTypes) and a search. Groups with nothing left are dropped.
export function filterGroups(groups, { subfield = "", type = "all", query = "" } = {}) {
  const words = searchWords(query);
  return groups
    .filter(({ name }) => !subfield || name === subfield)
    .map(({ name, items }) => ({
      name,
      items: items.filter((item) => {
        if (type !== "all" && getItemType(item) !== type) return false;
        if (!words.length) return true;
        const text = [item.name, item.file, item.content, item.tag, item.category, name]
          .join(" ").toLowerCase();
        return words.every((word) => text.includes(word));
      }),
    }))
    .filter(({ items }) => items.length > 0);
}

// The text of the link to an entry's place on GitHub.
export function githubLabel(item) {
  const { line, endLine } = item;
  if (!item.isGitHubIssue && Number.isSafeInteger(line) && line > 0) {
    return endLine !== undefined && Number.isSafeInteger(endLine) && endLine > line
      ? `Lines ${line}–${endLine} on GitHub`
      : `Line ${line} on GitHub`;
  }
  return "See on GitHub";
}

// What "Copy Tag" copies: a Markdown link to the entry. `tagHref` is the entry's address
// on the site ("#<tag>" on the TODO list), and `page` the full address it is relative to.
export function copyTagText(item, tagHref, page) {
  const type = getItemType(item);
  if (type === "githubIssue") return `[GitHub Issue: ${item.name}](${item.githubLink})`;
  const name = type === "todo" ? `file ${item.name}` : item.name;
  return `[${itemTypes[type].tagPrefix} (${item.tag}): ${name}](${new URL(tagHref, page)})`;
}

// "Last updated" for the list, in UTC, or null when the data does not say.
export function lastUpdated(generatedAt) {
  if (!generatedAt) return null;
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(generatedAt));
}
