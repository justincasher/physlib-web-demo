// The suggest-an-edit view: the section's Markdown in a text box with a small citation
// toolbar, Write / Preview / Changes views, and a reason for the change. API Maps live
// in the Physlib repository, so the edit is filed as a GitHub issue for a maintainer.
// For those who prefer it, a link hands the text to GitHub's own editor instead, to
// open a pull request.
import { useEffect, useMemo, useRef, useState } from "react";
import {
  backlinkLabel, buildArticle, diffHunks, lineDiff, parseArticleSource, parseFullApiMap, referencedApiMap, unifiedDiff,
} from "../../lib/apiMapArticle.js";
import { issueUrl } from "../../lib/apiMapIssue.js";
import ButtonIcon from "../ButtonIcon.jsx";
import { ArticleBody, LeanReferenceList, LiteratureList, SectionHeading, useLinkedArticle } from "./ArticleView.jsx";
import { ArticleContext } from "./ArticleProse.jsx";

function insertAt(el, snippet, set) {
  const { selectionStart: start, selectionEnd: end, value } = el;
  set(value.slice(0, start) + snippet + value.slice(end));
  requestAnimationFrame(() => {
    el.focus();
    el.setSelectionRange(start + snippet.length, start + snippet.length);
  });
}

// `onNewReference` is absent where references are written into the text itself.
function CiteToolbar({ leanReferences, references, insert, onNewReference }) {
  return (
    <div className="apimap-citebar">
      <span className="apimap-label">Cite</span>
      <select aria-label="Cite a Lean reference" value="" onChange={(event) => event.target.value && insert(` [${event.target.value}]`)}>
        <option value="">Lean declaration [n]…</option>
        {leanReferences.map((r) => (
          <option key={r.index} value={r.index}>
            [{r.index}] {r.file.split("/").slice(-2).join("/")} — {r.declarations.map((d) => d.text).join(", ").slice(0, 60)}
          </option>
        ))}
      </select>
      <select
        aria-label="Cite a reference"
        value=""
        onChange={(event) => {
          if (event.target.value === "new") onNewReference?.();
          else if (event.target.value) insert(` {${event.target.value}}`);
        }}
      >
        <option value="">Reference {"{n}"}…</option>
        {onNewReference && <option value="new">＋ New reference…</option>}
        {references.map((r) => (
          <option key={r.index} value={r.index}>
            {`{${r.index}}`} [{backlinkLabel(r.index - 1)}] {r.text.replace(/\*/g, "").slice(0, 70)}
          </option>
        ))}
      </select>
      <button type="button" onClick={() => insert(" [TODO]")} title="Mark the claim before the cursor as not yet formalized">
        [TODO]
      </button>
    </div>
  );
}

// Adding a literature reference: its text, in the style of the existing entries, and
// an optional link, appended to it as the entries do.
function NewReferenceForm({ index, onAdd, onCancel }) {
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [invalid, setInvalid] = useState(false);
  const add = () => {
    const entry = text.trim().replace(/[.,]$/, "");
    if (!entry) {
      setInvalid(true);
      return;
    }
    const address = link.trim();
    onAdd(address ? `${entry}, ${address}` : `${entry}.`);
  };
  return (
    <div className="apimap-newref">
      <p>
        New reference <code className="apimap-code">{`{${index}}`}</code>, cited where the cursor is.
        Italicize titles with <code className="apimap-code">*…*</code>. To cite another API Map,
        use its source path, for example <code className="apimap-code">Time — Physlib/SpaceAndTime/Time/API-map.md</code>.
      </p>
      <div className="apimap-newref-fields">
        <input
          autoFocus
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && add()}
          placeholder="Author, *Title*, publisher (year), chapter or section"
          aria-label="Reference"
          aria-invalid={invalid || undefined}
          className="apimap-input"
        />
        <input
          value={link}
          onChange={(event) => setLink(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && add()}
          placeholder="https://… (optional)"
          aria-label="Link"
          className="apimap-input"
        />
      </div>
      <div className="apimap-newref-actions">
        <button type="button" onClick={onCancel} className="apimap-plain">Cancel</button>
        <button type="button" onClick={add} className="apimap-action">Add and cite</button>
      </div>
    </div>
  );
}

