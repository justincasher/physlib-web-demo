import { useEffect, useId, useMemo, useRef, useState } from "react";
import { followTone } from "../lib/tone.js";
import { buildTree, address, findByAddress, contributorsOf } from "../lib/libraryTree.js";
import { segment, divide, nameArc, isLower } from "../lib/ring.js";
import { layout, contains, MAX_CELL } from "../lib/polarTreemap.js";
import { paintCells } from "../lib/cellCanvas.js";
import SiteHeader from "../components/SiteHeader.jsx";
import SiteFooter from "../components/SiteFooter.jsx";
import ButtonIcon from "../components/ButtonIcon.jsx";
import People from "../components/People.jsx";

const number = new Intl.NumberFormat("en");
const plural = (n) => `${number.format(n)} ${n === 1 ? "result" : "results"}`;
const fromHash = () => decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("/").filter(Boolean);

// The ring: the parts of the current folder, and around them the parts of each part.
// The names on the ring are set at this size, in the ring's own units, with this much
// clear space kept at each end of a name. Keep the size in step with .ring-name in the CSS.
const NAME_SIZE = 10.5, NAME_TRACKING = 0.01, NAME_MARGIN = 6;
// The real width of a name, measured in the page's own font.
let ruler;
function nameWidth(text) {
  ruler ??= document.createElement("canvas").getContext("2d");
  ruler.font = `500 ${NAME_SIZE}px Geist, system-ui, sans-serif`;
  return ruler.measureText(text).width + text.length * NAME_SIZE * NAME_TRACKING;
}

// Radii of the parts of the ring, in the 504-unit square it is drawn in.
const CENTRE = 92, NAMES = [98, 136], MAP = [144, 250];

