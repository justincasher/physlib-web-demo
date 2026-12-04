import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { summarize } from "./src/lib/declarations.js";
import pageList from "./src/pages/pages.js";

const root = import.meta.dirname;

// Each page needs an HTML file for Vite to start from. They are all alike, so none is
// kept in the repository: they are written here, from the list in src/pages/pages.js,
// into the folder .pages (which git ignores) whenever the site is built or served.
const shells = resolve(root, ".pages");
const shell = ({ title, page, entry, serif = true }) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <meta name="robots" content="noindex" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="preload" href="/fonts/geist-latin.woff2" as="font" type="font/woff2" crossorigin />${serif ? `
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=STIX+Two+Text:ital,wght@0,400;0,500;1,400&display=swap" />` : ""}
  </head>
  <body>
    <div id="root"></div>
    ${entry ? `<script type="module" src="/src/entries/${entry}.jsx"></script>` : `<script type="module">
      import { mount } from "/src/entries/mount.jsx";
      import Page from "/src/pages/${page}.jsx";
      mount(Page);
    </script>`}
  </body>
</html>
`;
rmSync(shells, { recursive: true, force: true });
mkdirSync(shells);
for (const page of pageList) writeFileSync(resolve(shells, `${page.address}.html`), shell(page));
const pages = Object.fromEntries(pageList.map(({ address }) => [address, resolve(shells, `${address}.html`)]));
const hasPage = (address) => pageList.some((page) => page.address === address);

// The address of a page is its name alone: /getting-started, and / for the home page.
// While developing, each is served from its file in .pages; a built site has the files
// at its top level (see liftPages), where a static host finds them by the same rule.
function cleanUrls() {
  const route = (folder) => (req, _res, next) => {
    const [path, query] = req.url.split("?");
    const address = path === "/" ? "index" : path.slice(1).replace(/\.html$/, "");
    if (hasPage(address)) req.url = `${folder}/${address}.html${query ? `?${query}` : ""}`;
    next();
  };
  return { name: "clean-urls", configureServer: (server) => void server.middlewares.use(route("/.pages")), configurePreviewServer: (server) => void server.middlewares.use(route("")) };
}

// Vite writes each page into dist/.pages, after the folder its HTML came from. This
// moves them up to the top of dist, where their addresses say they are.
function liftPages() {
  return {
    name: "lift-pages",
    apply: "build",
    closeBundle() {
      const built = resolve(root, "dist/.pages");
      if (!existsSync(built)) return;
      for (const file of readdirSync(built)) renameSync(resolve(built, file), resolve(root, "dist", file));
      rmSync(built, { recursive: true });
    },
  };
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

// The Physlib Arena's pages are part of this site (the pages "arena-about" and
// "arena-goals"), at /arena/about and /arena/goals. Its server is a separate program
// (PhyslibFrontier-meta/Arena/backend): requests for its data, for signing in and for
// goal briefs are passed on to it. Start it with
//   python3 Arena/backend/server.py --frontend-dir Arena/public
// or set ARENA to wherever it is running.
const arenaServer = { target: process.env.ARENA || "http://127.0.0.1:8876", changeOrigin: true, rewrite: (path) => path.replace(/^\/arena/, "") };
const arena = { "/arena/api/": arenaServer, "/arena/auth/": arenaServer, "/arena/briefs/": arenaServer };
// /arena/goals is the page "arena-goals", and /arena on its own goes to About.
function arenaPages() {
  const route = (req, res, next) => {
    const [path, query] = req.url.split("?");
    if (path === "/arena" || path === "/arena/") {
      res.statusCode = 302;
      res.setHeader("Location", "/arena/about");
      return res.end();
    }
    const page = path.match(/^\/arena\/([a-z-]+)$/)?.[1];
    if (page && hasPage(`arena-${page}`)) req.url = `/arena-${page}${query ? `?${query}` : ""}`;
    // The page that was at /sponsor is now at /priorities.
    if (path === "/sponsor") {
      res.statusCode = 301;
      res.setHeader("Location", `/priorities${query ? `?${query}` : ""}`);
      return res.end();
    }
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
  plugins: [react(), arenaPages(), cleanUrls(), declarationSummary(), docsTheme(), liftPages()],
  build: { assetsDir: "_assets", rollupOptions: { input: pages } },
});
