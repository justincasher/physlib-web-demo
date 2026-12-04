// The pieces an API Map article is written in: running text whose citations are small
// raised numbers that preview their reference on hover, links to Lean declarations,
// links to other API Maps (previewing the map on hover, or marked as not written yet),
// and the entries of the reference lists.
import { createContext, Fragment, useContext, useMemo, useRef, useState } from "react";
import { marked } from "marked";
import { to } from "../../lib/site.js";
import { apiMapAddress, apiStatusKind, newApiMapAddress } from "../../lib/apiMaps.js";
import {
  apiMapReferenceLabel, backlinkLabel, claimCounts, declarationLinks, decodeEntities, extractMath, findLeanReference, findReference,
  linkBareUrls, parseCiteHref, referenceId, restoreMath, safeUrl, sourceUrl, splitMath,
} from "../../lib/apiMapArticle.js";
import { isPlainClick, onReaderView, scrollToArticleId, selectApiMapEntry } from "./navigation.js";
import { StatusDot } from "./icons.jsx";
import { Tex } from "./Katex.jsx";

const external = { target: "_blank", rel: "noopener noreferrer" };

// What an article's links need to know:
//   { repo, branch, commit, referencePaths, leanReferences, references, byPath }
// `referencePaths` maps a Lean module to its documentation page, and `byPath` a folder
// to its API Map.
export const ArticleContext = createContext(null);

function useArticle() {
  const context = useContext(ArticleContext);
  if (!context) throw new Error("ArticleContext missing");
  return context;
}

// A page of the published documentation, which lives on physlib.io.
const docsHref = (path) => to(path);
// A link to somewhere other than this site opens in a new tab.
const linkProps = (href) => (/^https?:/i.test(href) ? { href, ...external } : { href });

// ─── Hover cards ────────────────────────────────────────────────────────────

// A preview that opens on hover or keyboard focus. Built from spans only, so it can sit
// inside a paragraph. It opens below its trigger, and from the trigger's right edge
// when it would otherwise run off the window.
export function HoverCard({ trigger, children, width = 352 }) {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const ref = useRef(null);
  const timer = useRef(null);

  const show = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const rect = ref.current?.getBoundingClientRect();
      if (rect) setAlignRight(rect.left + width > window.innerWidth - 16);
      setOpen(true);
    }, 180);
  };
  const hide = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 200);
  };

  return (
    <span ref={ref} className="apimap-hover" onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>
      {trigger}
      {open && (
        <span role="tooltip" className={`apimap-card ${alignRight ? "is-right" : ""}`} style={{ width: `min(${width}px, calc(100vw - 2rem))` }}>
          {children}
        </span>
      )}
    </span>
  );
}

// ─── Links ──────────────────────────────────────────────────────────────────

export function ExternalLink({ href, children }) {
  return <a href={href} {...external} className="apimap-external">{children}</a>;
}

// A link to another API Map. When no map exists at that path yet it is drawn dashed,
// like the dependency map's boxes for such maps, and leads to the create view instead.
export function ApiLink({ path, children, fallbackTitle }) {
  const { byPath } = useArticle();
  const target = byPath.get(path);
  if (!target) {
    const title = fallbackTitle ?? path.split("/").pop() ?? path;
    return (
      <a href={to(newApiMapAddress({ path, title }))} className="apimap-missing" title={`${title} — no API Map yet. Click to start one.`}>
        {children ?? title}
      </a>
    );
  }
  const kind = apiStatusKind(target);
  const { done, total } = claimCounts(target);
  const excerpt = target.abstract.replace(/\s+/g, " ");
  return (
    <HoverCard
      trigger={
        <a
          href={to(apiMapAddress(path))}
          onClick={(event) => {
            if (!onReaderView() || !isPlainClick(event)) return;
            event.preventDefault();
            selectApiMapEntry(path, { scrollToArticle: true });
          }}
          className="apimap-link"
        >
          {children ?? target.title}
        </a>
      }
    >
      <span className="apimap-card-title">{target.title}</span>
      <span className="apimap-card-status">
        <StatusDot status={kind} />
        {total > 0 ? `${done} of ${total} claims formalized` : "No claims yet"}
      </span>
      <span className="apimap-card-text">{excerpt.length > 320 ? `${excerpt.slice(0, 317)}…` : excerpt}</span>
    </HoverCard>
  );
}

const KIND_LABEL = { notation: "notation", instance: "instance" };

