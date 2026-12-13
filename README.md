# physlib-web-demo

A prototype of a new website for [Physlib](https://physlib.io), the library of formalized
physics in Lean 4. It is a demonstration, not the official Physlib site.

It is a React site (plain JSX) built with Vite, with a stylesheet per feature on shared design tokens, pnpm,
`node --test` for unit tests and Playwright for browser tests.

## Layout

- `src/features/<feature>`: everything one part of the site needs, side by side: its
  pages (`*Page.jsx`), the components and logic only it uses, its stylesheet and its unit
  tests (`*.test.js`). For example `src/features/api-maps` or `src/features/tasks`.
- `src/site`: what every page shares: the navigation bar, footer and page frame
  (`PageShell`), `site.js` (addresses, the menus and the `to()` link helper) and
  `pages.js`, the list of every page.
- `src/ui`: small pieces used by many features: `prose.jsx`, `Guide.jsx`, `ButtonIcon.jsx`.
- `src/styles`: the stylesheets every page loads. `tokens.css` holds the design tokens
  (see below), `base.css` the resets, `site.css` the navigation, footer and prose, and
  `bands.css` the full-width band layout of the home, About and Team pages.
- `src/data`: content imported from the Physlib website, bundled into the pages that use
  it. `public/data` holds the two large files the Globe fetches instead.
- `public`: files served as they are (fonts, images, data).
- `build`: the Vite plugins behind `vite.config.js`: page HTML and clean addresses
  (`pages.js`), the API documentation (`docs.js`). `arena.js` is not in use (see Deployment).
- `functions`: what runs on the host (see Deployment).
- `tests/e2e`: the browser tests. `scripts`: the data import. `integrations`: the feedback
  form's upload script.

A file that holds a component is named for it (`TodoItem.jsx`); any other module is in
camelCase (`findTasks.js`); a stylesheet is named for its page (`pr-tracker.css`).

## Development

```sh
pnpm install
pnpm dev
```

Open <http://localhost:5173>.

```sh
pnpm build        # production build in dist/
pnpm test:unit    # the *.test.js files beside the code they test
pnpm exec playwright install chromium firefox webkit   # once
pnpm test:e2e
```

## Adding a page

Write the component in the feature it belongs to (or a new folder under `src/features`)
and add a line for it to `src/site/pages.js`:

```js
{ address: "getting-started", title: "Getting Started · Physlib", file: "features/guides/GettingStartedPage.jsx" },
```

There are no HTML files to write: the one each page needs is made from that list when
the site is built or served.

A content page is a `PageShell` (navigation, title, footer) around content built from
the pieces in `src/ui/prose.jsx`: `Prose` for running text, `Section`, `ButtonLink`,
`CodeBlock`, `Note`, `LinkList` and `Markdown`. `src/features/guides/FaqPage.jsx` is the
pattern to copy.

Link to other pages with `to("/address")` from `src/site/site.js`. It gives the local
address when the page exists here and the physlib.io address when it has not been
brought over yet, so links never break while pages are being moved across.

## Design tokens

`src/styles/tokens.css` defines the values every stylesheet draws on, as CSS variables:

- colour: surfaces and text (`--paper`, `--ink`, `--muted`, `--line`, `--slate`, ...),
  the blues, the status colours (`--success`, `--warning`, `--danger`) and translucent
  washes (`--wash-1` to `--wash-3`)
- type: the three faces, text sizes `--text-2xs` to `--text-2xl`, heading sizes
  `--title-xs` to `--title-xl`, weights and letter spacing
- shape: corners `--radius-sm` to `--radius-xl`, `--radius-pill`; shadows `--shadow-sm`
  to `--shadow-lg`
- motion (`--fast`, `--slow`, `--ease-out`) and spacing (`--space-1` to `--space-9`)

A page's stylesheet uses these rather than writing a new colour, size or radius. A
value that is truly particular to one feature is declared once, as a variable at the
top of that feature's stylesheet, with a comment saying what it is for.

## Content from the Physlib website

The pages are being brought over from Kernel-Science/physlib-website. Its content data
(news, maintainers, sponsors, references, monthly updates and so on) is imported into
`src/data` as JSON:

```sh
pnpm import-data /path/to/physlib-website/web2
```

Run it again to refresh the content from a newer checkout.

## Redline

Every page is also served under `/redline` (`/redline` is the home page, `/redline/about`
the About page, and so on). There a page marks how its wording differs from the same page
of physlib.io, and its links stay under `/redline`. `/redline/changes` lists the pages
that differ. Its data is `src/data/redline.json`; to make it again, with the site
running (`pnpm dev`):

```sh
pnpm redline http://localhost:5173
```

## Deployment

**physlib-web**, a Hetzner Cloud server in Helsinki, serves physlib.io: Caddy serves the
built site and the API docs, and a small Node service answers the JSON API.

- **The site:** `.github/workflows/deploy.yml` runs on every push to `main`, once a day and
  by hand from the Actions tab. It first refreshes `src/data`, `public/data` and the
  monthly-update PDFs from kernel-science/physlib-website (whose workflows regenerate them)
  and the TODO list from its newest docs build, as `pnpm import-data` does by hand, then
  tests, builds and uploads. The server switches to the new version at once and keeps the
  last five. If the data cannot be read, the site is built from the data in this repository.
- **The API** (`server/api.mjs`): `/api/tasks` and `/api/api-map`, which the Physlib Arena
  reads, as the previous site answered them. The same workflow uploads it and restarts it.
- **The API documentation** (`/docs`): kernel-science/physlib-website builds it with
  doc-gen4 every day. `.github/workflows/docs.yml` takes the newest build, gives its pages
  the site's header, sidebar and footer with that repository's
  `web2/scripts/style-generated-docs.js`, appends `public/docs-theme.css` to its stylesheet
  and uploads it. It runs every six hours, uploads only when there is a newer build, and
  also runs when `public/docs-theme.css` changes.

The workflows need the repository secrets `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS` and
`DEPLOY_HOST`. The deploy key can only run the server's receive command
(`/usr/local/bin/physlib-web-receive`), which unpacks an upload and switches to it.
`functions/` is what Cloudflare Pages ran for `/docs` before; the server does not use it.

The Physlib Arena is to have a site of its own (arena.physlib.io), so its pages are no
longer served here. Their code is still in `src/features/arena` and `build/arena.js`,
unused, until it is moved to PhyslibFrontier-meta.

## License

The code is under the Apache License 2.0 (see `LICENSE`), as Physlib is. The Geist typeface is under the SIL Open
Font License (`public/fonts/OFL.txt`), and the libraries in `public/graph-assets` keep
their own licenses.
