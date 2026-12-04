// Adds a page to the site: `pnpm new-page <address> <Component> "<Title>"`, for example
//   pnpm new-page getting-started GettingStartedPage "Getting Started"
// writes getting-started.html, which loads src/pages/GettingStartedPage.jsx. Write that
// component yourself; this only makes the HTML file that points at it.
import { writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const [address, component, title] = process.argv.slice(2);
if (!address || !component || !title) {
  console.error('Usage: pnpm new-page <address> <Component> "<Title>"');
  process.exit(1);
}
const file = resolve(import.meta.dirname, "..", `${address}.html`);
if (existsSync(file)) {
  console.error(`${address}.html already exists.`);
  process.exit(1);
}
writeFileSync(file, `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title} · Physlib</title>
    <meta name="robots" content="noindex" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="preload" href="/fonts/geist-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=STIX+Two+Text:ital,wght@0,400;0,500;1,400&display=swap" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module">
      import { mount } from "/src/entries/mount.jsx";
      import Page from "/src/pages/${component}.jsx";
      mount(Page);
    </script>
  </body>
</html>
`);
console.log(`Wrote ${address}.html`);
