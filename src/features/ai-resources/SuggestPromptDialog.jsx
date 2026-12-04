// The dialogs for suggesting a change to the prompt library: an edit to one prompt, or
// a new prompt. Each either files a GitHub issue or sends the reader to edit the file.
import { useEffect, useRef, useState } from "react";
import ButtonIcon from "../../ui/ButtonIcon.jsx";
import { site } from "../../site/site.js";

// The prompts are kept in the website's own repository, so suggestions go there and not
// to the library.
const REPO = site.websiteRepo.replace(/^https:\/\/github\.com\//, "");
const BRANCH = "main";
const FILE_PATH = "web2/src/app/prompts/prompts-client.tsx";
const editUrl = `https://github.com/${REPO}/edit/${BRANCH}/${FILE_PATH}`;

// GitHub starts rejecting very long addresses. Past this length the text is copied to
// the clipboard instead of being put in the address.
const MAX_URL_LENGTH = 7500;

function buildFooter(promptRef) {
  return [
    "---",
    "",
    `**File:** \`${FILE_PATH}\` (${promptRef})`,
    "",
    "_If this suggestion is accepted, please credit the issue author as a " +
      "co-author of the change (`Co-authored-by:`)._",
    "",
    "---",
    "*Suggested from the Physlib prompt library.*",
    "",
  ].join("\n");
}

async function openIssue({ title, body, setCopiedNotice }) {
  const base = `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(title)}`;
  let url = `${base}&body=${encodeURIComponent(body)}`;

  if (url.length > MAX_URL_LENGTH) {
    try {
      await navigator.clipboard.writeText(body);
      setCopiedNotice(true);
    } catch {
      // The clipboard is blocked: the form still opens, just empty.
    }
    url = base;
  } else {
    setCopiedNotice(false);
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

// The frame both dialogs share: the title, the switch between the two ways to make a
// suggestion, and the "change it yourself on GitHub" side.
function DialogShell({ dialogRef, heading, closeDialog, tab, setTab, prTabCopy, children }) {
  return (
    <dialog
      ref={dialogRef}
      className="suggest-dialog"
      onClick={(event) => {
        if (event.target === dialogRef.current) closeDialog();
      }}
    >
      <div className="suggest-head">
        <h2>{heading}</h2>
        <button type="button" onClick={closeDialog} aria-label="Close">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <div className="suggest-tabs">
        {["issue", "pr"].map((t) => (
          <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t === "issue" ? "Create a GitHub issue" : "Change the code directly"}
          </button>
        ))}
      </div>

      <div className="suggest-body">
        {tab === "issue" ? children : (
          <>
            <p>{prTabCopy}</p>
            <div className="suggest-actions">
              <button type="button" className="suggest-cancel" onClick={closeDialog}>Cancel</button>
              <a className="suggest-github" href={editUrl} target="_blank" rel="noopener noreferrer">
                <ButtonIcon name="github" />
                Edit on GitHub
              </a>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}

function SubmitNotes({ copiedNotice }) {
  return (
    <>
      <p className="suggest-small">
        Submitting opens GitHub in a new tab. You must be signed in to a GitHub account to post the suggestion; if it&apos;s accepted, you&apos;ll be credited as a co-author.
      </p>
      {copiedNotice && (
        <p className="suggest-small">
          Your suggestion was too long to prefill, so it has been copied to your clipboard — paste it into the issue body.
        </p>
      )}
    </>
  );
}

// The buttons at the foot of the issue form. "Create issue" is faded until the form is
// filled in, and can still be pressed then, which marks the fields that are missing.
function IssueActions({ closeDialog, submitIssue, filled }) {
  return (
    <div className="suggest-actions">
      <button type="button" className="suggest-cancel" onClick={closeDialog}>Cancel</button>
      <button type="button" className={`suggest-github${filled ? "" : " is-waiting"}`} onClick={submitIssue}>
        <ButtonIcon name="github" />
        Create issue
      </button>
    </div>
  );
}

// The button under each prompt: suggest a change to that prompt's wording.
export function SuggestPromptEditDialog({ promptId, promptTitle, currentText }) {
  const dialogRef = useRef(null);
  const [tab, setTab] = useState("issue");
  const [text, setText] = useState("");
  const [why, setWhy] = useState("");
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [textInvalid, setTextInvalid] = useState(false);

  const openDialog = () => dialogRef.current?.showModal();
  const closeDialog = () => dialogRef.current?.close();

  useEffect(() => {
    dialogRef.current?.close();
    setTab("issue");
    setText("");
    setWhy("");
    setCopiedNotice(false);
    setTextInvalid(false);
  }, [promptId]);

  const filled = text.trim().length > 0;

  const submitIssue = async () => {
    if (!filled) {
      setTextInvalid(true);
      return;
    }
    setTextInvalid(false);

    const body = [
      "### Suggested prompt text",
      "",
      text.trim(),
      "",
      "### Current text",
      "",
      "```",
      currentText,
      "```",
      "",
      "### Why",
      "",
      why.trim() || "_Not given._",
      "",
      buildFooter(`prompt id: \`${promptId}\``),
    ].join("\n");

    await openIssue({ title: `Prompts: edit "${promptTitle}"`, body, setCopiedNotice });
  };

  return (
    <>
      <button type="button" className="prompt-action" onClick={openDialog}>
        <span aria-hidden="true">✎</span>
        Suggest edit
      </button>

      <DialogShell
        dialogRef={dialogRef}
        heading={`Suggest an edit to "${promptTitle}"`}
        closeDialog={closeDialog}
        tab={tab}
        setTab={setTab}
        prTabCopy={
          <>
            Edit <code>{FILE_PATH}</code>{" "}
            directly on GitHub: find the prompt with id <code>{promptId}</code>{" "}
            in the <code>PROMPTS</code> array
            and update its <code>template</code>,
            then commit. GitHub forks the repo for you and opens a pull
            request automatically. You&apos;ll need to be signed in to a
            GitHub account.
          </>
        }
      >
        <p>
          For <strong>{promptTitle}</strong>. Describe how the prompt&apos;s wording should change.
        </p>

        <label>
          <span>Suggested text</span>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={4}
            placeholder="Rewrite the prompt as you'd like it to read…"
            aria-invalid={textInvalid || undefined}
          />
        </label>

        <label>
          <span>Why the change? <em>(optional)</em></span>
          <input value={why} onChange={(event) => setWhy(event.target.value)} placeholder="What does this improve?" />
        </label>

        <SubmitNotes copiedNotice={copiedNotice} />
        <IssueActions closeDialog={closeDialog} submitIssue={submitIssue} filled={filled} />
      </DialogShell>
    </>
  );
}

// The button above the prompts: propose a new prompt for the library.
export function SuggestNewPromptDialog() {
  const dialogRef = useRef(null);
  const [tab, setTab] = useState("issue");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [template, setTemplate] = useState("");
  const [why, setWhy] = useState("");
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [titleInvalid, setTitleInvalid] = useState(false);
  const [templateInvalid, setTemplateInvalid] = useState(false);

  const openDialog = () => dialogRef.current?.showModal();
  const closeDialog = () => dialogRef.current?.close();

  const filled = title.trim().length > 0 && template.trim().length > 0;

  const validateRequired = () => {
    const missingTitle = title.trim().length === 0;
    const missingTemplate = template.trim().length === 0;
    setTitleInvalid(missingTitle);
    setTemplateInvalid(missingTemplate);
    return !missingTitle && !missingTemplate;
  };

  const submitIssue = async () => {
    if (!validateRequired()) return;

    const body = [
      "### New prompt",
      "",
      `**Title:** ${title.trim()}`,
      `**Summary:** ${summary.trim() || "_Not given._"}`,
      "",
      "### Prompt text",
      "",
      "```",
      template.trim(),
      "```",
      "",
      "_Use the same working-folder placeholder as the other prompts (see the existing entries in the file)._",
      "",
      "### Why",
      "",
      why.trim() || "_Not given._",
      "",
      buildFooter("new prompt"),
    ].join("\n");

    await openIssue({ title: `Prompts: new prompt — ${title.trim() || "untitled"}`, body, setCopiedNotice });
  };

  return (
    <>
      <button type="button" className="prompt-action" onClick={openDialog}>
        <span aria-hidden="true">✎</span>
        Suggest a new prompt
      </button>

      <DialogShell
        dialogRef={dialogRef}
        heading="Suggest a new prompt"
        closeDialog={closeDialog}
        tab={tab}
        setTab={setTab}
        prTabCopy={
          <>
            Edit <code>{FILE_PATH}</code>{" "}
            directly on GitHub: add a new entry to the{" "}
            <code>PROMPTS</code>{" "}
            array following the existing pattern, then commit. GitHub forks
            the repo for you and opens a pull request automatically.
            You&apos;ll need to be signed in to a GitHub account.
          </>
        }
      >
        <p>Propose a new ready-made prompt for the library.</p>

        <label>
          <span>Title</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Test coverage" aria-invalid={titleInvalid || undefined} />
        </label>

        <label>
          <span>Summary</span>
          <input value={summary} onChange={(event) => setSummary(event.target.value)} placeholder="One line describing what the prompt does" />
        </label>

        <label>
          <span>
            Prompt text{" "}
            <em>(use <code>{"${folder}"}</code> where the working folder should go)</em>
          </span>
          <textarea
            className="suggest-mono"
            value={template}
            onChange={(event) => setTemplate(event.target.value)}
            rows={4}
            placeholder={"Look through `${folder}` and…"}
            aria-invalid={templateInvalid || undefined}
          />
        </label>

        <label>
          <span>Why <em>(optional)</em></span>
          <input value={why} onChange={(event) => setWhy(event.target.value)} placeholder="What does this add to the library?" />
        </label>

        <SubmitNotes copiedNotice={copiedNotice} />
        <IssueActions closeDialog={closeDialog} submitIssue={submitIssue} filled={filled} />
      </DialogShell>
    </>
  );
}
