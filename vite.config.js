import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { writePageShells, cleanUrls, liftPages, redlineUrls } from "./build/pages.js";
import { arenaProxy, arenaPages } from "./build/arena.js";
import { docsProxy, docsTheme } from "./build/docs.js";

// The site is one HTML page per address (see build/pages.js), with the Arena's server
// and the API documentation reached through a proxy (build/arena.js, build/docs.js).
const proxy = { ...arenaProxy, ...docsProxy };

export default defineConfig({
  server: { proxy },
  preview: { proxy },
  plugins: [react(), redlineUrls(), arenaPages(), cleanUrls(), docsTheme(), liftPages()],
  build: { assetsDir: "_assets", rollupOptions: { input: writePageShells() } },
});
