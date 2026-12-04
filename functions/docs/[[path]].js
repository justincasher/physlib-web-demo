// The API documentation at /docs on the deployed site (Cloudflare Pages).
// It is generated from the Lean source by doc-gen4, a few thousand pages that are not
// kept in this repository, so each page is read from the published Physlib site as it is
// asked for. One file is changed on the way: the documentation's stylesheet is given
// this site's look (public/docs-theme.css) in place of the theme physlib.io appends.
// vite.config.js does the same while developing.
const SOURCE = "https://physlib.io";
const MARKER = "\n/* --- PHYSLIB CUSTOM THEME --- */\n";

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const upstream = `${SOURCE}${url.pathname}${url.search}`;
  if (url.pathname === "/docs/style.css") {
    const [base, theme] = await Promise.all([
      fetch(upstream).then((response) => response.text()),
      env.ASSETS.fetch(new URL("/docs-theme.css", url)).then((response) => response.text()),
    ]);
    return new Response(base.split(MARKER)[0] + MARKER + theme, {
      headers: { "content-type": "text/css; charset=utf-8", "cache-control": "public, max-age=3600" },
    });
  }
  const response = await fetch(upstream, { headers: { accept: request.headers.get("accept") || "*/*" } });
  return new Response(response.body, { status: response.status, headers: response.headers });
}
