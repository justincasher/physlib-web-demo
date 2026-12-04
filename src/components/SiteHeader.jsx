import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Wordmark from "./Wordmark.jsx";
import ButtonIcon from "./ButtonIcon.jsx";
import { navSections, site } from "../lib/site.js";

// The navigation bar: the name, one menu per section of the site, and GitHub.
//
// The menus share a single panel that hangs under the bar, the way Apple's and Hermes's
// do: opening a menu grows the panel to the height of that section's links, and moving
// to another label swaps the links inside the panel it has already opened. The page
// behind it dims. As on Apple's site, the links always start at the bar's left edge, in
// line with the name, whichever label opened the panel. On a narrow screen the same panel becomes a sheet of every section.
// A section written in groups shows each group as its own column, under its own heading;
// a section without groups has no heading, since its label is already in the bar.
//
// A pointer opens a menu by resting on a label, and clicking the label goes to the first
// page of that section. Where there is no pointer to rest (a touch screen), a tap opens
// the menu instead; with the keyboard, reaching a label opens it and Enter goes to the
// first page. Escape, a click outside, or leaving the bar closes it.

const ROWS = 6; // Links per column in a section without groups; more run into a second one.

const hovers = () => typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches;
// A section's links in groups: its own groups, or one group named for the section.
const groupsOf = (section) => section.groups || [{ label: section.label, items: section.items }];
const external = (item) => (item.external ? { target: "_blank", rel: "noopener noreferrer" } : {});

export default function SiteHeader() {
  // The label of the open menu, or null. `shown` keeps the last section in the panel
  // while it closes, so the links do not vanish before the panel has finished shrinking.
  const [open, setOpen] = useState(null);
  const [shown, setShown] = useState(navSections[0].label);
  const [sheet, setSheet] = useState(false);
  // In the phone sheet, the section whose pages are shown; none while the sections are listed.
  const [sheetSection, setSheetSection] = useState(null);
  const [height, setHeight] = useState(0);
  const header = useRef(null);
  const content = useRef(null);
  const labels = useRef(new Map());
  const timer = useRef(0);
  const openedAt = useRef(0);

  const later = (fn, ms) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(fn, ms);
  };
  const show = (label) => {
    clearTimeout(timer.current);
    if (label !== open) openedAt.current = Date.now();
    setSheet(false);
    setOpen(label);
    setShown(label);
  };
  // A pointer that rests on a label opens its menu just before it clicks, so a click
  // that soon after the menu opened keeps it open rather than closing it again.
  const toggle = (label) => (open === label && Date.now() - openedAt.current > 600 ? close() : show(label));
  const close = () => {
    clearTimeout(timer.current);
    setOpen(null);
    setSheet(false);
  };
  const leave = () => hovers() && open && later(() => setOpen(null), 180);
  useEffect(() => () => clearTimeout(timer.current), []);

  // The panel takes the height of whatever it holds.
  useLayoutEffect(() => {
    if (!open && !sheet) return;
    const measure = () => setHeight(content.current?.offsetHeight || 0);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open, sheet, shown, sheetSection]);

  // While the phone sheet is open the page behind it does not scroll.
  useEffect(() => {
    if (!sheet) return undefined;
    const root = document.documentElement, before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => { root.style.overflow = before; };
  }, [sheet]);

  // Escape closes the panel and gives the label its focus back.
  useEffect(() => {
    if (!open && !sheet) return;
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      labels.current.get(open)?.focus();
      close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, sheet]);

  const section = navSections.find((item) => item.label === shown) || navSections[0];
  const busy = Boolean(open) || sheet;
  const inSheet = navSections.find((item) => item.label === sheetSection);
  const links = (items, rows) => (
    <ul className="site-flyout-links" style={{ "--rows": rows }}>
      {items.map((item) => (
        <li key={item.label}>
          <a href={item.href} onClick={close} {...external(item)}>
            {item.label}
            {item.external && <ButtonIcon name="external" />}
          </a>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <div className={`site-scrim${busy ? " is-open" : ""}`} onClick={close} aria-hidden="true" />
      <header className="site-header" ref={header} onMouseLeave={leave}>
        <a className="wordmark" href="/" onClick={close}><Wordmark /></a>
        <nav
          className="site-nav"
          aria-label="Main"
          onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(null)}
        >
          {navSections.map((item) => (
            <button
              key={item.label}
              type="button"
              className={`site-nav-label${open === item.label ? " is-open" : ""}`}
              ref={(node) => {
                if (node) labels.current.set(item.label, node);
                else labels.current.delete(item.label);
              }}
              aria-expanded={open === item.label}
              aria-controls="site-flyout"
              onClick={() => (hovers() ? (window.parent.location.href = groupsOf(item)[0].items[0].href) : toggle(item.label))}
              onMouseEnter={() => hovers() && later(() => show(item.label), open ? 0 : 80)}
              onFocus={(event) => (open || event.currentTarget.matches(":focus-visible")) && show(item.label)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <a className="header-action" href={site.github} onClick={close}>
          <ButtonIcon name="github" />
          GitHub
        </a>
        <button
          type="button"
          className={`site-burger${sheet ? " is-open" : ""}`}
          aria-expanded={sheet}
          aria-controls="site-flyout"
          onClick={() => (sheet ? close() : (setOpen(null), setSheetSection(null), setSheet(true)))}
        >
          <span className="sr-only">Menu</span>
          <span className="site-burger-bars" aria-hidden="true"><i /><i /><i /></span>
        </button>

        <div
          className="site-flyout"
          id="site-flyout"
          data-open={busy ? "true" : "false"}
          style={{ height: busy ? `${height}px` : 0 }}
          onMouseEnter={() => clearTimeout(timer.current)}
          onMouseLeave={leave}
        >
          <div className="site-flyout-inner" ref={content}>
            {sheet ? (
              // On a phone the menu is a full sheet in two steps, as on Apple's site: the
              // sections in large type, and then, on choosing one, its pages.
              inSheet ? (
                <div className="site-sheet site-sheet-pages" key={inSheet.label}>
                  <button type="button" className="site-sheet-back" onClick={() => setSheetSection(null)}>
                    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 3 5 8l5 5" /></svg>
                    <span className="sr-only">Back to all sections</span>
                  </button>
                  <p className="site-sheet-title">{inSheet.label}</p>
                  {groupsOf(inSheet).map((group) => (
                    <div key={group.label} className="site-sheet-subgroup">
                      {inSheet.groups && <p className="site-flyout-subhead">{group.label}</p>}
                      {links(group.items, group.items.length)}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="site-sheet site-sheet-sections">
                  {navSections.map((item) => (
                    <button key={item.label} type="button" className="site-sheet-section" onClick={() => setSheetSection(item.label)}>
                      {item.label}
                      <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 3 5 5-5 5" /></svg>
                    </button>
                  ))}
                  <a className="site-sheet-section" href={site.github}>
                    GitHub
                    <ButtonIcon name="external" />
                  </a>
                </div>
              )
            ) : (
              <div className="site-flyout-body" key={section.label}>
                <div className="site-flyout-groups">
                  {groupsOf(section).map((group) => (
                    <div key={group.label} className="site-flyout-group">
                      {section.groups && <p className="site-flyout-eyebrow">{group.label}</p>}
                      {links(group.items, section.groups ? group.items.length : Math.min(group.items.length, ROWS))}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
