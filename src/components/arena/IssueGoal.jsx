// A goal made from a GitHub issue, in full: the prompt an agent is given for it, and
// the issue itself with its comments and edits. Signed-in visitors can edit the prompt
// and comment from here; what they write is published on GitHub.
import { useEffect, useState } from "react";
import DOMPurify from "dompurify";
import { GithubProfile, useArena } from "./ArenaFrame.jsx";
import { api, formatDate, githubIssueURL, sourceURL } from "../../lib/arena.js";
import { isPatch, issueBodyMarkdown, issueMarkdown } from "../../lib/arenaMarkdown.js";

// Who submitted a goal and who upvoted it.
//   submitter   a GitHub login, or null when it is not known
export function Byline({ goal, submitter }) {
  const voters = goal.upvoters ?? [];
  const votes = voters.length || goal.upvotes > 0;
  if (!submitter && !votes) return null;
  return (
    <div className="arena-byline">
      {submitter && <div><span>Submitter</span><GithubProfile login={submitter} /></div>}
      {votes && (
        <div>
          <span>Upvotes</span>
          {voters.length ? voters.map((login) => <GithubProfile key={login} login={login} avatarOnly={voters.length > 1} />) : <span>{goal.upvotes}</span>}
        </div>
      )}
    </div>
  );
}

// Text from GitHub, set as the little Markdown the Arena understands.
function Markdown({ html }) {
  return <div className="arena-markdown" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }} />;
}

const Time = ({ value }) => <time dateTime={value}>{formatDate(value)}</time>;

// The earlier versions of one comment.
function CommentHistory({ history }) {
  if (history?.state !== "available" || !history.edits?.length) return null;
  return (
    <details className="arena-history">
      <summary>Edited</summary>
      {history.edits.map((edit) => (
        <details key={edit.id}>
          <summary>{edit.editor_login || "GitHub contributor"} · {formatDate(edit.edited_at)}</summary>
          {edit.diff ? <pre>{edit.diff}</pre> : <p>GitHub did not return this revision’s changes.</p>}
        </details>
      ))}
      {history.has_more && <p>See the issue on GitHub for earlier revisions.</p>}
    </details>
  );
}

function CurrentIssue({ issue }) {
  return (
    <div className="arena-issue-text">
      <h4>{issue.title}</h4>
      {issue.body ? <Markdown html={issueBodyMarkdown(issue.body)} /> : <p>This issue has no description.</p>}
    </div>
  );
}

// The issue as it stands, then each earlier edit GitHub still has. One is open at a time.
function IssueRevisions({ issue, id }) {
  const history = issue.history;
  const edits = history.state === "available" ? history.edits : [];
  const latest = edits[0]?.diff === issue.body ? edits[0] : null;
  const group = `issue-revision-${id}`;
  return (
    <div className="arena-revisions">
      <details name={group} open>
        <summary><strong>Current GitHub issue</strong>{latest && <Time value={latest.edited_at} />}</summary>
        <CurrentIssue issue={issue} />
      </details>
      {edits.slice(latest ? 1 : 0).map((edit) => (
        <details key={edit.id} name={group}>
          <summary><span>{edit.editor_login || "GitHub contributor"}</span><Time value={edit.edited_at} /></summary>
          <div className="arena-issue-text">
            {!edit.diff ? <p>GitHub did not return text for this revision.</p>
              : isPatch(edit.diff) ? <pre>{edit.diff}</pre> : <Markdown html={issueBodyMarkdown(edit.diff)} />}
          </div>
        </details>
      ))}
      {(history.has_more || history.state !== "available") && <p><a href={sourceURL(issue.url)}>View history on GitHub</a></p>}
    </div>
  );
}