// The text as readers will see it. `showReferences` lists the references below, in the
// create view or when the edit adds some.
function Preview({ text, shape, context, showReferences = false }) {
  const parsed = useMemo(() => {
    if (shape === "file") return parseFullApiMap(text);
    if (shape === "lead") return { title: "", abstractHeading: "Abstract", abstract: text, content: [] };
    return { title: "", ...parseArticleSource(text) };
  }, [text, shape]);
  const article = useMemo(() => buildArticle(parsed.abstractHeading, parsed.abstract, parsed.content), [parsed]);
  const linked = useLinkedArticle(article, "preview");
  const previewContext = "leanReferences" in parsed ? { ...context, leanReferences: parsed.leanReferences, references: parsed.references } : context;
  return (
    <ArticleContext.Provider value={previewContext}>
      <div>
        <p className="apimap-hint">Preview - nothing has been submitted yet.</p>
        <div className="apimap-text">
          {parsed.title && <p className="apimap-preview-title">{parsed.title}</p>}
          <ArticleBody linked={linked} />
          {shape === "file" && previewContext.leanReferences.length > 0 && (
            <>
              <SectionHeading level={2}>Lean declarations</SectionHeading>
              <LeanReferenceList references={previewContext.leanReferences} occurrences={linked.occurrences} />
            </>
          )}
          {(shape === "file" || showReferences) && previewContext.references.length > 0 && (
            <>
              <SectionHeading level={2}>References</SectionHeading>
              <LiteratureList references={previewContext.references} occurrences={linked.occurrences} />
            </>
          )}
        </div>
      </div>
    </ArticleContext.Provider>
  );
}

function Changes({ before, after }) {
  const hunks = useMemo(() => diffHunks(lineDiff(before, after), 2), [before, after]);
  if (before === after) return <p className="apimap-hint">No changes yet.</p>;
  return (
    <div className="apimap-diff" role="table" aria-label="Changes">
      {hunks.map((line, i) =>
        line === null ? (
          <div key={i} className="apimap-diff-gap">⋯</div>
        ) : (
          <div key={i} className={`apimap-diff-line apimap-diff-${line.op === "+" ? "add" : line.op === "-" ? "del" : "ctx"}`}>
            <span aria-hidden="true" className="apimap-diff-op">{line.op === " " ? "" : line.op === "+" ? "+" : "−"}</span>
            <span>{line.text || " "}</span>
          </div>
        ),
      )}
    </div>
  );
}

