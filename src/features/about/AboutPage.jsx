import { useEffect } from "react";
import { stackBands } from "../../site/stackBands.js";
import { scrollToHash } from "../../site/scrollToHash.js";
import NavBar from "../../site/NavBar.jsx";
import SiteFooter from "../../site/SiteFooter.jsx";
import AboutContent from "./AboutContent.jsx";
import "../../styles/bands.css";
import "./about.css";

// About is built as the home page is, in full-width bands, rather than in the
// single column PageShell gives a page of prose: it has several distinct parts,
// and a band each is what separates them.
export default function AboutPage() {
  // The bands stack like cards as the page scrolls.
  useEffect(() => stackBands([...document.querySelectorAll(".about main > section")]), []);
  // A link such as /about#values.
  useEffect(scrollToHash, []);

  return (
    <div className="bb bb-stack bb-stack-full about">
      <NavBar />
      <main>
        <AboutContent />
      </main>
      <div className="theme-dark bb-foot" data-tone="dark"><SiteFooter /></div>
    </div>
  );
}
