import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Wordmark from "./Wordmark.jsx";
import ButtonIcon from "../ui/ButtonIcon.jsx";
import { navSections, newTab, site, to } from "./site.js";

// The navigation bar: the name, one menu per section of the site, and GitHub.
//
// The menus work as physlib.io's do: each label has a small list of its own that drops
// from the bar directly under it, and the page behind is left alone. On a narrow screen
// the labels give way to one button and a sheet of every section.
// A section written in groups shows each group under its own heading.
//
// A pointer opens a menu by resting on a label or by clicking it; a label is never a
// link itself. Where there is no pointer to rest (a touch screen), a tap opens and closes
// the menu; with the keyboard, reaching a label opens it. Escape, a click outside, or
// leaving the menu closes it.

const hovers = () => typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches;
// A section's links in groups: its own groups, or one group named for the section.
const groupsOf = (section) => section.groups || [{ label: section.label, items: section.items }];
const external = (item) => (item.external ? newTab : {});

export default function SiteHeader() {
  // The label of the open menu, or null.
  const [open, setOpen] = useState(null);
  const [sheet, setSheet] = useState(false);
  // In the phone sheet, the section whose pages are shown; none while the sections are listed.
  const [sheetSection, setSheetSection] = useState(null);
  const [height, setHeight] = useState(0);
  const content = useRef(null);
  const bar = useRef(null);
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
  };
  // A pointer that rests on a label opens its menu just before it clicks, so a click
  // that soon after the menu opened keeps it open rather than closing it again.
  const toggle = (label) => (open === label && Date.now() - openedAt.current > 600 ? close() : show(label));
  const close = () => {
    clearTimeout(timer.current);
    setOpen(null);
    setSheet(false);
  };
  const leave = () => hovers() && open && later(() => setOpen(null), 150);
  useEffect(() => () => clearTimeout(timer.current), []);

  // A click anywhere outside the bar closes an open menu.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => !bar.current?.contains(event.target) && setOpen(null);
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // The phone sheet takes the height of whatever it holds.
  useLayoutEffect(() => {
    if (!sheet) return;
    const measure = () => setHeight(content.current?.offsetHeight || 0);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [sheet, sheetSection]);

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

  const inSheet = navSections.find((item) => item.label === sheetSection);
  const links = (items, name = "site-flyout-links") => (
    <ul className={name}>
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
      <div className={`site-scrim${sheet ? " is-open" : ""}`} onClick={close} aria-hidden="true" />
      <header className="site-header" ref={bar}>
        <a className="wordmark" href="/" onClick={close}><Wordmark /></a>
        <nav
          className="site-nav"
          aria-label="Main"
          onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(null)}
        >
          {navSections.map((item) => (
            <div key={item.label} className="site-menu" onMouseEnter={() => hovers() && show(item.label)} onMouseLeave={leave}>
              <button
                type="button"
                className={`site-nav-label${open === item.label ? " is-open" : ""}`}
                ref={(node) => {
                  if (node) labels.current.set(item.label, node);
                  else labels.current.delete(item.label);
                }}
                aria-expanded={open === item.label}
                aria-controls={open === item.label ? "site-dropdown" : undefined}
                onClick={() => toggle(item.label)}
                onFocus={(event) => (open || event.currentTarget.matches(":focus-visible")) && show(item.label)}
              >
                {item.label}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 9l-7 7-7-7" /></svg>
              </button>
              {open === item.label && (
                <div className="site-dropdown" id="site-dropdown">
                  {groupsOf(item).map((group) => (
                    <div key={group.label}>
                      {item.groups && <p className="site-dropdown-head">{group.label}</p>}
                      {links(group.items, "site-dropdown-links")}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
        <a className="header-action" href={site.github} onClick={close} {...newTab}>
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
          data-open={sheet ? "true" : "false"}
          style={{ height: sheet ? `${height}px` : 0 }}
        >
          <div className="site-flyout-inner" ref={content}>
            {sheet && (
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
                      {links(group.items)}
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
                  <a className="site-sheet-section" href={to("/search")}>
                    Search
                    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 3 5 5-5 5" /></svg>
                  </a>
                  <a className="site-sheet-section" href={site.github}>
                    GitHub
                    <ButtonIcon name="external" />
                  </a>
                </div>
              )
            )}
          </div>
        </div>
      </header>
    </>
  );
}