// The editor.
//   heading     above the notice; left out when the page has its own heading
//   notice      a note about what is being edited
//   initial     the text the box starts with
//   baseline    what the Changes view and the issue's diff compare against, when not
//               `initial` (empty for a new section, whose starting text is a skeleton)
//   shape       how to read the text for the preview: "lead", "section", "article",
//               "new" or "file"
//   context     the article's links (see ArticleContext)
//   issue       the issue to file (see apiMapIssue.js)
//   footer      shown under the buttons, e.g. the "edit on GitHub instead" link
//   before      shown above the text box, e.g. where a new section goes
//   validate    an extra check before publishing, returning a problem to show
//   onTextChange  told of every change to the text
//   startAddingReference  open with the new-reference form showing
export function ArticleEditor({ heading, notice, initial, baseline, shape, context, repo, issue, footer, before, onCancel, validate, onTextChange, startAddingReference = false }) {
  const [text, setText] = useState(initial);
  const [summary, setSummary] = useState("");
  const [view, setView] = useState("write");
  const [problem, setProblem] = useState(null);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [newReferences, setNewReferences] = useState([]);
  const [addingReference, setAddingReference] = useState(startAddingReference);
  const area = useRef(null);

  useEffect(() => {
    onTextChange?.(text);
  }, [text, onTextChange]);

  // References added here are numbered on from the map's own. In the create view the
  // reader writes the References section directly instead.
  const canAddReferences = shape !== "file";
  const nextReferenceIndex = Math.max(0, ...context.references.map((r) => r.index), ...newReferences.map((r) => r.index)) + 1;
  const editContext = useMemo(
    () =>
      newReferences.length === 0
        ? context
        : { ...context, references: [...context.references, ...newReferences.map((r) => ({ ...r, apiMap: referencedApiMap(r.text) }))] },
    [context, newReferences],
  );

  // In the create view the citations come from the text being written.
  const cites = useMemo(() => (shape === "file" ? parseFullApiMap(text) : editContext), [shape, text, editContext]);

  const changed = text.trim() !== initial.trim();

  const publish = async () => {
    if (shape !== "file" && !changed) {
      setProblem("Make a change to the text first.");
      return;
    }
    const uncited = newReferences.filter((r) => !text.includes(`{${r.index}}`));
    if (uncited.length > 0) {
      setProblem(`Cite the new reference {${uncited[0].index}} in the text, or remove it.`);
      return;
    }
    const invalid = validate?.(text) ?? null;
    if (invalid) {
      setProblem(invalid);
      return;
    }
    setProblem(null);
    const diff = shape === "file" ? "" : unifiedDiff(lineDiff(baseline ?? initial, text));
    const { url, clipboard } = issueUrl(repo, issue, { text, summary, diff, newReferences });
    // Opened straight from the click, before anything is awaited, so that the new tab
    // is not blocked as a popup.
    window.open(url, "_blank", "noopener,noreferrer");
    if (clipboard === null) {
      setCopiedNotice(false);
      return;
    }
    // Too long to prefill at all: the blank form is open, and the whole body goes on
    // the clipboard so nothing written is lost.
    try {
      await navigator.clipboard.writeText(clipboard);
      setCopiedNotice(true);
    } catch {
      /* The clipboard is blocked: the form still opens, just empty. */
    }
  };

  const tabs = [
    { key: "write", label: "Write" },
    { key: "preview", label: "Preview" },
    ...(shape === "file" ? [] : [{ key: "changes", label: "Changes" }]),
  ];

  return (
    <div className="apimap-editor">
      {heading}
      {notice}
      {before}

      <div className="apimap-editor-frame">
        <div className="apimap-editor-bar">
          <div role="tablist" className="apimap-tabs">
            {tabs.map((tab) => (
              <button key={tab.key} type="button" role="tab" aria-selected={view === tab.key} onClick={() => setView(tab.key)}>
                {tab.label}
              </button>
            ))}
          </div>
          {view === "write" && (
            <CiteToolbar
              leanReferences={cites.leanReferences}
              references={cites.references}
              insert={(snippet) => area.current && insertAt(area.current, snippet, setText)}
              onNewReference={canAddReferences ? () => setAddingReference(true) : undefined}
            />
          )}
        </div>
        {view === "write" && addingReference && (
          <NewReferenceForm
            index={nextReferenceIndex}
            onCancel={() => setAddingReference(false)}
            onAdd={(referenceText) => {
              setNewReferences((refs) => [...refs, { index: nextReferenceIndex, text: referenceText }]);
              setAddingReference(false);
              if (area.current) insertAt(area.current, ` {${nextReferenceIndex}}`, setText);
            }}
          />
        )}
        {newReferences.length > 0 && (
          <ul className="apimap-newrefs">
            {newReferences.map((r) => (
              <li key={r.index}>
                <span className="apimap-new">new</span>
                <code className="apimap-code">{`{${r.index}}`}</code>
                <span title={r.text}>{r.text}</span>
                <button
                  type="button"
                  onClick={() => {
                    // Later new references keep their numbers: a gap is easier to spot
                    // than citations that silently move.
                    setNewReferences((refs) => refs.filter((x) => x.index !== r.index));
                    setText((t) => t.split(`{${r.index}}`).join(""));
                  }}
                  aria-label={`Remove reference {${r.index}}`}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        {view === "write" && (
          <textarea
            ref={area}
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={shape === "lead" ? 8 : shape === "section" || shape === "new" ? 14 : 24}
            spellCheck
            aria-label="Source text"
          />
        )}
        {view === "preview" && (
          <div className="apimap-editor-pane">
            <Preview text={text} shape={shape} context={editContext} showReferences={newReferences.length > 0} />
          </div>
        )}
        {view === "changes" && (
          <div className="apimap-editor-pane">
            <Changes before={baseline ?? initial} after={text} />
            {newReferences.length > 0 && (
              <div className="apimap-diff apimap-diff-extra">
                {newReferences.map((r) => (
                  <div key={r.index} className="apimap-diff-line apimap-diff-add">
                    <span aria-hidden="true" className="apimap-diff-op">+</span>
                    <span>{r.index}. {r.text}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <label className="apimap-field">
        <span>Why the change? <span className="apimap-quiet">(optional)</span></span>
        <input value={summary} onChange={(event) => setSummary(event.target.value)} placeholder="What does this improve?" className="apimap-input" />
      </label>

      <p className="apimap-hint apimap-editor-explain">
        Submitting opens GitHub in a new tab with an issue on <code className="apimap-code">{repo}</code> filled in; you press{" "}
        <em>Create</em>. You must be signed in to a GitHub account. If the suggestion is accepted, you&apos;ll be credited as a co-author.
      </p>

      {problem && <p className="apimap-problem" role="alert">{problem}</p>}
      {copiedNotice && (
        <p className="apimap-hint">
          Your suggestion was too long to prefill, so it has been copied to your clipboard. Paste it into the issue body.
        </p>
      )}

      <div className="apimap-editor-actions">
        {onCancel ? <button type="button" onClick={onCancel} className="apimap-plain">Cancel</button> : <span />}
        <button type="button" onClick={publish} className="apimap-github">
          <ButtonIcon name="github" />
          Create issue
        </button>
      </div>
      {footer && <div className="apimap-editor-footer">{footer}</div>}
    </div>
  );
}
