// Writes src/data/TODOTags.json: the tag of every entry of TODO.yml, as text, in order.
//   node scripts/import-todo-tags.mjs <folder laid out like pipeline/>
// Lean writes each tag as an unquoted 64-bit number, which JSON (and so src/data/TODO.json)
// can only hold rounded. Links and GitHub issues refer to the exact tag, so the exact
// tags are kept here beside TODO.json; src/features/tasks/todo.js puts the two together.
// `pnpm import-data` runs this for you.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import yaml from "js-yaml";

const from = process.argv[2];
if (!from) {
  console.error("Usage: node scripts/import-todo-tags.mjs <folder laid out like pipeline/>");
  process.exit(1);
}
// The failsafe schema reads every value as text, so no digit of a tag is lost.
const text = yaml.load(readFileSync(resolve(from, "data", "TODO.yml"), "utf8"), { schema: yaml.FAILSAFE_SCHEMA });
const tags = text.TODOItem.map((item) => item.tag);
writeFileSync(resolve(import.meta.dirname, "..", "src", "data", "TODOTags.json"), `${JSON.stringify(tags)}\n`);
console.log(`Wrote ${tags.length} tags to src/data/TODOTags.json`);
