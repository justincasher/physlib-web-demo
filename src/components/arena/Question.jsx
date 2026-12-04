// One question in the Goals list: its row, and under it, when open, the question in
// full with its discussion. A goal made from a GitHub issue opens as that issue instead
// (see IssueGoal.jsx).
import { useState } from "react";
import { GithubProfile, useArena } from "./ArenaFrame.jsx";
import IssueGoal, { Byline } from "./IssueGoal.jsx";
import { age, api, editable, formatDate, isGithubIssue, questionMeta, rank, revisionLabel, sourceURL } from "../../lib/arena.js";

// The up and down buttons with the score between them.
//   kind     "goal" or "direction" (a comment)
//   name     what is being voted on, for screen readers
//   onVote   called with 1 or -1 and whether that vote was already cast
export function VoteControls({ item, kind, name, onVote }) {
  const vote = item.vote ?? (item.voted ? 1 : 0);
  const button = (value, verb, symbol) => (
    <button type="button" aria-pressed={vote === value} aria-label={`${vote === value ? `Remove ${verb.toLowerCase()} from` : verb} ${name}`}
      title={kind === "direction" ? undefined : value === 1 ? "Express interest in this question" : "Lower interest in this question"}
      onClick={() => onVote(value, vote === value)}>
      <span aria-hidden="true">{symbol}</span>
    </button>
  );
  return (
    <div className="arena-vote" role="group" aria-label={`Vote on ${name}`}>
      {button(1, "Upvote", "▲")}
      <span aria-label={`${kind === "direction" ? "Score" : "Interest"} ${item.votes}`}>{item.votes}</span>
      {button(-1, "Downvote", "▼")}
    </div>
  );
}

// The earlier wordings of a question, read when the visitor opens the list of them.
function Revisions({ goal }) {
  const { request } = useArena();
  // null until opened, then "pending", "failed", or the revisions, newest first.
  const [revisions, setRevisions] = useState(null);
  const [chosen, setChosen] = useState(0);

  async function load(event) {
    if (!event.currentTarget.open || Array.isArray(revisions) || revisions === "pending") return;
    setRevisions("pending");
    try {
      const answer = await request(`${api("goals/revisions")}?${new URLSearchParams({ id: goal.id })}`);
      setRevisions(answer.revisions);
      setChosen(0);
    } catch {
      setRevisions("failed");
    }
  }

  const revision = Array.isArray(revisions) ? revisions[chosen] : null;
  return (
    <details className="arena-history" onToggle={load}>
      <summary>Edited · revision {goal.revision}</summary>
      {revisions === "pending" && <p>Loading revisions…</p>}
      {revisions === "failed" && <p>Revision history is unavailable. Reopen to retry.</p>}
      {revision && (
        <>
          <label>Revision{" "}
            <select value={chosen} onChange={(event) => setChosen(Number(event.target.value))}>
              {revisions.map((entry, index) => <option key={entry.revision} value={index}>{revisionLabel(entry, index)}</option>)}
            </select>
          </label>
          <p className="arena-revision">{[revision.title, revision.description, revision.evidence].filter(Boolean).join("\n\n")}</p>
        </>
      )}
    </details>
  );
}

