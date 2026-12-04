import { readdirSync, existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { summarize } from "./src/lib/declarations.js";

const root = import.meta.dirname;

// One HTML file per page, as in the Project Numina website. Every .html file in the
// project root is a page; `pnpm new-page` adds one.
const pages = Object.fromEntries(readdirSync(root).filter((file) => file.endsWith(".html")).map((file) => [file.replace(/\.html$/, ""), resolve(root, file)]));

// Lets /getting-started find getting-started.html while developing and previewing,
// as static hosts do once the site is deployed.
function cleanUrls() {
  const rewrite = (req, _res, next) => {
    const [path, query] = req.url.split("?");
    if (path !== "/" && !path.includes(".") && existsSync(resolve(root, `.${path}.html`))) req.url = `${path}.html${query ? `?${query}` : ""}`;
    next();
  };
  return { name: "clean-urls", configureServer: (server) => void server.middlewares.use(rewrite), configurePreviewServer: (server) => void server.middlewares.use(rewrite) };
}

// How much of the library the snapshot holds, worked out once here rather than
// shipped to the browser: public/data/declarations.json is 1.8 MB, and a page
// that only wants to say how many declarations there are should not fetch it.
// Counting at build time also means the figures cannot go stale while the
// snapshot moves on.
const SUMMARY = "virtual:declaration-summary";
function declarationSummary() {
  const resolved = "\0" + SUMMARY;
  const source = resolve(root, "public/data/declarations.json");
  return {
    name: "declaration-summary",
    resolveId: (id) => (id === SUMMARY ? resolved : null),
    load(id) {
      if (id !== resolved) return null;
      // Re-count when the snapshot is replaced, so `pnpm dev` stays truthful.
      this.addWatchFile?.(source);
      const { declarations, files, listed, revision } = summarize(JSON.parse(readFileSync(source, "utf8")));
      return [
        `export const declarations = ${declarations};`,
        `export const files = ${files};`,
        `export const listed = ${listed};`,
        `export const revision = ${JSON.stringify(revision)};`,
      ].join("\n");
    },
  };
}

// The Physlib Arena's pages are part of this site (arena-about.html, arena-goals.html),
// at /arena/about and /arena/goals. Its server is a separate program
// (PhyslibFrontier-meta/Arena/backend): requests for its data, for signing in and for
// goal briefs are passed on to it. Start it with
//   python3 Arena/backend/server.py --frontend-dir Arena/public
// or set ARENA to wherever it is running.
const arenaServer = { target: process.env.ARENA || "http://127.0.0.1:8876", changeOrigin: true, rewrite: (path) => path.replace(/^\/arena/, "") };
const arena = { "/arena/api/": arenaServer, "/arena/auth/": arenaServer, "/arena/briefs/": arenaServer };
// /arena/goals is the page arena-goals.html, and /arena on its own goes to About.
function arenaPages() {
  const route = (req, res, next) => {
    const [path, query] = req.url.split("?");
    if (path === "/arena" || path === "/arena/") {
      res.statusCode = 302;
      res.setHeader("Location", "/arena/about");
      return res.end();
    }
    const page = path.match(/^\/arena\/([a-z-]+)$/)?.[1];
    if (page && existsSync(resolve(root, `arena-${page}.html`))) req.url = `/arena-${page}.html${query ? `?${query}` : ""}`;
    next();
  };
  return { name: "arena-pages", configureServer: (server) => void server.middlewares.use(route), configurePreviewServer: (server) => void server.middlewares.use(route) };
}

// The API documentation at /docs is generated from the Lean source by doc-gen4, a few
// thousand pages that are not kept in this repository. While developing they are read
// from the published site (or from wherever DOCS points), and their stylesheet is given
// this site's look: public/docs-theme.css in place of the theme physlib.io appends.
// The pages already carry frames for /docs-header (docs-header.html here), which draws
// the navigation bar and the footer, and a script, /docs-sidebar.js, for their sidebar.
// On the deployed site the documentation is downloaded into /docs when it is built, and
// the same theme is appended to its style.css then.
const docsSource = process.env.DOCS || "https://physlib.io";
const docsMarker = "\n/* --- PHYSLIB CUSTOM THEME --- */\n";
const docs = { "/docs/": { target: docsSource, changeOrigin: true } };
function docsTheme() {
  const route = async (req, res, next) => {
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
      res.end(base + docsMarker + readFileSync(resolve(root, "public/docs-theme.css"), "utf8"));
    } catch (error) {
      next(error);
    }
  };
  return { name: "docs-theme", configureServer: (server) => void server.middlewares.use(route), configurePreviewServer: (server) => void server.middlewares.use(route) };
}

export default defineConfig({
  server: { proxy: { ...arena, ...docs } },
  preview: { proxy: { ...arena, ...docs } },
  plugins: [react(), cleanUrls(), declarationSummary(), arenaPages(), docsTheme()],
  build: { assetsDir: "_assets", rollupOptions: { input: pages } },
});
