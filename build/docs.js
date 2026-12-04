// The API documentation at /docs is generated from the Lean source by doc-gen4, a few
// thousand pages that are not kept in this repository. While developing they are read
// from the published site (or from wherever DOCS points), and their stylesheet is given
// this site's look: public/docs-theme.css in place of the theme physlib.io appends.
// The pages already carry frames for /docs-header (docs-header.html here), which draws
// the navigation bar and the footer, and a script, /docs-sidebar.js, for their sidebar.
// On the deployed site the documentation is downloaded into /docs when it is built, and
// the same theme is appended to its style.css then (see functions/docs).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { middleware } from "./pages.js";

const docsSource = process.env.DOCS || "https://physlib.io";
const docsMarker = "\n/* --- PHYSLIB CUSTOM THEME --- */\n";
const theme = resolve(import.meta.dirname, "../public/docs-theme.css");

export const docsProxy = { "/docs/": { target: docsSource, changeOrigin: true } };

export function docsTheme() {
  return middleware("docs-theme", async (req, res, next) => {
    const [path] = req.url.split("?");
    if (path === "/docs" || path === "/docs/") {
      res.statusCode = 302;
      res.setHeader("Location", "/docs/index.html");
      return res.end();
    }
    if (path !== "/docs/style.css") return next();
    try {
      const base = (await (await fetch(`${docsSource}/docs/style.css`)).text()).split(docsMarker)[0];
      res.setHeader("Content-Type", "text/css; charset=utf-8");
      res.end(base + docsMarker + readFileSync(theme, "utf8"));
    } catch (error) {
      next(error);
    }
  });
}
