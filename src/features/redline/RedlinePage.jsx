import { useState } from "react";
import PageShell from "../../site/PageShell.jsx";
import { Section } from "../../ui/prose.jsx";
import { newTab } from "../../site/site.js";
import redline from "../../data/redline.json";
import "./redline.css";

// The Redline's index: which pages differ in wording from the same page of physlib.io,
// and by how much. Each link opens the page in redline mode, at /redline/<its address>,
// with its changes marked on the page itself (see inPage.js). This page is
// /redline/changes. The
// comparison is made by scripts/redline.mjs (`pnpm redline`) and kept in
// src/data/redline.json.

const id = (page) => `page-${page.name}`;
// A page's address in redline mode.
const marked = (path) => `/redline${path === "/" ? "" : path}`;
const changed = (line) => line.kind !== "same";

// How many lines of each kind a page has. A line moved within the page is marked twice,
// where it left and where it arrived, and is counted once.
function tally(lines) {
  const count = { removed: 0, added: 0, changed: 0, moved: 0 };
  for (const line of lines) {
    if (!line.moved) { if (changed(line)) count[line.kind]++; }
    else if (line.other || line.kind === "added") count.moved++;
  }
  return count;
}

// Where a moved line went to or came from.
function Moved({ line }) {
  const place = line.other ? <a href={`#page-${line.other.replace(/^\//, "").replace("/", "-") || "index"}`}>{line.other}</a> : "elsewhere on this page";
  return <span className="redline-tag">{line.kind === "removed" ? "moved to " : "moved from "}{place}</span>;
}

function Line({ line }) {
  if (line.kind === "changed") {
    return (
      <p className="redline-line">
        {line.parts.map((part, i) => {
          const text = `${part.text} `;
          return part.kind === "removed" ? <del key={i}>{text}</del> : part.kind === "added" ? <ins key={i}>{text}</ins> : text;
        })}
      </p>
    );
  }
  if (line.kind === "same") return <p className="redline-line redline-same">{line.text}</p>;
  const Mark = line.kind === "removed" ? "del" : "ins";
  return (
    <p className={`redline-line${line.moved ? " redline-moved" : ""}`}>
      <Mark>{line.text}</Mark>
      {line.moved && <Moved line={line} />}
    </p>
  );
}

// A page's lines. A long run of unchanged text is folded away, with a count in its
// place and a line kept on either side of it, unless `all` asks for everything.
function Lines({ lines, all }) {
  const out = [];
  const show = (from, to) => { for (let k = from; k < to; k++) out.push(<Line key={k} line={lines[k]} />); };
  for (let i = 0; i < lines.length; i++) {
    if (changed(lines[i])) { show(i, i + 1); continue; }
    let end = i;
    while (end < lines.length && !changed(lines[end])) end++;
    // Nothing is kept beside the top or the bottom of the page.
    const head = i === 0 ? 0 : 1, tail = end === lines.length ? 0 : 1;
    const folded = end - i - head - tail;
    if (all || folded < 3) show(i, end);
    else {
      show(i, i + head);
      out.push(<p key={`fold-${i}`} className="redline-fold">{folded} unchanged lines</p>);
      show(end - tail, end);
    }
    i = end - 1;
  }
  return <div className="redline-lines">{out}</div>;
}

function Summary({ pages }) {
  return (
    <table className="redline-summary">
      <thead>
        <tr><th scope="col">Page</th><th scope="col">Removed</th><th scope="col">Added</th><th scope="col">Reworded</th><th scope="col">Moved</th></tr>
      </thead>
      <tbody>
        {pages.map((page) => {
          const count = tally(page.lines);
          return (
            <tr key={page.name}>
              <th scope="row"><a href={marked(page.path)}>{page.title}</a> <span>{page.path}</span></th>
              {["removed", "added", "changed", "moved"].map((kind) => <td key={kind} className={count[kind] ? `redline-n-${kind}` : "redline-n-none"}>{count[kind] || "–"}</td>)}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

// What a page is compared with, in words.
function Source({ page }) {
  const here = <a href={marked(page.path)}>{page.path}</a>;
  if (!page.from.length) {
    const moved = page.lines.some((line) => line.moved && line.other);
    return <p className="page-section-intro">{here} is a new address. {moved ? "Text marked as moved came from another page; the rest is new." : "physlib.io has no page to compare it with, so all of its text is new."}</p>;
  }
  return (
    <p className="page-section-intro">
      {here} compared with{" "}
      {page.from.map((path, i) => <span key={path}>{i > 0 && ", "}<a href={redline.original + path} {...newTab}>physlib.io{path === "/" ? "" : path}</a></span>)}.
    </p>
  );
}

export default function RedlinePage() {
  const [all, setAll] = useState(false);
  const pages = redline.pages.filter((page) => page.lines.some(changed));
  const same = redline.pages.filter((page) => !page.lines.some(changed));

  return (
    <PageShell
      title="Redline"
      intro={<>How the wording of this demo differs from <a href={redline.original} {...newTab}>physlib.io</a>, as both stood on {redline.taken}. Every page of the site is also under <a href="/redline">/redline</a>, with its changes marked on the page itself, and the links there keep you in it as you move around. These are the pages that differ.</>}
    >
      <Section id="pages" title="Pages that changed" intro="Lines of text removed, added, reworded and moved on each page. Only wording is compared: layout, colours and images are not.">
        <Summary pages={pages} />
        {same.length > 0 && <p className="page-section-intro">No difference in wording: {same.map((page, i) => <span key={page.name}>{i > 0 && ", "}<a href={marked(page.path)}>{page.title}</a></span>)}.</p>}
      </Section>

      <Section id="key" title="How to read it">
        <div className="redline-lines redline-key">
          <p className="redline-line"><del>Text on physlib.io that is not in the demo.</del></p>
          <p className="redline-line"><ins>Text in the demo that is not on physlib.io.</ins></p>
          <p className="redline-line">A sentence that was <del>altered</del> <ins>reworded</ins> shows both.</p>
          <p className="redline-line redline-moved"><ins>Text that is the same but sits somewhere else.</ins><span className="redline-tag">moved from /page</span></p>
        </div>
        <p className="page-section-intro">The text is read from each page as a browser shows it, top to bottom, without the navigation bar and the footer. Step numbers, arrows and other marks that are not wording are left out.</p>
      </Section>

      <Section id="text" title="The changes as text" intro="The same comparison, written out page by page.">
        <label className="redline-toggle">
          <input type="checkbox" checked={all} onChange={(event) => setAll(event.target.checked)} /> Show unchanged text as well
        </label>
        {pages.map((page) => (
          <details key={page.name} className="redline-page" id={id(page)}>
            <summary>{page.title} <span>{page.path}</span></summary>
            <Source page={page} />
            <Lines lines={page.lines} all={all} />
          </details>
        ))}
      </Section>

      <Section id="not-compared" title="Not compared" intro="These pages are left out, because their text is data and changes by the day.">
        <ul className="redline-skipped">
          {redline.notCompared.map((page) => <li key={page.path}><a href={page.path}>{page.title}</a> <span>{page.why}</span></li>)}
        </ul>
      </Section>
    </PageShell>
  );
}
