// The Physlib Arena's pages are part of this site (the pages "arena-about" and
// "arena-goals"), at /arena/about and /arena/goals. Its server is a separate program
// (PhyslibFrontier-meta/Arena/backend): requests for its data, for signing in and for
// goal briefs are passed on to it. Start it with
//   python3 Arena/backend/server.py --frontend-dir Arena/public
// or set ARENA to wherever it is running.
import { hasPage, middleware } from "./pages.js";

const arenaServer = { target: process.env.ARENA || "http://127.0.0.1:8876", changeOrigin: true, rewrite: (path) => path.replace(/^\/arena/, "") };
export const arenaProxy = { "/arena/api/": arenaServer, "/arena/auth/": arenaServer, "/arena/briefs/": arenaServer };

// /arena/goals is the page "arena-goals", and /arena on its own goes to About.
export function arenaPages() {
  return middleware("arena-pages", (req, res, next) => {
    const [path, query] = req.url.split("?");
    if (path === "/arena" || path === "/arena/") {
      res.statusCode = 302;
      res.setHeader("Location", "/arena/about");
      return res.end();
    }
    const page = path.match(/^\/arena\/([a-z-]+)$/)?.[1];
    if (page && hasPage(`arena-${page}`)) req.url = `/arena-${page}${query ? `?${query}` : ""}`;
    next();
  });
}
