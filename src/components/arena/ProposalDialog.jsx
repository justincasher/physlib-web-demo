// The dialog for asking a physics question. The same form drafts a follow-up GitHub
// issue from a comment on one, which is published on GitHub rather than on the board.
import { useEffect, useRef, useState } from "react";
import { ArenaDialog, useArena } from "./ArenaFrame.jsx";
import { api, followUpBody, questionCategories, sourceURL } from "../../lib/arena.js";

const blank = { title: "", category: "", description: "", evidence: "" };

//   draft       null when closed; else { followUp }, where followUp is null for a new
//               question or { sourceId, comment } for an issue drafted from that comment
//   goals       the board, to find the field of the goal a follow-up comes from
//   onPropose   posts a new question; throws the server's objection
export default function ProposalDialog({ draft, goals, onClose, onPropose }) {
  const { access, request, announce, askForAccess } = useArena();
  const followUp = draft?.followUp ?? null;
  const [fields, setFields] = useState(blank);
  // What happened: null, a sentence, or { created } once a follow-up issue exists.
  const [status, setStatus] = useState(null);
  const [sending, setSending] = useState(false);
  const draftNow = useRef(draft);
  draftNow.current = draft;

  // Each time the dialog opens it starts empty, or from the comment it follows up.
  useEffect(() => {
    if (!draft) return;
    setSending(false);
    if (!followUp) {
      setFields(blank);
      setStatus(null);
      return;
    }
    const field = goals.find((entry) => entry.source_id === followUp.sourceId)?.category;
    const text = (followUp.comment.prompt_text ?? followUp.comment.body).trim();
    setFields({ ...blank, category: questionCategories.includes(field) ? field : "", description: text.length <= 2500 ? text : "" });
    setStatus(access.issue_writes ? null : "Publishing is unavailable in this preview.");
    // Only when it opens: the board refreshing behind it must not empty the form.
  }, [draft]);

  const set = (name) => (event) => setFields({ ...fields, [name]: event.target.value });

  async function createIssue() {
    if (!access.issue_writes) return;
    if (!access.issue_write_session) return askForAccess();
    const started = draft;
    setSending(true);
    setStatus(null);
    try {
      const created = await request(api("issue-write"), {
        action: "create-follow-up", source_id: followUp.sourceId, comment_id: followUp.comment.id,
        title: fields.title, body: followUpBody(fields),
      });
      // If the dialog was closed meanwhile, say so on the page instead. Otherwise the
      // button stays off: sending again would make a second issue.
      if (draftNow.current !== started) announce(`GitHub issue #${created.number} created.`);
      else setStatus({ created });
    } catch (error) {
      if (draftNow.current !== started) return announce(error.message);
      setStatus(error.message);
      setSending(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (followUp) return createIssue();
    setSending(true);
    try {
      await onPropose(fields);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <ArenaDialog open={Boolean(draft)} onClose={onClose} heading={followUp ? "Draft a follow-up issue" : "Ask a physics question"} closeLabel="Close question draft">
      {followUp && <p><a href={sourceURL(followUp.comment.url)}>Comment on #{followUp.sourceId.split("-").at(-1)}</a></p>}
      <form className="arena-form" onSubmit={submit}>
        <label>Physics question <input name="title" maxLength={160} required autoFocus value={fields.title} onChange={set("title")} /></label>
        <label>Field{" "}
          <select name="category" required value={fields.category} onChange={set("category")}>
            <option value="">Select a field</option>
            {questionCategories.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <fieldset>
          <legend>Context and evidence</legend>
          <label>Question, context and assumptions{" "}
            <textarea name="description" maxLength={2500} rows={3} required value={fields.description} onChange={set("description")}
              placeholder="State what you want to establish, what is assumed, and any relevant sources." />
          </label>
          <label>What would count as an answer?{" "}
            <textarea name="evidence" maxLength={2500} rows={3} value={fields.evidence} onChange={set("evidence")}
              placeholder="Describe a derivation, construction, counterexample, or other evidence that would address the question." />
          </label>
        </fieldset>
        <div className="arena-dialog-actions">
          <button className="button button-primary" type="submit" disabled={sending || Boolean(followUp && !access.issue_writes)}>
            {!followUp ? "Post question" : access.issue_writes && !access.issue_write_session ? "Sign in with GitHub" : "Create GitHub issue"}
          </button>
        </div>
        {status && (
          <p className="arena-form-note" role="status">
            {status.created
              ? <>Issue created. <a href={sourceURL(status.created.url)}>View issue #{status.created.number}</a></>
              : status}
          </p>
        )}
      </form>
    </ArenaDialog>
  );
}