// The ring. Around the centre, a plain band naming the parts of the current folder;
// outside it, a map of everything inside each part, down to one small cell per
// declaration. Only the cells are coloured by library.
function Ring({ current, hovered, onHover, onOpen }) {
  const inner = useMemo(() => {
    if (current.children.length) return divide(current.children, (c) => c.count);
    // A single file: show what kinds of declaration it holds.
    const kinds = {};
    for (const d of current.declarations || []) kinds[d.kind] = (kinds[d.kind] || 0) + 1;
    return divide(Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([kind, count]) => ({ label: kind, short: [], count, kind: true })), (k) => k.count);
  }, [current]);

  // The map: each part of the current folder gets the stretch of the outer band
  // beyond its name, and is laid out inside it.
  const map = useMemo(() => {
    const out = { regions: new Map(), files: [] };
    // Cells have a maximum size, so a folder with few declarations needs only a thin
    // band. Giving it the whole band would scatter its cells in small islands.
    const needed = Math.sqrt(MAP[0] ** 2 + (current.count * MAX_CELL ** 2 * 1.6) / Math.PI);
    const outer = Math.min(MAP[1], Math.max(MAP[0] + MAX_CELL * 1.3, needed));
    if (!current.children.length) return layout(current, { r0: MAP[0], r1: outer, a0: 0, a1: 1 }, out);
    for (const slice of inner) layout(slice.item, { r0: MAP[0], r1: outer, a0: slice.from, a1: slice.to }, out);
    return out;
  }, [current, inner]);
  // What the pointer can pick out on the map: the parts of each part.
  const targets = useMemo(() => current.children.flatMap((child) => (child.children.length ? child.children : [child])).filter((n) => map.regions.has(n)), [current, map]);

  // The cells are painted on a canvas, all in one go (see lib/cellCanvas.js).
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current;
    const style = getComputedStyle(el);
    const colours = { reviewed: style.getPropertyValue("--ring-reviewed"), alpha: style.getPropertyValue("--ring-alpha") };
    let painted = 0;
    const draw = () => {
      const size = el.getBoundingClientRect().width;
      // Skip the repeat call that arrives when nothing has changed size.
      if (!size || size === painted) return;
      painted = size;
      // Adding ?paint=plain to the address paints without WebGL, to check that way works.
      paintCells(el, map.files, colours, Math.round(size * Math.min(window.devicePixelRatio || 1, 2)), new URLSearchParams(location.search).get("paint") === "plain");
    };
    // Paints now, and again whenever the ring changes size.
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    return () => observer.disconnect();
  }, [map]);

  // Finds what is under the pointer on the map.
  const under = (event) => {
    const box = event.currentTarget.ownerSVGElement.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 504 - 252, y = ((event.clientY - box.top) / box.height) * 504 - 252;
    const r = Math.hypot(x, y), a = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
    return targets.find((n) => contains(map.regions.get(n), r, a)) || null;
  };

  // Names run along the curve of the ring. Each part gets the longest form of its name
  // that fits: in full, in full on two lines, or shortened. The list names the rest.
  const arcs = useId();
  const middle = (NAMES[0] + NAMES[1]) / 2;
  const named = inner.flatMap((slice, i) => {
    const label = slice.item.ring || slice.item.label, words = label.split(" ");
    // Baselines, from the outer line inwards. In the lower half the first line is the inner one.
    const lower = isLower(slice);
    const baselines = (count) => (count === 1 ? [lower ? middle + 3.8 : middle - 3.8] : lower ? [middle - 2.5, middle + 10] : [middle + 2.5, middle - 10]);
    // A line fits if its measured width, plus a margin at each end, is no longer than
    // the arc it is written along.
    const fits = (lines) => lines.every((line, k) => nameArc(baselines(lines.length)[k], slice).room >= nameWidth(line) + 2 * NAME_MARGIN);
    const half = Math.ceil(words.length / 2);
    const options = [[label]];
    if (words.length > 1) options.push([words.slice(0, half).join(" "), words.slice(half).join(" ")]);
    options.push(...slice.item.short.map((short) => [short]));
    const lines = options.find(fits);
    if (!lines) return [];
    return lines.map((line, k) => ({ id: `${arcs}-${i}-${k}`, line, d: nameArc(baselines(lines.length)[k], slice).d }));
  });
  const shown = hovered || current;
  const hoveredRegion = hovered && map.regions.get(hovered);

  return (
    <div className="ring">
      <canvas ref={canvas} aria-hidden="true" />
      <svg viewBox="-252 -252 504 504" role="img" aria-label={`Parts of ${current.label}`}>
        {inner.map((slice, i) => (
          <g
            key={slice.item.name || slice.item.label}
            className={`ring-slice${slice.item === hovered ? " is-hovered" : ""}${slice.item.kind ? " is-kind" : ""}`}
            onMouseEnter={() => !slice.item.kind && onHover(slice.item)}
            onMouseLeave={() => onHover(null)}
            onClick={() => !slice.item.kind && onOpen(slice.item)}
          >
            <path d={segment(NAMES[0], NAMES[1], slice.from, slice.to)} />
          </g>
        ))}
        {named.map(({ id, line, d }) => (
          <g key={id}>
            <path id={id} d={d} fill="none" />
            <text className="ring-name">
              <textPath href={`#${id}`} startOffset="50%">{line}</textPath>
            </text>
          </g>
        ))}
        {/* An invisible band over the map, to follow the pointer across it. */}
        <path
          className={`ring-map${targets.length ? " is-live" : ""}`}
          d={segment(MAP[0], MAP[1], 0, 1)}
          onMouseMove={(event) => onHover(under(event))}
          onMouseLeave={() => onHover(null)}
          onClick={(event) => {
            const target = under(event);
            if (target) onOpen(target);
          }}
        />
        {hoveredRegion && <path className="ring-hover" d={segment(hoveredRegion.r0, hoveredRegion.r1, hoveredRegion.a0, hoveredRegion.a1)} />}
        <g className={`ring-centre${current.parent ? " can-go-back" : ""}`} onClick={() => current.parent && onOpen(current.parent)}>
          <circle r={CENTRE} />
          <text className="ring-centre-count" y="-8">{number.format(shown.count)}</text>
          <text className="ring-centre-name" y="18">{shown.label.length > 24 ? `${shown.label.slice(0, 23)}…` : shown.label}</text>
          {current.parent && !hovered && <text className="ring-centre-back" y="50">← Back</text>}
        </g>
      </svg>
    </div>
  );
}

