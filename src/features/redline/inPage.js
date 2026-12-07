// Redline mode: marks on the page itself how its wording differs from the same page of
// physlib.io. Added text is underlined in green, a reworded sentence shows the old words
// struck through beside the new, and text that is gone is shown struck through where it
// was. A bar at the foot of the window counts the changes and leaves the mode.
//
// A page is in the mode when its address is under /redline (see build/pages.js), and
// its links to other pages are pointed there too, so that the mode is kept from page to
// page.
//
// The page is React's, and this writes into it from outside. That is safe for the text
// of a page, which React does not draw again once it is shown.
import redline from "../../data/redline.json";
import { cleanLine } from "./diff.js";
import "./inPage.css";

const outside = ".bb-nav, .site-header, nav, footer, .bb-foot, .redline-bar, .redline-note, [aria-hidden='true']";

function element(tag, className, text) {
  const made = document.createElement(tag);
  if (className) made.className = className;
  if (text) made.textContent = text;
  return made;
}

const prefix = "/redline";
// The address of a page in the mode, from its ordinary address.
const inMode = (path) => path === "/" ? prefix : prefix + path;

// The page of the comparison that this address is, if it is one.
function thisPage() {
  const path = location.pathname.slice(prefix.length).replace(/\.html$/, "").replace(/\/$/, "") || "/";
  return { path, page: redline.pages.find((page) => page.path === path), skipped: redline.notCompared.find((page) => page.path === path) };
}

// Points the page's links to other pages into the mode, now and as more are drawn (the
// menus are drawn when they open). The API documentation and files are left alone.
function keepLinks() {
  const fix = (link) => {
    const href = link.getAttribute("href");
    if (link.closest(".redline-bar")) return;
    if (!href?.startsWith("/") || href.startsWith("//") || href.startsWith(prefix) || /^\/(docs|data|images|fonts|_assets)\b/.test(href) || /\.\w+($|[?#])/.test(href)) return;
    link.setAttribute("href", inMode(href));
  };
  const all = (root) => root.querySelectorAll?.("a[href]").forEach(fix);
  all(document);
  new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === "attributes") fix(change.target);
      else for (const node of change.addedNodes) { if (node.matches?.("a[href]")) fix(node); all(node); }
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["href"] });
}

// The elements that show exactly one line of text, by that line (in small letters,
// because capitals may be only styling). Of an element and the wrappers around it, the
// outermost is kept.
function lineElements(root) {
  const found = new Map();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.closest(outside) || !node.getClientRects().length) continue;
    const text = node.innerText?.trim();
    if (!text || text.includes("\n")) continue;
    const line = cleanLine(text).toLowerCase();
    if (!line) continue;
    const list = found.get(line) ?? [];
    if (list.length && list[list.length - 1].contains(node)) continue;
    list.push(node);
    found.set(line, list);
  }
  return found;
}

// Text that is gone, struck through, put beside `anchor`: before it, or after it at the end
// of a page. It goes where blocks follow one another down the page, never into a row or
// a grid, which it would push out of shape.
function addNote(lines, anchor, after) {
  const stacked = (parent) => ["block", "flow-root", "list-item"].includes(getComputedStyle(parent).display) && !/^(UL|OL|DL|P|A|BUTTON|H[1-6]|TABLE|TBODY|TR)$/.test(parent.tagName);
  let place = anchor;
  while (place.parentElement && place.parentElement.id !== "root" && (!stacked(place.parentElement) || getComputedStyle(place).display.startsWith("inline"))) place = place.parentElement;

  const note = element("div", "redline-note");
  for (const line of lines) {
    const row = element("p", line.moved ? "redline-note-moved" : "");
    row.append(element("del", "", line.text));
    if (line.moved) {
      const link = element("a", "", `moved to ${line.other}`);
      link.href = inMode(line.other);
      row.append(" ", link);
    }
    note.append(row);
  }
  // Between two bands the note is a band of its own, as wide as the text.
  if (place.parentElement?.tagName === "MAIN") note.classList.add("redline-note-band");
  if (after) place.after(note); else place.before(note);
}

