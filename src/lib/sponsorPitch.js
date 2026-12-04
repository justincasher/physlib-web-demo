// Reads src/data/Sponsor.md, the hand-written text of the Project Priorities page: a `#`
// title, an opening paragraph, then one `##` heading per section.

const footnoteDefinition = /^\[\^([^\]\s]+)\]:[ \t]*(.+)$/gm;
const footnoteReference = /\[\^([^\]\s]+)\](?!:)/g;

// Splits the text into { title, intro, sections: [{ id, heading, body }], footnotes }.
//
// Footnotes are written the usual Markdown way (`[^label]` in the text and a
// `[^label]: ...` line anywhere in the file). Each section is drawn separately, so they
// are collected here, numbered across the whole page in order of first use, and each
// reference is replaced by a link to `#footnote-<label>`; the page lists them at the end.
export function parseSponsorPitch(source) {
  const definitions = new Map();
  for (const [, label, text] of source.matchAll(footnoteDefinition)) definitions.set(label, text.trim());

  const numbers = new Map();
  const raw = source.replace(footnoteDefinition, "").replace(footnoteReference, (match, label) => {
    if (!definitions.has(label)) return match;
    if (!numbers.has(label)) numbers.set(label, numbers.size + 1);
    const n = numbers.get(label);
    return `<sup class="footnote-ref"><a href="#footnote-${label}" aria-label="Footnote ${n}">${n}</a></sup>`;
  });

  const [head, ...rest] = raw.split(/^## /m);
  const title = head.match(/^# (.+)$/m);
  return {
    title: title ? title[1].trim() : "Project Priorities",
    intro: head.replace(/^# .+$/m, "").trim(),
    sections: rest.map((chunk) => {
      const newline = chunk.indexOf("\n");
      const heading = (newline === -1 ? chunk : chunk.slice(0, newline)).trim();
      return {
        id: heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
        heading,
        body: newline === -1 ? "" : chunk.slice(newline + 1).trim(),
      };
    }),
    footnotes: [...numbers].map(([label, number]) => ({ label, number, text: definitions.get(label) })),
  };
}

// A section's text cut at each `<!-- name -->` marker, which says where a block built by
// the page (the growth charts, the list of projects) goes:
// [{ text }, { block: "growth-charts" }, { text }].
export function splitBlocks(body) {
  return body
    .split(/<!--\s*([a-z-]+)\s*-->/)
    .map((part, i) => (i % 2 === 0 ? { text: part } : { block: part }))
    .filter((part) => part.block || part.text.trim());
}

// Fixes the links in rendered Markdown: a link to a page of the site ("/team#maintainers")
// goes through `to`, and a link to another site opens in a new tab. Links within the page
// ("#priorities") and mailto: links are left alone.
export function localiseLinks(html, to) {
  return html.replace(/<a href="([^"]*)"/g, (match, href) => {
    if (/^\/(?!\/)/.test(href)) return `<a href="${to(href)}"`;
    if (/^(https?:)?\/\//.test(href)) return `<a href="${href}" target="_blank" rel="noopener noreferrer"`;
    return match;
  });
}
