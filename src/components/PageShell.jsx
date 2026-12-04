import { useEffect, useRef } from "react";
import { followTone } from "../lib/tone.js";
import SiteHeader from "./SiteHeader.jsx";
import SiteFooter from "./SiteFooter.jsx";

// The frame every content page sits in: the navigation bar, the page's title and
// opening sentence, its content, and the footer.
//   title    the page's heading
//   intro    one or two sentences under it (optional; text or elements)
//   wide     use the full page width, for pages that are lists or tools rather than prose
export default function PageShell({ title, intro, wide = false, children }) {
  const nav = useRef(null);
  useEffect(() => followTone(nav.current), []);
  // A link such as /faq#licence arrives before the page is drawn, so go there now.
  useEffect(() => {
    if (location.hash.length > 1) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  }, []);

  return (
    <div className="page">
      <div className="bb-nav" ref={nav}><SiteHeader /></div>
      <main className="theme-light page-main" data-tone="light">
        <div className={`wrap ${wide ? "page-wide" : "page-narrow"}`}>
          <header className="page-head">
            <h1>{title}</h1>
            {intro && <p className="page-intro">{intro}</p>}
          </header>
          {children}
        </div>
      </main>
      <div className="theme-dark bb-foot" data-tone="dark"><SiteFooter /></div>
    </div>
  );
}
