// The site's navigation bar and footer for the generated API documentation (/docs).
// Those pages are not built here, so each holds two frames that load this page: one at
// the top, which shows the bar, and one at the end, which shows the footer. The page
// works out which it is from the frame it finds itself in, keeps the frame as tall as
// what it shows, and sends every link to the window that holds the documentation.
import { useEffect, useRef, useState } from "react";
import SiteHeader from "../components/SiteHeader.jsx";
import SiteFooter from "../components/SiteFooter.jsx";
import "../styles/home.css";
import "../styles/pages/docs-header.css";

export default function DocsHeaderPage() {
  const frame = window.frameElement;
  const footer = Boolean(frame?.classList.contains("docs-site-footer"));
  const content = useRef(null);
  // Whether the documentation's list of modules is shown, on a screen too narrow for a sidebar.
  const [modules, setModules] = useState(false);
  const toggle = frame?.ownerDocument.querySelector("#nav_toggle");

  useEffect(() => {
    if (!frame) return undefined;
    const docs = frame.ownerDocument;
    const page = window.parent;

    // A link opens in the window that holds the documentation, not in this frame.
    const follow = (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.("a[href]");
      if (!link || (link.target && link.target !== "_self")) return;
      event.preventDefault();
      page.location.assign(link.href);
    };
    document.addEventListener("click", follow, true);

    // The frame is as tall as the footer, or as the bar: the whole screen while a menu is open.
    const fit = () => {
      const box = content.current;
      if (!box) return;
      if (footer) {
        frame.style.height = `${Math.ceil(box.getBoundingClientRect().height)}px`;
        return;
      }
      const open = box.querySelector(".site-nav-label.is-open, .site-burger.is-open, .site-scrim.is-open");
      frame.style.height = open ? `${page.innerHeight}px` : `${Math.ceil(box.querySelector(".site-header").getBoundingClientRect().height)}px`;
    };
    const changes = new MutationObserver(fit);
    changes.observe(content.current, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
    const sizes = new ResizeObserver(fit);
    sizes.observe(content.current);
    page.addEventListener("resize", fit);
    fit();

    // The documentation's sidebar is a frame of its own. It is made as tall as its list,
    // and turning the wheel over it scrolls the page, so the two read as one page.
    const sidebar = footer ? null : docs.querySelector("iframe.navframe");
    let listSize;
    const wheel = (event) => {
      if (event.ctrlKey || !event.deltaY) return;
      event.preventDefault();
      page.scrollBy(0, event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? page.innerHeight : 1));
    };
    const bind = () => {
      const list = sidebar?.contentDocument?.querySelector("nav");
      if (!list) return;
      sidebar.contentDocument.addEventListener("wheel", wheel, { passive: false });
      listSize?.disconnect();
      listSize = new ResizeObserver(() => docs.documentElement.style.setProperty("--docs-sidebar-content-height", `${Math.ceil(list.getBoundingClientRect().height)}px`));
      listSize.observe(list);
    };
    sidebar?.addEventListener("load", bind);
    bind();

    return () => {
      document.removeEventListener("click", follow, true);
      changes.disconnect();
      sizes.disconnect();
      listSize?.disconnect();
      page.removeEventListener("resize", fit);
      sidebar?.removeEventListener("load", bind);
      sidebar?.contentDocument?.removeEventListener("wheel", wheel);
    };
  }, [frame, footer]);

  if (footer) {
    return <div ref={content} className="theme-dark docs-frame-footer"><SiteFooter /></div>;
  }
  return (
    <div ref={content} className="bb-nav docs-frame-header" data-tone="light">
      <SiteHeader />
      {toggle && (
        <button
          type="button"
          className="docs-modules"
          aria-expanded={modules}
          onClick={() => {
            toggle.checked = !toggle.checked;
            setModules(toggle.checked);
          }}
        >
          Modules
        </button>
      )}
    </div>
  );
}
