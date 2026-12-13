import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { writePageShells, cleanUrls, liftPages, redlineUrls } from "./build/pages.js";
import { docsProxy, docsTheme } from "./build/docs.js";

// The site is one HTML page per address (see build/pages.js), with the API
// documentation reached through a proxy (build/docs.js).
const proxy = { ...docsProxy };

export default defineConfig({
  server: { proxy },
  preview: { proxy },
  plugins: [react(), redlineUrls(), cleanUrls(), docsTheme(), liftPages()],
  build: { assetsDir: "_assets", rollupOptions: { input: writePageShells() } },
});
