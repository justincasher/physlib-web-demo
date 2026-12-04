import { useEffect, useRef } from "react";
import { followTone } from "./tone.js";
import SiteHeader from "./SiteHeader.jsx";

// The navigation bar as a page shows it: fixed to the top of the window, its colours
// changing to suit the band of the page behind it (see tone.js and .bb-nav in site.css).
export default function NavBar() {
  const nav = useRef(null);
  useEffect(() => followTone(nav.current), []);
  return <div className="bb-nav" ref={nav}><SiteHeader /></div>;
}