//   goal      a goal whose source is a GitHub issue
//   live      what is known beyond the board (see lib/arena.js); live.details holds the issue once read
//   status    { pending, error } for reading the issue
//   actions   from GoalsBoard: loadIssue, followUp, copyGoal
export default function IssueGoal({ goal, live, status, actions }) {
  const { access, request, announce, askForAccess } = useArena();
  const id = goal.source_id;
  const payload = live.details[id];
  const issue = payload?.issue;
  const pending = Boolean(status?.pending);
  const error = status?.error ?? "";

  // Which part of the issue is shown under the prompt: null, "issue", "comment" or "edit".
  const [view, setView] = useState(null);
  // What is being written: null, "edit" (the prompt) or "edit-comment".
  const [mode, setMode] = useState(null);
  const [discussing, setDiscussing] = useState(false);
  // The text being edited, and what it was when editing began.
  const [body, setBody] = useState(undefined);
  const [baseline, setBaseline] = useState(null);
  // Unsent comments, on the issue and on the prompt.
  const [drafts, setDrafts] = useState({ issue: "", prompt: "" });
  const [feedback, setFeedback] = useState("");
  const [sending, setSending] = useState(false);

  // The issue is read as soon as the goal is opened.
  useEffect(() => {
    if (!payload && !pending && !error) actions.loadIssue(id);
    // Only on opening: a failed read is tried again when the visitor asks for the issue.
  }, [id]);
  const need = (wanted) => { if (wanted && !payload && !pending) actions.loadIssue(id); };

  const editingPrompt = mode === "edit";
  const issueView = editingPrompt ? null : view;
  const promptDiscussion = !editingPrompt && discussing;
  const showComments = issueView === "comment" || promptDiscussion;
  const target = promptDiscussion ? "prompt" : "issue";
  const writing = mode ?? (showComments ? "comment" : null);
  const prompt = issue?.agent_prompt ?? goal.description;
  const revisions = issue?.prompt_revisions ?? [];
  const issueURL = githubIssueURL(id);

  function toggleEditor(next, comment) {
    const chosen = mode === next ? null : next;
    setMode(chosen);
    setBody(undefined);
    setFeedback("");
    setBaseline(chosen === "edit" ? issue : chosen === "edit-comment" ? comment : null);
    need(chosen && access.issue_writes);
  }

  function toggleDiscussion() {
    setDiscussing(!discussing);
    setView(null);
    setMode(null);
    need(!discussing);
  }

  // Choosing the part already shown goes back to the issue itself; choosing the issue again closes it.
  function show(chosen) {
    const next = view === chosen ? (chosen === "issue" ? null : "issue") : chosen;
    setView(next);
    setDiscussing(false);
    setMode(null);
    need(next);
  }

  async function removeComment(comment) {
    if (!window.confirm("Delete your comment from GitHub?")) return;
    try {
      await request(api("issue-write"), { action: "delete-comment", source_id: id, comment_id: comment.id });
      await actions.loadIssue(id, 1, true);
      announce("Comment deleted from GitHub.");
    } catch (failure) {
      announce(failure.message);
    }
  }

  const draft = drafts[target];
  const value = writing === "comment" ? draft : body ?? (editingPrompt ? prompt : baseline?.prompt_text ?? baseline?.body) ?? "";
  const write = (text) => (writing === "comment" ? setDrafts({ ...drafts, [target]: text }) : setBody(text));

  async function submit(event) {
    event.preventDefault();
    if (!access.issue_write_session || !issue) return;
    const expected = baseline ?? issue;
    setSending(true);
    setFeedback("");
    try {
      await request(api("issue-write"), {
        body: value, action: writing === "edit" ? "edit-prompt" : writing, source_id: id,
        ...(writing === "edit" ? { expected_body: expected.body } : {}),
        ...(writing === "comment" ? { target } : {}),
        ...(writing === "edit-comment" ? { comment_id: expected.id, expected_body: expected.body } : {}),
      });
      setMode(null);
      setBody(undefined);
      setBaseline(null);
      if (writing === "comment") setDrafts({ ...drafts, [target]: "" });
      if (writing === "edit") setView(null);
      await actions.loadIssue(id, 1, true);
      announce(writing === "edit" ? "Prompt updated on GitHub." : writing === "edit-comment" ? "Comment updated on GitHub." : "Comment posted on GitHub.");
    } catch (failure) {
      setFeedback(failure.message);
    } finally {
      setSending(false);
    }
  }

  const form = writing && (
    <form className="arena-form" onSubmit={submit}>
      <label>
        {editingPrompt ? "Agent prompt" : writing === "edit-comment" ? "Edit comment" : promptDiscussion ? "Comment on the prompt" : "Add a comment"}
        <textarea rows={3} required maxLength={65536} value={value} onChange={(event) => write(event.target.value)} />
      </label>
      <p className="arena-form-note" role="status">{feedback}</p>
      <div className="arena-form-actions">
        {!access.issue_writes && <span className="arena-form-note">Publishing is unavailable in this preview.</span>}
        {access.issue_writes && !access.issue_write_session ? (
          <button type="button" className="arena-link" onClick={askForAccess}>Sign in with GitHub</button>
        ) : (
          <button type="submit" className="arena-link" disabled={!access.issue_write_session || !issue || pending || sending}>
            {editingPrompt ? "Save prompt" : writing === "comment" ? "Post comment" : "Save comment"}
          </button>
        )}
        {writing !== "comment" && <button type="button" className="arena-link arena-quiet" onClick={() => toggleEditor(null)}>Cancel</button>}
      </div>
    </form>
  );

  const fallback = (label) => <p><a href={issueURL}>{label}</a></p>;
  const comments = (payload?.comments ?? []).filter((comment) => !promptDiscussion || comment.prompt_text != null);
  const mine = (comment) => access.issue_write_session && comment.author_login?.toLowerCase() === access.user?.login?.toLowerCase();
  const discussion = showComments && (
    <>
      {error && fallback("View discussion on GitHub")}
      {issue && !comments.length && !payload.next_page && <p>{promptDiscussion ? "No prompt comments yet." : "No comments yet."}</p>}
      {comments.length > 0 && (
        <ul className="arena-thread">
          {comments.map((comment) => (
            <li key={comment.id}>
              <div className="arena-comment-byline">
                {comment.author_login ? <GithubProfile login={comment.author_login} /> : "GitHub contributor"}
                {!promptDiscussion && comment.prompt_text != null && <span>On prompt</span>}
                {comment.created_at && <a href={sourceURL(comment.url)} title="Comment on GitHub"><Time value={comment.created_at} /></a>}
                {mine(comment) && (
                  <>
                    <button type="button" className="arena-link" onClick={() => toggleEditor("edit-comment", comment)}>Edit</button>
                    <button type="button" className="arena-link" onClick={() => removeComment(comment)}>Delete</button>
                  </>
                )}
                {comment.url && <button type="button" className="arena-link" onClick={() => actions.followUp(id, comment)}>Draft issue</button>}
              </div>
              <Markdown html={issueMarkdown(comment.prompt_text ?? comment.body)} />
              <CommentHistory history={comment.history} />
            </li>
          ))}
        </ul>
      )}
      {payload?.next_page && (
        <p><button type="button" className="arena-link" onClick={() => actions.loadIssue(id, payload.next_page)}>Load more comments</button></p>
      )}
      {form}
    </>
  );

  const count = (tally) => (Number.isInteger(tally) ? ` ${tally}` : "");

  return (
    <div className="arena-details" id={`details-${goal.id}`}>
      {!editingPrompt && <Byline goal={goal} submitter={live.sources[id]?.reporter ?? null} />}

      <div className="arena-prompt">
        {editingPrompt ? form : (
          <>
            <div className="arena-discussion-head">
              <h4>Agent prompt</h4>
              <div className="arena-comment-actions" role="group" aria-label="Prompt actions">
                <button type="button" className="arena-link" onClick={() => toggleEditor("edit")}>{prompt ? "Edit prompt" : "Add agent prompt"}</button>
                <button type="button" className="arena-link" aria-expanded={promptDiscussion} onClick={toggleDiscussion}>Discuss prompt</button>
              </div>
            </div>
            {prompt && <p>{prompt}</p>}
            <div className="arena-issue-views" role="group" aria-label="GitHub issue">
              <p>Read the <button type="button" className="arena-link" aria-expanded={issueView === "issue"} onClick={() => show("issue")}>full GitHub issue</button> before starting.</p>
              {issueView && (
                <>
                  <button type="button" className="arena-link" aria-expanded={issueView === "comment"} onClick={() => show("comment")}>
                    Comments{count(issue?.comment_count ?? live.sources[id]?.comments)}
                  </button>
                  <button type="button" className="arena-link" aria-expanded={issueView === "edit"} onClick={() => show("edit")}>
                    Edits{count(issue?.history?.count)}
                  </button>
                </>
              )}
            </div>
            {revisions.length > 0 && (
              <details className="arena-history">
                <summary>Prompt history</summary>
                <ol>
                  {revisions.map((revision) => (
                    <li key={revision.id}>
                      <Time value={revision.edited_at} />
                      {revision.editor_login && <span> {revision.editor_login}</span>}
                      {revision.prompt === null ? <p>Prompt removed.</p> : <Markdown html={issueMarkdown(revision.prompt)} />}
                    </li>
                  ))}
                </ol>
              </details>
            )}
            {promptDiscussion && <section className="arena-issue" aria-label="Prompt discussion">{discussion}</section>}
          </>
        )}
      </div>

      {goal.queued && (
        <div className="arena-comment-actions">
          <button type="button" className="arena-link" onClick={() => actions.copyGoal(goal)}>Copy for your agent</button>
        </div>
      )}

      {issueView && (
        <section className="arena-issue" aria-label="GitHub issue details">
          {issueView === "issue" && (issue ? <CurrentIssue issue={issue} /> : pending ? null : fallback("View issue on GitHub"))}
          {issueView === "edit" && (
            <>
              {error && fallback("View issue on GitHub")}
              {issue && <IssueRevisions issue={issue} id={id} />}
            </>
          )}
          {issueView === "comment" && !promptDiscussion && discussion}
        </section>
      )}
    </div>
  );
}