// A declaration named in a Lean reference: links to its documentation or its source,
// previewing its signature and docstring on hover.
export function DeclarationLink({ file, decl }) {
  const { docs, source } = declarationLinks(useArticle(), file, decl);
  const resolved = !!decl.fullName;
  return (
    <HoverCard
      width={420}
      trigger={<a {...linkProps(docs ? docsHref(docs) : source)} className="apimap-decl">{decl.text}</a>}
    >
      <span className="apimap-card-head">
        <span className="apimap-card-name">{decl.fullName ?? decl.text}</span>
        <span className="apimap-card-kind">{decl.kind ? (KIND_LABEL[decl.kind] ?? decl.kind) : "declaration"}</span>
      </span>
      {decl.signature && <span className="apimap-card-signature">{decl.signature}</span>}
      {decl.doc && <span className="apimap-card-text">{decl.doc}</span>}
      {!resolved && (
        <span className="apimap-card-note">
          {decl.kind === "notation" || decl.kind === "instance" ? `A ${decl.kind} provided by ${file}.` : `Declared in ${file}.`}
        </span>
      )}
      <span className="apimap-card-links">
        {docs && <a {...linkProps(docsHref(docs))} className="apimap-link">Documentation</a>}
        <ExternalLink href={source}>Source</ExternalLink>
      </span>
    </HoverCard>
  );
}

// The file of a Lean reference. Prefers the published module, and falls back to the
// source while the documentation catches up.
export function LeanFileLink({ reference }) {
  const { repo, branch, commit, referencePaths } = useArticle();
  if (!reference.exists) {
    return <span className="apimap-missing apimap-file" title="This file does not exist in Physlib">{reference.file}</span>;
  }
  const docs = referencePaths[reference.file.replace(/\.lean$/, "")];
  if (docs) return <a {...linkProps(docsHref(docs))} className="apimap-link apimap-file">{reference.file}</a>;
  return <a href={sourceUrl(repo, commit || branch, reference.file)} {...external} className="apimap-external apimap-file">{reference.file}</a>;
}

// ─── Markdown ───────────────────────────────────────────────────────────────

// Markdown is read by `marked` into its parts, and the parts are drawn as elements
// here, so nothing written in an article is ever inserted into the page as HTML: HTML
// typed into an article is shown as the text it is, and a link may only lead to a web
// page, an e-mail address or a place on this site.
//   context: { math, link(href, children, key) }

function renderText(value, context, key) {
  const parts = splitMath(decodeEntities(value), context.math);
  if (parts.length === 1 && typeof parts[0] === "string") return parts[0];
  return (
    <Fragment key={key}>
      {parts.map((part, i) => (typeof part === "string" ? part : <Tex key={i} tex={part.tex} display={part.display} />))}
    </Fragment>
  );
}

function renderInline(tokens, context) {
  return (tokens ?? []).map((token, i) => {
    switch (token.type) {
      case "text":
        return token.tokens ? <Fragment key={i}>{renderInline(token.tokens, context)}</Fragment> : <Fragment key={i}>{renderText(token.text, context, i)}</Fragment>;
      case "escape":
        return <Fragment key={i}>{renderText(token.text, context, i)}</Fragment>;
      case "strong":
        return <strong key={i}>{renderInline(token.tokens, context)}</strong>;
      case "em":
        return <em key={i}>{renderInline(token.tokens, context)}</em>;
      case "del":
        return <del key={i}>{renderInline(token.tokens, context)}</del>;
      case "codespan":
        return <code key={i}>{restoreMath(token.text, context.math)}</code>;
      case "br":
        return <br key={i} />;
      case "link":
        return context.link(token.href, renderInline(token.tokens, context), i);
      case "image": {
        const src = safeUrl(token.href);
        return src && /^https?:/i.test(src) ? <img key={i} src={src} alt={token.text ?? ""} title={token.title ?? undefined} /> : <Fragment key={i}>{token.text}</Fragment>;
      }
      case "checkbox":
        return <input key={i} type="checkbox" checked={!!token.checked} disabled readOnly />;
      default:
        // Raw HTML and anything unknown: shown as it was typed.
        return <Fragment key={i}>{restoreMath(token.raw ?? token.text ?? "", context.math)}</Fragment>;
    }
  });
}

