# physlib-web-demo

A prototype of a new website for [Physlib](https://physlib.io), the library of formalized
physics in Lean 4. It is a demonstration, not the official Physlib site.

It is a Vite site with one HTML entry per page, React (plain JSX), per-page CSS files,
pnpm, `node --test` for unit tests and Playwright for browser tests.

## Development

```sh
pnpm install
pnpm dev
```

Open <http://localhost:5173>.

```sh
pnpm build        # production build in dist/
pnpm test:unit
pnpm exec playwright install chromium firefox webkit   # once
pnpm test:e2e
```

## Adding a page

```sh
pnpm new-page getting-started GettingStartedPage "Getting Started"
```

This writes `getting-started.html`, which loads `src/pages/GettingStartedPage.jsx`; write
that component yourself. The address and the component name go together: `/gh-guide` is
`GhGuidePage`, `/api-maps` is `ApiMapsPage`. Every `.html` file in the project root is
built as a page, and `/getting-started` finds `getting-started.html`.

A content page is a `PageShell` (navigation, title, footer) around content built from
the pieces in `src/components/prose.jsx`: `Prose` for running text, `Section`,
`ButtonLink`, `CodeBlock`, `Note`, `LinkList` and `Markdown`. `src/pages/FaqPage.jsx` is
the pattern to copy.

Link to other pages with `to("/address")` from `src/lib/site.js`. It gives the local
address when the page exists here and the physlib.io address when it has not been
brought over yet, so links never break while pages are being moved across.

## Content from the Physlib website

The pages are being brought over from Kernel-Science/physlib-website. Its content data
(news, maintainers, sponsors, references, monthly updates and so on) is imported into
`src/data` as JSON:

```sh
pnpm import-data /path/to/physlib-website/web2
```

Run it again to refresh the content from a newer checkout.

## Deployment

`pnpm build` writes the site to `dist`, which is served by Cloudflare Pages. Two things
are not part of the build:

- **The API documentation** (`/docs`) is read from physlib.io as it is asked for, and
  given this site's look, by `functions/docs/[[path]].js`.
- **The Arena's data** (`/arena/api`) comes from the Arena's own server, which is not
  deployed with this site, so the Goals page has nothing to list there.

## License

The code is under the Apache License 2.0 (see `LICENSE`), as Physlib is. The portraits in
`public/images/team` belong to the people shown, the Geist typeface is under the SIL Open
Font License (`public/fonts/OFL.txt`), and the libraries in `public/graph-assets` keep
their own licenses.