// Marks a reworded sentence in place: the new words underlined, the old ones struck
// through where they were. Returns false, changing nothing, if the words cannot be
// found one after another in the element's text.
function reword(target, parts, mark = "redline-ins") {
  const nodes = [];
  const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
  // Text inside a drawing is not text a reader sees.
  for (let node = walker.nextNode(); node; node = walker.nextNode()) if (!node.parentElement.closest("svg, [aria-hidden='true']")) nodes.push(node);
  if (!nodes.length) return false;

  let n = 0, at = 0;
  const word = (text) => {
    for (; n < nodes.length; n++, at = 0) {
      const data = nodes[n].data;
      while (at < data.length && /\s/.test(data[at])) at++;
      if (at >= data.length) continue;
      if (!data.toLowerCase().startsWith(text.toLowerCase(), at)) return null;
      at += text.length;
      return { node: nodes[n], start: at - text.length, end: at };
    }
    return null;
  };

  const edits = [];
  for (const part of parts) {
    if (part.kind === "removed") { edits.push({ gone: part.text, node: nodes[Math.min(n, nodes.length - 1)], at: n < nodes.length ? at : nodes[nodes.length - 1].data.length }); continue; }
    let run = null;
    for (const text of part.text.split(" ")) {
      const place = word(text);
      if (!place) return false;
      if (part.kind !== "added") continue;
      // Words in one piece of text are underlined together.
      if (run && run.node === place.node) run.end = place.end;
      else edits.push(run = { ...place });
    }
  }
  // Last first, so that the places counted above still hold for the edits before.
  for (const edit of edits.reverse()) {
    const range = document.createRange();
    if (edit.gone) {
      range.setStart(edit.node, edit.at);
      range.collapse(true);
      const gone = element("del", "redline-del", edit.gone);
      range.insertNode(gone);
      gone.before(" ");
    } else {
      range.setStart(edit.node, edit.start);
      range.setEnd(edit.node, edit.end);
      range.surroundContents(element("ins", mark));
    }
  }
  return true;
}

// Marks the page, and returns how many lines of each kind it has.
function mark(page) {
  const count = { removed: 0, added: 0, changed: 0, moved: 0 };
  const found = lineElements(document.getElementById("root"));
  let waiting = [], last = null;
  for (const line of page.lines) {
    if (line.moved) { if (line.other || line.kind === "added") count.moved++; }
    else if (line.kind !== "same") count[line.kind]++;

    if (line.kind === "removed") {
      // A line that only moved within the page is marked where it is now.
      if (!line.moved || line.other) waiting.push(line);
      continue;
    }
    const target = found.get(line.text.toLowerCase())?.shift();
    if (!target) continue;
    if (waiting.length) { addNote(waiting, target, false); waiting = []; }
    last = target;
    if (line.kind === "added") {
      // The words are marked, and not the block they are in, which may be far wider.
      const kind = line.moved ? "redline-moved" : "redline-added";
      if (!reword(target, [{ kind: "added", text: line.text }], `redline-ins ${kind}`)) target.classList.add(kind);
      if (line.moved) target.title = `Moved from ${line.other ?? "elsewhere on this page"}`;
    } else if (line.kind === "changed" && !reword(target, line.parts)) {
      target.classList.add("redline-added");
      addNote([{ text: line.parts.filter((part) => part.kind !== "added").map((part) => part.text).join(" ") }], target, false);
    }
  }
  if (waiting.length && last) addNote(waiting, last, true);
  return count;
}

// The bar at the foot of the window.
function addBar(message, count) {
  const bar = element("div", "redline-bar");
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "Redline");
  bar.append(element("strong", "", "Redline"));
  if (message) bar.append(element("span", "redline-bar-note", message));
  if (count) {
    const kinds = [["removed", "removed"], ["added", "added"], ["changed", "reworded"], ["moved", "moved"]];
    for (const [kind, label] of kinds) if (count[kind]) bar.append(element("span", `redline-bar-count redline-bar-${kind}`, `${count[kind]} ${label}`));
  }
  const index = element("a", "", "All changes");
  index.href = `${prefix}/changes`;
  const off = element("a", "redline-bar-off", "Leave redline");
  off.href = thisPage().path + location.search + location.hash;
  bar.append(index, off);
  document.body.append(bar);
}

export function start() {
  const { path, page, skipped } = thisPage();
  // At once, so that a link clicked before the marks are drawn stays in the mode too.
  keepLinks();
  const run = () => {
    if (path === "/changes") return;
    if (skipped) return addBar(`This page is not compared. ${skipped.why}`);
    if (!page) return addBar("This page is not part of the comparison.");
    const count = mark(page);
    const any = Object.values(count).some(Boolean);
    addBar(any ? "compared with physlib.io" : "No wording changes on this page.", any ? count : null);
  };
  // After the page has drawn itself and its fonts have settled.
  const later = () => setTimeout(run, 400);
  if (document.readyState === "complete") later(); else addEventListener("load", later, { once: true });
}
