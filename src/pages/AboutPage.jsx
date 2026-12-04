import { useEffect, useRef } from "react";
import { followTone } from "../lib/tone.js";
import { stackBands } from "../lib/stackBands.js";
import SiteHeader from "../components/SiteHeader.jsx";
import SiteFooter from "../components/SiteFooter.jsx";
import AboutContent from "../components/AboutContent.jsx";
import "../styles/home.css";
import "../styles/pages/about.css";

// About is built as the home page is, in full-width bands, rather than in the
// single column PageShell gives a page of prose: it has several distinct parts,
// and a band each is what separates them.
export default function AboutPage() {
  // The navigation bar changes its colours to suit the band behind it.
  const nav = useRef(null);
  useEffect(() => followTone(nav.current), []);
  // The bands stack like cards as the page scrolls.
  useEffect(() => stackBands([...document.querySelectorAll(".about main > section")]), []);
  // A link such as /about#values arrives before the page is drawn, so go there now.
  useEffect(() => {
    if (location.hash.length > 1) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  }, []);

  return (
    <div className="bb bb-stack bb-stack-full about">
      <div className="bb-nav" ref={nav}><SiteHeader /></div>
      <main>
        <AboutContent />
      </main>
      <div className="theme-dark bb-foot" data-tone="dark"><SiteFooter /></div>
    </div>
  );
}
