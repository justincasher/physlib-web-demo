// The read view of one API Map: an article in the order the file is written (abstract,
// sections, Lean declarations, references), with a summary beside it, an "On this page"
// list, a suggest-edit control on every section, and footnote-style reference lists
// that link back to each citation.
import { useMemo, useState } from "react";
import { to } from "../../lib/site.js";
import { apiStatusKind, newApiMapAddress } from "../../lib/apiMaps.js";
import {
  alphaParts, alphaPartsPhrase, backlinkLabel, citeKey, claimCounts, historyUrl, linkCitations, moduleOf, newSectionPositions,
  newSectionTarget, referenceId, tableOfContents, talkUrl, treeUrl,
} from "../../lib/apiMapArticle.js";
import { ApiLink, ArticleProse, DeclarationLink, ExternalLink, LeanFileLink, ReferenceText } from "./ArticleProse.jsx";
import { scrollToArticleId } from "./navigation.js";
import { Chevron, PencilIcon } from "./icons.jsx";

const external = { target: "_blank", rel: "noopener noreferrer" };

// ─── Small pieces ───────────────────────────────────────────────────────────

// "Physlib / SpaceAndTime / Time", each folder linking to it on GitHub.
export function Breadcrumb({ path, repo, branch }) {
  const segments = path.split("/");
  return (
    <nav aria-label="Location in Physlib" className="apimap-breadcrumb">
      {segments.map((segment, i) => (
        <span key={i}>
          {i > 0 && <span aria-hidden="true">/</span>}
          <a href={treeUrl(repo, branch, segments.slice(0, i + 1).join("/"))} {...external}>{segment}</a>
        </span>
      ))}
    </nav>
  );
}

// The small "Alpha" tag, on the header and on each Alpha part of a map whose other
// parts are reviewed.
export function AlphaTag({ title }) {
  return <span className="apimap-tag" title={title ?? "Not yet through Physlib's full review"}>Alpha</span>;
}

// A note at the head of the article or the editor. `tone` is "accent" or "warning".
export function Callout({ tone = "accent", children }) {
  return <div className={`apimap-callout apimap-callout-${tone}`}>{children}</div>;
}

// The heading of a section. `alpha` shows the Alpha tag, which is only wanted where the
// map mixes Alpha and reviewed parts.
export function SectionHeading({ id, level, children, onEdit, alpha = false }) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <Heading id={id} className={level === 2 ? "apimap-h2" : "apimap-h3"}>
      <span>{children}</span>
      {alpha && <AlphaTag />}
      {onEdit && (
        <button type="button" onClick={onEdit} className="apimap-edit" aria-label={`Suggest an edit to ${children}`}>
          <PencilIcon />
          Edit
        </button>
      )}
    </Heading>
  );
}

// ─── Citations across the article ──────────────────────────────────────────

// The article's Markdown with its citations linked, numbered in reading order so the
// reference lists can point back at every place they are cited.
export function useLinkedArticle(article, idPrefix) {
  return useMemo(() => {
    const occurrences = new Map();
    const link = (markdown) => linkCitations(markdown, occurrences, idPrefix);
    return {
      lead: link(article.lead),
      intro: article.intro.map((i) => ({ ...i, body: link(i.body) })),
      sections: article.sections.map((s) => ({ ...s, body: link(s.body) })),
      occurrences,
    };
  }, [article, idPrefix]);
}

// ↩ links back to each place a reference is cited, as in footnotes.
function Backlinks({ ids }) {
  if (!ids || ids.length === 0) return null;
  return (
    <span className="apimap-backlinks">
      {ids.map((id, i) => (
        <button key={id} type="button" className="apimap-backlink" onClick={() => scrollToArticleId(id)} aria-label={`Back to citation ${i + 1}`}>
          ↩{ids.length > 1 && <sup>{i + 1}</sup>}
        </button>
      ))}
    </span>
  );
}