export default function GlobePage() {
  const nav = useRef(null);
  useEffect(() => followTone(nav.current), []);

  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [path, setPath] = useState(fromHash);
  const [hovered, setHovered] = useState(null);
  const [people, setPeople] = useState(null);
  // Names on the ring are measured in the page font, so lay them out again once it has loaded.
  const [, setFontsLoaded] = useState(false);
  useEffect(() => {
    document.fonts.ready.then(() => setFontsLoaded(true));
  }, []);

  useEffect(() => {
    fetch("/data/declarations.json")
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then(setData, () => setFailed(true));
    // Contributors are an extra: the map works without them.
    fetch("/data/contributors.json").then((response) => response.json()).then(setPeople, () => {});
    const onHash = () => setPath(fromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const root = useMemo(() => data && buildTree(data.files), [data]);
  const current = root && findByAddress(root, path);

  const open = (n) => {
    setHovered(null);
    history.pushState(null, "", `#/${address(n).map(encodeURIComponent).join("/")}`);
    setPath(address(n));
  };
  const trail = [];
  for (let at = current; at; at = at.parent) trail.unshift(at);
  // The facts under the ring describe whatever the pointer is on, or else where you are.
  const shown = hovered || current;
  const contributors = useMemo(() => (shown && people ? contributorsOf(shown, people) : []), [shown, people]);
  const documents = current?.declarations ? [...new Set(current.declarations.map((d) => d.path))] : [];
  const source = (d) => `https://github.com/${data.repository}/blob/${data.revision}/${d.path}#L${d.line}`;

  return (
    <div className="bb globe-page">
      <div className="bb-nav" ref={nav}><SiteHeader /></div>
      <main className="theme-light" data-tone="light">
        <div className="wrap">
          {!root && <h1>The Physlib Globe</h1>}
          {failed && <p className="globe-intro">The map could not be loaded. Reload the page to try again.</p>}
          {!root && !failed && <p className="globe-intro">Loading the library…</p>}
          {root && (
            <>
              <div className="globe-layout">
                <div className="globe-figure">
                  <h1>The Physlib Globe</h1>
                  {/* Where you are, and the way back: each step from the whole library down to here. */}
                  <nav className="globe-trail" aria-label="You are here">
                    {trail.map((n, i) => (
                      <span key={address(n).join("/")}>
                        {i > 0 && <span className="globe-trail-slash" aria-hidden="true">/</span>}
                        {n === current ? <span aria-current="page">{n.label}</span> : <button type="button" onClick={() => open(n)}>{n.label}</button>}
                      </span>
                    ))}
                  </nav>
                  <Ring key={address(current).join("/")} current={current} hovered={hovered} onHover={setHovered} onOpen={open} />

                  <dl className="globe-facts">
                    <div>
                      <dt><span className="globe-dot globe-dot-reviewed" />Physlib</dt>
                      <dd>{number.format(shown.reviewed)}</dd>
                    </div>
                    <div>
                      <dt><span className="globe-dot globe-dot-alpha" />PhyslibAlpha</dt>
                      <dd>{number.format(shown.count - shown.reviewed)}</dd>
                    </div>
                    {contributors.length > 0 && (
                      <div>
                        <dt>Contributors</dt>
                        <dd>{number.format(contributors.length)}</dd>
                      </div>
                    )}
                  </dl>
                  <People people={contributors} />
                  <p className="globe-docs">
                  {documents.map((path) => (
                    <a key={path} className="globe-doc" href={`https://physlib.io/docs/${path.replace(/\.lean$/, ".html")}`} target="_blank" rel="noopener noreferrer">
                      Open in documentation{documents.length > 1 ? ` (${path.split("/")[0]})` : ""}
                      <ButtonIcon name="external" />
                    </a>
                  ))}
                  </p>
                </div>

                <div className="globe-list">
                  {current.children.length ? (
                    <>
                      <h2>Inside {current.parent ? current.label : "Physlib"}</h2>
                      <ul>
                        {current.children.map((child) => (
                          <li key={child.name} className={child === hovered ? "is-hovered" : undefined}>
                            <button type="button" onClick={() => open(child)} onMouseEnter={() => setHovered(child)} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered(child)} onBlur={() => setHovered(null)}>
                              <span>{child.label}</span>
                              <span className="globe-count">{number.format(child.count)}</span>
                              <span className="globe-share" style={{ "--share": child.count / current.children[0].count, "--reviewed": child.reviewed / child.count }} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <>
                      <h2>{plural(current.count)} in this file</h2>
                      <ul className="globe-declarations">
                        {current.declarations.map((d) => (
                          <li key={`${d.path}:${d.line}`}>
                            <a href={source(d)} target="_blank" rel="noopener noreferrer">
                              <span className="globe-code">{d.name}</span>
                              <span className="globe-where">{d.kind}{d.reviewed ? "" : " · PhyslibAlpha"}</span>
                              <ButtonIcon name="external" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </main>
      <div className="theme-dark bb-foot" data-tone="dark"><SiteFooter /></div>
    </div>
  );
}
