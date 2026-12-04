import { useEffect } from "react";
import { scrollToHash } from "./scrollToHash.js";
import NavBar from "./NavBar.jsx";
import SiteFooter from "./SiteFooter.jsx";

// The frame every content page sits in: the navigation bar, the page's title and
// opening sentence, its content, and the footer.
//   title    the page's heading
//   intro    one or two sentences under it (optional; text or elements)
//   wide     use the full page width, for pages that are lists or tools rather than prose
export default function PageShell({ title, intro, wide = false, children }) {
  useEffect(scrollToHash, []);

  return (
    <div className="page">
      <NavBar />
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