function renderBlocks(tokens, context) {
  return (tokens ?? []).map((token, i) => {
    switch (token.type) {
      case "space":
        return null;
      case "paragraph":
        return <p key={i}>{renderInline(token.tokens, context)}</p>;
      case "heading": {
        const Heading = `h${Math.min(6, Math.max(1, token.depth))}`;
        return <Heading key={i}>{renderInline(token.tokens, context)}</Heading>;
      }
      case "code":
        return <pre key={i}><code>{restoreMath(token.text, context.math)}</code></pre>;
      case "blockquote":
        return <blockquote key={i}>{renderBlocks(token.tokens, context)}</blockquote>;
      case "hr":
        return <hr key={i} />;
      case "list": {
        const List = token.ordered ? "ol" : "ul";
        return (
          <List key={i} start={token.ordered && token.start !== 1 && token.start !== "" ? token.start : undefined}>
            {token.items.map((item, k) => <li key={k}>{renderBlocks(item.tokens, context)}</li>)}
          </List>
        );
      }
      case "table":
        return (
          <table key={i}>
            <thead>
              <tr>{token.header.map((cell, k) => <th key={k} style={cell.align ? { textAlign: cell.align } : undefined}>{renderInline(cell.tokens, context)}</th>)}</tr>
            </thead>
            <tbody>
              {token.rows.map((row, r) => (
                <tr key={r}>{row.map((cell, k) => <td key={k} style={cell.align ? { textAlign: cell.align } : undefined}>{renderInline(cell.tokens, context)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        );
      case "html":
        return <p key={i}>{restoreMath(token.text, context.math)}</p>;
      default:
        // Text that stands directly in a list item, and the pieces of a line.
        return <Fragment key={i}>{renderInline([token], context)}</Fragment>;
    }
  });
}

function useMarkdown(markdown) {
  return useMemo(() => {
    const { text, math } = extractMath(markdown);
    return { tokens: marked.lexer(text), math };
  }, [markdown]);
}

// ─── References ─────────────────────────────────────────────────────────────

// One literature reference: italics from its Markdown, bare addresses made into links,
// and a reference to another API Map turned into a link to it.
export function ReferenceText({ reference }) {
  const { tokens, math } = useMarkdown(reference.apiMap ? "" : linkBareUrls(reference.text));
  if (reference.apiMap) {
    const label = apiMapReferenceLabel(reference);
    return (
      <>
        <ApiLink path={reference.apiMap} fallbackTitle={label}>{label}</ApiLink>{" "}
        <span className="apimap-quiet">(API Map)</span>
      </>
    );
  }
  const context = {
    math,
    link: (href, children, key) => {
      const safe = safeUrl(href);
      return safe ? <ExternalLink key={key} href={safe}>{children}</ExternalLink> : <Fragment key={key}>{children}</Fragment>;
    },
  };
  // The paragraphs of a reference run on as one line.
  return tokens.map((token, i) =>
    token.type === "paragraph" ? <Fragment key={i}>{renderInline(token.tokens, context)}</Fragment> : <Fragment key={i}>{renderBlocks([token], context)}</Fragment>,
  );
}

// ─── Citations ──────────────────────────────────────────────────────────────

function Citation({ href }) {
  const article = useArticle();
  const { leanReferences, references } = article;
  const cite = parseCiteHref(href);
  if (!cite) return null;

  if (cite.kind === "todo") {
    return (
      <HoverCard width={300} trigger={<button type="button" className="apimap-todo">TODO</button>}>
        <span className="apimap-card-title">Not yet formalized</span>
        <span className="apimap-card-text">This API Map identifies a result that still needs a Lean definition or proof.</span>
        <span className="apimap-card-links">
          <a {...linkProps(to("/get-involved"))} className="apimap-link">How to contribute</a>
        </span>
      </HoverCard>
    );
  }

  const target = referenceId(cite.kind, cite.n);
  const label = cite.kind === "lean" ? String(cite.n) : backlinkLabel(cite.n - 1);
  const lean = cite.kind === "lean" ? findLeanReference(leanReferences, cite.n) : undefined;
  const lit = cite.kind === "lit" ? findReference(references, cite.n) : undefined;

  return (
    <HoverCard
      width={cite.kind === "lean" ? 420 : 352}
      trigger={
        <sup id={cite.id} className={`apimap-cite ${lean || lit ? "" : "apimap-cite-broken"}`}>
          {/* Not a link to "#…": the address after "#" names the map being read. */}
          <a
            href={`#${target}`}
            onClick={(event) => {
              event.preventDefault();
              scrollToArticleId(target);
            }}
          >
            [{label}]
          </a>
        </sup>
      }
    >
      {lean ? (
        <>
          <span className="apimap-card-line">
            <span className="apimap-quiet">{cite.n}. </span>
            <LeanFileLink reference={lean} />
          </span>
          <span className="apimap-card-list">
            {lean.declarations.map((d, i) => {
              const { docs, source } = declarationLinks(article, lean.file, d);
              return (
                <span key={i} className="apimap-card-line">
                  <a {...linkProps(docs ? docsHref(docs) : source)} className="apimap-decl">{d.text}</a>
                  {d.doc && <span className="apimap-card-doc">{d.doc}</span>}
                </span>
              );
            })}
          </span>
        </>
      ) : lit ? (
        <span className="apimap-card-line">
          <span className="apimap-quiet">{label}. </span>
          <ReferenceText reference={lit} />
        </span>
      ) : (
        <span className="apimap-card-line apimap-quiet">
          This citation does not match any entry in the {cite.kind === "lean" ? "Lean references" : "references"}.
        </span>
      )}
    </HoverCard>
  );
}

// Article text: Markdown already passed through `linkCitations`.
export function ArticleProse({ markdown }) {
  const { tokens, math } = useMarkdown(markdown);
  const context = {
    math,
    link: (href, children, key) => {
      if (href?.startsWith("#cite-")) return <Citation key={key} href={href} />;
      const safe = safeUrl(href);
      if (!safe) return <Fragment key={key}>{children}</Fragment>;
      if (safe.startsWith("/")) return <a key={key} {...linkProps(to(safe))} className="apimap-link">{children}</a>;
      if (safe.startsWith("#") || safe.startsWith("?")) return <a key={key} href={safe} className="apimap-link">{children}</a>;
      return <ExternalLink key={key} href={safe}>{children}</ExternalLink>;
    },
  };
  return <div className="prose apimap-prose">{renderBlocks(tokens, context)}</div>;
}
