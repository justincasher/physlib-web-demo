import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../styles/tokens.css";
import "../styles/base.css";
import "../styles/site.css";

export function mount(Page) {
  createRoot(document.getElementById("root")).render(
    <StrictMode>
      <Page />
    </StrictMode>,
  );
}

// Under /redline a page marks, on itself, how its wording differs from physlib.io's (see
// features/redline). The code for that is fetched only there.
if (/^\/redline(\/|$)/.test(location.pathname)) import("../features/redline/inPage.js").then((redline) => redline.start());