// A question asked here, in full: what it asks, then the approaches people have
// suggested, each with its own votes. Whoever may edit the question can do so in place.
function Discussion({ goal, live, actions }) {
  const { canWrite } = useArena();
  // The question being edited: null, or { title, description, evidence, error }.
  const [edit, setEdit] = useState(null);
  // The comment being edited: null, or { id, text }.
  const [editing, setEditing] = useState(null);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const mayEdit = editable(goal, live);

  // Opens the question for editing, with a suggestion added to it if one is given.
  function startEdit(suggestion = "") {
    if (!mayEdit || !canWrite()) return;
    const saved = edit ?? { title: goal.title, description: goal.description, evidence: goal.evidence };
    const description = [saved.description, suggestion].filter(Boolean).join("\n\n");
    const fits = description.length <= 2500;
    setEdit({ ...saved, description: fits ? description : saved.description, error: fits ? "" : "Shorten the goal before adding this suggestion." });
  }

  async function saveEdit(event) {
    event.preventDefault();
    setSending(true);
    try {
      const { title, description, evidence } = edit;
      if (await actions.editGoal(goal, { title, description, evidence })) setEdit(null);
    } catch (error) {
      setEdit((current) => current && { ...current, error: error.message });
    } finally {
      setSending(false);
    }
  }

  async function post(event) {
    event.preventDefault();
    setSending(true);
    if (await actions.postComment(goal.id, comment)) setComment("");
    setSending(false);
  }

  async function saveComment(event) {
    event.preventDefault();
    setSending(true);
    if (await actions.editComment(editing.id, editing.text)) setEditing(null);
    setSending(false);
  }

  const field = (name) => ({ name, value: edit[name], onChange: (event) => setEdit({ ...edit, [name]: event.target.value }) });

  return (
    <div className="arena-details" id={`details-${goal.id}`}>
      <div className="arena-prompt">
        <h4>Question and assumptions</h4>
        <p>{goal.description || "Add the task scope."}</p>
        {goal.evidence && <p><strong>What would count as an answer?</strong> {goal.evidence}</p>}
      </div>
      {goal.revision > 1 && <Revisions key={goal.revision} goal={goal} />}
      <Byline goal={goal} submitter={goal.source_workspace ? null : goal.author_login} />

      <section className="arena-discussion" aria-label="Discussion and prompt editing">
        <div className="arena-discussion-head">
          {edit ? (
            <>
              <button type="button" className="arena-link" onClick={() => setEdit(null)}>Discussion</button>
              <h4>Edit question</h4>
            </>
          ) : (
            <>
              <h4>Approaches & discussion</h4>
              {mayEdit && <button type="button" className="arena-link" onClick={() => startEdit()}>Edit question</button>}
            </>
          )}
        </div>

        {edit ? (
          <form className="arena-form" onSubmit={saveEdit}>
            <label>Title <input {...field("title")} maxLength={160} required /></label>
            <label>Question and assumptions <textarea {...field("description")} maxLength={2500} rows={3} required /></label>
            <label>What would count as an answer? <textarea {...field("evidence")} maxLength={2500} rows={2} required={goal.queued} /></label>
            <p className="arena-form-note" role="status">{edit.error}</p>
            <div className="arena-form-actions">
              <button type="submit" className="arena-link" disabled={sending}>Save changes</button>
              <button type="button" className="arena-link arena-quiet" onClick={() => setEdit(null)}>Cancel</button>
            </div>
          </form>
        ) : (
          <>
            {goal.directions.length > 0 && (
              <ul className="arena-comments">
                {rank(goal.directions).map((direction) => (
                  <li key={direction.id} id={`comment-${direction.id}`}>
                    <VoteControls item={direction} kind="direction" name={direction.text}
                      onVote={(value, pressed) => actions.vote("direction", direction.id, value, pressed)} />
                    <div>
                      <div className="arena-comment-byline">
                        {direction.author_login ? <GithubProfile login={direction.author_login} /> : "Contributor"}
                        {direction.created_at && <time dateTime={direction.created_at}>{formatDate(direction.created_at)}</time>}
                        {direction.edited_at && <span>Edited</span>}
                      </div>
                      {editing?.id === direction.id ? (
                        <form className="arena-form" onSubmit={saveComment}>
                          <textarea rows={3} maxLength={1000} required aria-label="Edit comment" value={editing.text}
                            onChange={(event) => setEditing({ ...editing, text: event.target.value })} />
                          <div className="arena-form-actions">
                            <button type="submit" className="arena-link" disabled={sending}>Save</button>
                            <button type="button" className="arena-link arena-quiet" onClick={() => setEditing(null)}>Cancel</button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <p className="arena-comment-text">{direction.text}</p>
                          <div className="arena-comment-actions">
                            {mayEdit && <button type="button" className="arena-link" onClick={() => startEdit(direction.text)}>Incorporate in question</button>}
                            {direction.can_edit && (
                              <button type="button" className="arena-link" onClick={() => { if (canWrite()) setEditing({ id: direction.id, text: direction.text }); }}>Edit</button>
                            )}
                            {direction.can_delete && (
                              <button type="button" className="arena-link" aria-label="Delete comment" onClick={() => actions.deleteComment(direction.id)}>Delete</button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <form className="arena-form" onSubmit={post}>
              <textarea rows={2} maxLength={1000} required aria-label={`Comment or suggest an approach for ${goal.title}`}
                placeholder="Suggest an approach, question an assumption, or add a reference…"
                value={comment} onChange={(event) => setComment(event.target.value)} />
              <div className="arena-form-actions">
                <button type="submit" className="arena-link" disabled={sending}>Post comment</button>
              </div>
            </form>
          </>
        )}
      </section>
    </div>
  );
}

//   goal          one goal of the board
//   open          whether it is shown in full
//   live          what is known beyond the board (see lib/arena.js)
//   issueStatus   { pending, error } for the goal's GitHub issue, if it has been asked for
//   actions       what a visitor can do, from GoalsBoard
export default function Question({ goal, open, live, issueStatus, onToggle, actions }) {
  const meta = questionMeta(goal, live);
  const url = sourceURL(goal.source?.url);
  const sourceLabel = goal.issue_number ? `#${goal.issue_number}` : goal.source?.label;
  const summary = live.details[goal.source_id]?.issue.agent_prompt ?? goal.description;

  return (
    <li className="arena-question" id={`goal-${goal.id}`}>
      {/* A click anywhere on the row opens it, except on the things in it that act themselves. */}
      <div className="arena-row" onClick={(event) => { if (!event.target.closest("button, a, input, select, textarea, label")) onToggle(); }}>
        <div className="arena-row-vote">
          <VoteControls item={goal} kind="goal" name={goal.title} onVote={(value, pressed) => actions.vote("goal", goal.id, value, pressed)} />
          <span>interest</span>
        </div>
        <div className="arena-row-text">
          <h3><button type="button" aria-expanded={open} aria-controls={`details-${goal.id}`} onClick={onToggle}>{goal.title}</button></h3>
          {url && sourceLabel && <p className="arena-row-source"><a href={url}>{sourceLabel}</a></p>}
          {summary && !open && <p className="arena-row-summary">{summary}</p>}
          <p className="arena-row-meta">
            {meta.tags.map((tag) => <span key={tag}>{tag}</span>)}
            <span data-state={meta.state}>{meta.label}</span>
            {meta.comments && <span>{meta.comments}</span>}
            {meta.reporter && <span>by <GithubProfile login={meta.reporter} /></span>}
            {meta.updated && <time dateTime={meta.updated} title={formatDate(meta.updated)}>updated {age(meta.updated)}</time>}
          </p>
        </div>
      </div>
      {open && (isGithubIssue(goal.source_id)
        ? <IssueGoal goal={goal} live={live} status={issueStatus} actions={actions} />
        : <Discussion goal={goal} live={live} actions={actions} />)}
    </li>
  );
}