export function LeanReferenceList({ references, occurrences }) {
  return (
    <ol className="apimap-reflist">
      {references.map((reference) => (
        <li key={reference.index} id={referenceId("lean", reference.index)}>
          <span className="apimap-refnum">{reference.index}</span>
          <span className="apimap-refbody">
            <LeanFileLink reference={reference} />
            <Backlinks ids={occurrences.get(citeKey("lean", reference.index))} />
            {reference.declarations.length > 0 && (
              <span className="apimap-decls">
                {reference.declarations.map((decl, i) => <DeclarationLink key={i} file={reference.file} decl={decl} />)}
              </span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function LiteratureList({ references, occurrences }) {
  return (
    <ol className="apimap-reflist">
      {references.map((reference) => (
        <li key={reference.index} id={referenceId("lit", reference.index)}>
          <span className="apimap-refnum">{backlinkLabel(reference.index - 1)}</span>
          <span className="apimap-refbody">
            <ReferenceText reference={reference} />
            <Backlinks ids={occurrences.get(citeKey("lit", reference.index))} />
          </span>
        </li>
      ))}
    </ol>
  );
}

// The abstract, any content before the first section, and the sections. Shared by the
// read view and the edit preview. `tagAlpha` marks each Alpha part, for a map whose
// other parts are reviewed.
export function ArticleBody({ linked, leadAlpha = false, tagAlpha = false, onEditLead, onEditSection, afterLead }) {
  return (
    <>
      {linked.lead && (
        <div className="apimap-lead">
          {(onEditLead || (tagAlpha && leadAlpha)) && (
            <div className="apimap-lead-head">
              <span className="apimap-label">Abstract</span>
              {tagAlpha && leadAlpha && <AlphaTag />}
              {onEditLead && (
                <button type="button" onClick={onEditLead} className="apimap-edit" aria-label="Suggest an edit to the abstract">
                  <PencilIcon />
                  Edit
                </button>
              )}
            </div>
          )}
          <ArticleProse markdown={linked.lead} />
        </div>
      )}
      {afterLead}
      {linked.intro.map((intro, k) => (
        <div key={k}>
          {tagAlpha && intro.alpha && (
            <p className="apimap-intro-tag">
              <AlphaTag /> Content
            </p>
          )}
          <ArticleProse markdown={intro.body} />
        </div>
      ))}
      {linked.sections.map((section) => (
        <section key={section.id}>
          <SectionHeading
            id={section.id}
            level={section.level}
            onEdit={onEditSection ? () => onEditSection(section.edit, section.id) : undefined}
            // A nested "Content (Alpha)" heading already says so.
            alpha={tagAlpha && section.alpha && !section.title.endsWith("(Alpha)")}
          >
            {section.title}
          </SectionHeading>
          <ArticleProse markdown={section.body} />
        </section>
      ))}
    </>
  );
}

// ─── Summary and contents ───────────────────────────────────────────────────

function SummaryRow({ label, children }) {
  return (
    <div>
      <dt className="apimap-label">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Summary({ node, dependents, repo, branch, onEditAll }) {
  const kind = apiStatusKind(node);
  const { done, total } = claimCounts(node);
  const parts = alphaParts(node);
  const files = new Set(node.leanReferences.map((r) => r.file)).size;
  const decls = node.leanReferences.reduce((n, r) => n + r.declarations.length, 0);
  return (
    <aside className="apimap-summary" aria-label="Summary">
      <dl>
        <SummaryRow label="Progress">
          {total > 0 ? (
            <>
              <span className="apimap-block">{done} of {total} claims formalized</span>
              <span className="apimap-progress">
                <span data-api-status={kind} style={{ width: `${(done / total) * 100}%` }} />
              </span>
              {total > done && <span className="apimap-block apimap-quiet apimap-small">{total - done} claims still to formalize</span>}
            </>
          ) : (
            "No claims yet"
          )}
        </SummaryRow>
        <SummaryRow label="Review">
          {parts.mixed ? (
            <span className="apimap-stack">
              <span>Abstract: {parts.abstract ? "Alpha" : "reviewed"}</span>
              <span>Content: {parts.content === "all" ? "Alpha" : parts.content === "some" ? "partly Alpha" : "reviewed"}</span>
            </span>
          ) : parts.any ? (
            "Alpha"
          ) : (
            "Reviewed"
          )}
        </SummaryRow>
        <SummaryRow label="Module">
          <span className="apimap-module">{moduleOf(node.path)}</span>
        </SummaryRow>
        {files > 0 && (
          <SummaryRow label="Lean">
            {decls} declaration{decls === 1 ? "" : "s"} in {files} file{files === 1 ? "" : "s"}
          </SummaryRow>
        )}
        {node.parents.length > 0 && (
          <SummaryRow label="Builds on">
            <span className="apimap-stack">
              {node.parents.map((parent) => <ApiLink key={parent.path} path={parent.path} fallbackTitle={parent.name} />)}
            </span>
          </SummaryRow>
        )}
        {dependents.length > 0 && (
          <SummaryRow label="Used by">
            <span className="apimap-stack">
              {dependents.map((dependent) => <ApiLink key={dependent.path} path={dependent.path} />)}
            </span>
          </SummaryRow>
        )}
        <SummaryRow label="On GitHub">
          <span className="apimap-stack">
            <ExternalLink href={node.url}>This article</ExternalLink>
            <ExternalLink href={treeUrl(repo, branch, node.path)}>Its folder</ExternalLink>
            <ExternalLink href={historyUrl(repo, branch, node.file)}>History</ExternalLink>
            <ExternalLink href={talkUrl(repo, node.title)}>Discussion</ExternalLink>
          </span>
        </SummaryRow>
        {onEditAll && (
          <SummaryRow label="Improve this map">
            <button type="button" onClick={onEditAll} className="apimap-textbutton">Suggest an edit</button>
          </SummaryRow>
        )}
      </dl>
    </aside>
  );
}

// Only for a long article: a short one is taken in at a glance.
function OnThisPage({ items }) {
  const [open, setOpen] = useState(true);
  if (items.length < 8) return null;
  return (
    <nav className="apimap-toc" aria-label="On this page">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="apimap-label">
        On this page
        <Chevron open={open} />
      </button>
      {open && (
        <ul>
          {items.map((item) => (
            <li key={item.id} className={item.level === 3 ? "is-nested" : undefined}>
              {/* Scrolled to, not linked to: the address after "#" names the map. */}
              <a
                href={`#${item.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  scrollToArticleId(item.id);
                }}
              >
                <span>{item.number}</span>
                {item.title}
              </a>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}

// ─── The read view ──────────────────────────────────────────────────────────

// `onEdit(target, sectionId)` opens the editor on one part of the article.
// `onAddReference` opens it on the whole article with the new-reference form showing,
// since references are added by citing them.
export function ArticleReadView({ node, article, dependents, repo, branch, generatedAt, onEdit, onEditAll, onAddReference }) {
  const linked = useLinkedArticle(article, "cite");
  const toc = tableOfContents(node, article);
  const parts = alphaParts(node);
  const phrase = alphaPartsPhrase(parts);
  const date = generatedAt ? new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(generatedAt)) : null;

  return (
    <>
      <div className="apimap-body">
        <Summary node={node} dependents={dependents} repo={repo} branch={branch} onEditAll={onEditAll} />
        <div className="apimap-text">
          {parts.any && (
            <Callout tone="warning">
              <strong>Alpha.</strong>{" "}
              {parts.mixed ? (
                `In this article ${phrase} ${phrase.includes(" and ") ? "are" : "is"} Alpha ` +
                "(marked below) and the rest is reviewed. The Alpha parts have not yet been " +
                "through Physlib's full review, so they may be incomplete and are likely to change."
              ) : (
                <>This article has not yet been through Physlib&apos;s full review, so it may be incomplete and is likely to change.</>
              )}
            </Callout>
          )}
          <ArticleBody
            linked={linked}
            leadAlpha={article.leadAlpha}
            tagAlpha={parts.mixed}
            onEditLead={() => onEdit(article.leadEdit)}
            onEditSection={(target, id) => onEdit(target, id)}
            afterLead={<OnThisPage items={toc} />}
          />

          <button
            type="button"
            onClick={() => {
              const positions = newSectionPositions(node);
              onEdit(newSectionTarget(node, positions[positions.length - 1] ?? null));
            }}
            className="apimap-add apimap-add-wide"
          >
            <span aria-hidden="true">＋</span>
            Add a section
          </button>

          {node.parents.length > 0 && (
            <section>
              <SectionHeading id="apimap-see-also" level={2}>See also</SectionHeading>
              <ul className="apimap-seealso">
                {node.parents.map((parent) => (
                  <li key={parent.path}><ApiLink path={parent.path} fallbackTitle={parent.name} /></li>
                ))}
              </ul>
            </section>
          )}

          {node.leanReferences.length > 0 && (
            <section>
              <SectionHeading id="apimap-lean-declarations" level={2}>Lean declarations</SectionHeading>
              <p className="apimap-hint">
                The numbered citations in the text point here. Hover over a declaration for its signature and docstring; click it for the documentation.
              </p>
              <LeanReferenceList references={node.leanReferences} occurrences={linked.occurrences} />
            </section>
          )}

          <section>
            <SectionHeading id="apimap-references" level={2}>References</SectionHeading>
            {node.references.length > 0 ? (
              <LiteratureList references={node.references} occurrences={linked.occurrences} />
            ) : (
              <p className="apimap-hint">No references yet.</p>
            )}
            <button type="button" onClick={onAddReference} className="apimap-add">
              <span aria-hidden="true">＋</span>
              Add a reference
            </button>
          </section>

          <p className="apimap-rendered">
            Rendered from <ExternalLink href={node.url}>{node.file}</ExternalLink>
            {date && <> on {date}</>}.
          </p>
        </div>
      </div>
    </>
  );
}

// What a link to a cited-but-unwritten API Map leads to.
export function MissingApiMapView({ path, title, citedBy }) {
  return (
    <div className="apimap-unwritten">
      <p>
        There is no API Map for <strong>{title}</strong> yet. It would live at <code className="apimap-code">{path}/API-map.md</code>
        {citedBy.length > 0 && <>, and is already cited by other articles</>}.
      </p>
      {citedBy.length > 0 && (
        <ul className="apimap-seealso">
          {citedBy.map((node) => (
            <li key={node.path}><ApiLink path={node.path} /></li>
          ))}
        </ul>
      )}
      <a href={to(newApiMapAddress({ path, title }))} className="apimap-action">
        <span aria-hidden="true">＋</span>
        Start this API Map
      </a>
    </div>
  );
}
