// Compares the text of each page here with the same page of physlib.io, and writes the
// result to src/data/redline.json for the Redline page to show.
//
//   pnpm dev                      (in another terminal)
//   pnpm redline [http://localhost:5173]
//
// Both sites are opened in a browser and the text a reader sees is taken from each, in
// reading order, without the navigation bar and the footer.
import { writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import pages from "../src/site/pages.js";
import { cleanLine, diffLines } from "../src/features/redline/diff.js";

const here = (process.argv[2] ?? "http://localhost:5173").replace(/\/$/, "");
const there = "https://physlib.io";

// Pages that are not compared, and why. The Redline page lists them.
const listing = "A live listing drawn from GitHub or the library, not written copy.";
const notCompared = {
  "api-maps": listing, "api-tracker": listing, "documentation-tracker": listing, "pr-tracker": listing,
  tasks: listing, todo: listing, references: listing, search: listing,
  dependencies: "A graph, with no running text.",
  globe: "A visualization, with no running text.",
  "monthly-updates": "Reports generated each month from the repository's history.",
  news: "Now forwards to Monthly Updates, where the 2025 news feed is kept as project notes.",
};
// Pages with nothing of their own to read.
const skipped = new Set(["404", "docs-header", "redline-changes", ...Object.keys(notCompared)]);
// Pages here that share one page of physlib.io between them: any line may have moved
// from one to another.
const splits = [["getting-started", "writing-results", "useful-resources"]];
// Where physlib.io has a page's text, when that is not the same address: another
// address, several pages that are one page here, or none ([]: the page is new here, or
// its text came from another page and is marked as moved).
const original = {
  index: ["/"],
  about: ["/about", "/about/mission", "/about/values", "/about/beneficiaries", "/about/impact"],
  priorities: ["/sponsor"],
  "writing-results": [], "useful-resources": [], lab: [], "arena-about": [], "arena-goals": [],
};
const address = { index: "/", "arena-about": "/arena/about", "arena-goals": "/arena/goals" };

// The lines of text on a page, top to bottom.
async function linesOf(page, url) {
  const response = await page.goto(url, { waitUntil: "load" });
  if (!response || response.status() >= 400) return null;
  return (await rawLinesOf(page)).map(cleanLine).filter(Boolean);
}
async function rawLinesOf(page) {
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  return page.evaluate(() => {
    // Capitals that are only styling would read as changed text.
    const style = document.createElement("style");
    style.textContent = "* { text-transform: none !important; } nav, footer, body > header, .bb-nav, .site-header, .bb-foot, [aria-hidden='true'] { display: none !important; }";
    document.head.append(style);
    return document.body.innerText.split("\n");
  });
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const result = [];
for (const { address: name, title } of pages) {
  if (skipped.has(name)) continue;
  const path = address[name] ?? `/${name}`;
  const from = original[name] ?? [`/${name}`];
  const after = await linesOf(page, here + path);
  if (!after) { console.warn(`could not read ${here + path}`); continue; }
  const before = [];
  for (const source of from) {
    const lines = await linesOf(page, there + source);
    if (!lines) console.warn(`could not read ${there + source}`);
    // A line the pages of a set repeat (their shared heading) is taken once.
    else before.push(...lines.filter((line) => !before.includes(line)));
  }
  result.push({ name, path, title: name === "index" ? "Home" : title.replace(/ · Physlib$/, ""), from, lines: diffLines(before, after) });
}
await browser.close();

// Text that left one page and arrived on another has moved, not been cut and written.
// Short lines (a label, a button) are too common to match across pages.
// Short lines (a label, a button) are too common to match across pages, except between
// the pages of a split.
const long = (line) => line.text.split(" ").length >= 6;
const where = (entries, kind, any) => {
  const found = new Map();
  for (const entry of entries) for (const line of entry.lines) if (line.kind === kind && (any || long(line)) && !found.has(line.text)) found.set(line.text, entry.path);
  return found;
};
function markMoves(entries, any = false) {
  const removedOn = where(entries, "removed", any), addedOn = where(entries, "added", any);
  for (const entry of entries) {
    for (const line of entry.lines) {
      if (line.moved || !(any || long(line))) continue;
      const other = line.kind === "removed" ? addedOn.get(line.text) : line.kind === "added" ? removedOn.get(line.text) : null;
      if (other && other !== entry.path) { line.moved = true; line.other = other; }
    }
  }
}
for (const names of splits) markMoves(result.filter((entry) => names.includes(entry.name)), true);
markMoves(result);
for (const entry of result) {
  const count = (kind) => entry.lines.filter((line) => line.kind === kind && !line.moved).length;
  console.log(`${entry.path.padEnd(24)} -${count("removed")} +${count("added")} ~${count("changed")} lines`);
}

const taken = new Date().toISOString().slice(0, 10);
await writeFile(new URL("../src/data/redline.json", import.meta.url), JSON.stringify({
  taken,
  original: there,
  pages: result,
  notCompared: pages.filter((entry) => notCompared[entry.address]).map((entry) => ({ path: `/${entry.address}`, title: entry.title.replace(/ · Physlib$/, ""), why: notCompared[entry.address] })),
}, null, 1) + "\n");
