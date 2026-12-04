// The Goals page: the list of physics questions with its search and filters, and under
// it "Add your agent" (IssuePicker.jsx). It keeps the board, read from the Arena's
// server, and sends every change a visitor makes to it.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useArena } from "./ArenaFrame.jsx";
import Question from "./Question.jsx";
import ProposalDialog from "./ProposalDialog.jsx";
import IssuePicker from "./IssuePicker.jsx";
import { useAgentConnect } from "./AgentConnect.jsx";
import { api, available, emptyLive, goalFromHash, questionFields, visibleQuestions, workersByGoal } from "./arena.js";

const listViews = [["all", "All questions"], ["discussion", "Needs discussion"]];

// Puts the goal that is open, or none, in the address as a new history entry.
function pushGoal(id) {
  const url = new URL(location.href);
  url.hash = id ? `#goal-${id}` : "";
  history.pushState(null, "", url);
}

export default function GoalsBoard() {
  const { access, request, announce, canWrite, session } = useArena();
  // The board: null while it is being read.
  const [goals, setGoals] = useState(null);
  const [failed, setFailed] = useState(false);
  // What api/workers says: connected agents, and what GitHub shows of the issues. Its
  // details are replaced by the ones below.
  const [feed, setFeed] = useState(emptyLive);
  // GitHub issues read in full, by source id, and whether each is being read or failed.
  const [details, setDetails] = useState({});
  const [issueStatus, setIssueStatus] = useState({});
  const [open, setOpen] = useState(() => goalFromHash(location.hash));
  const [field, setField] = useState("");
  const [query, setQuery] = useState("");
  const [view, setView] = useState("all");
  // The "Ask a physics question" dialog: null when closed, else { followUp }.
  const [draft, setDraft] = useState(null);
  const busy = useRef(false);
  const list = useRef(null);
  const goalsNow = useRef(goals);
  goalsNow.current = goals;
  const issueReads = useRef({});

  const loadGoals = useCallback(async () => {
    setFailed(false);
    try {
      setGoals((await request(api("board"))).goals);
    } catch {
      setFailed(true);
    }
  }, [request]);
  // Read again after signing out: what a visitor may edit depends on who they are.
  useEffect(() => { loadGoals(); }, [loadGoals, session]);

  // A link such as /arena/goals#goal-abc opens that goal, once the board has arrived.
  const arrived = useRef(false);
  useEffect(() => {
    if (!goals || arrived.current) return;
    arrived.current = true;
    if (open) document.getElementById(`goal-${open}`)?.scrollIntoView();
  }, [goals, open]);
  useEffect(() => {
    const follow = () => {
      const id = goalFromHash(location.hash);
      setOpen(id);
      if (id) {
        setField("");
        setView("all");
        setQuery("");
      }
    };
    window.addEventListener("hashchange", follow);
    window.addEventListener("popstate", follow);
    return () => {
      window.removeEventListener("hashchange", follow);
      window.removeEventListener("popstate", follow);
    };
  }, []);

  // The agents are read every eight seconds while the page is in view.
  useEffect(() => {
    let pending = false;
    let stopped = false;
    const refresh = async () => {
      if (pending) return;
      pending = true;
      let result = null;
      try {
        result = await request(api("workers"));
      } catch {
        // Keep what was last known; nothing can be claimed until the next good answer.
      } finally {
        pending = false;
      }
      if (stopped) return;
      setFeed((current) => (result ? {
        workers: workersByGoal(result.workers ?? []),
        assigned: Array.isArray(result.github_assigned) ? result.github_assigned : current.assigned,
        sources: result.github_sources ?? current.sources,
        ready: true,
      } : { ...current, ready: false }));
    };
    const whenVisible = () => { if (!document.hidden) refresh(); };
    refresh();
    const timer = setInterval(whenVisible, 8_000);
    document.addEventListener("visibilitychange", whenVisible);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", whenVisible);
    };
  }, [request]);

  // The board is read again every thirty seconds, but never under someone who is typing.
  useEffect(() => {
    const inUse = () => document.hidden || busy.current || list.current?.contains(document.activeElement);
    const timer = setInterval(async () => {
      if (inUse()) return;
      const current = goalsNow.current;
      try {
        const board = await request(api("board"));
        if (inUse() || current !== goalsNow.current || JSON.stringify(current) === JSON.stringify(board.goals)) return;
        setGoals(board.goals);
      } catch {
        // Keep the last board visible until the next successful refresh.
      }
    }, 30_000);
    return () => clearInterval(timer);
  }, [request]);

  const live = useMemo(() => ({ ...feed, details }), [feed, details]);

  // Sends one change and takes the board the server answers with. Gives null when the
  // visitor has to sign in first or another change is still on its way.
  const save = useCallback(async (name, payload) => {
    if (busy.current || !canWrite()) return null;
    busy.current = true;
    try {
      const board = await request(api(name), payload);
      setGoals(board.goals);
      return board;
    } finally {
      busy.current = false;
    }
  }, [canWrite, request]);

  // The same, for changes whose only feedback is a short message.
  const change = useCallback(async (name, payload, done) => {
    try {
      const board = await save(name, payload);
      if (board) announce(done);
      return board;
    } catch (error) {
      announce(error.message);
      return null;
    }
  }, [save, announce]);

  const loadIssue = useCallback(async (id, page = 1, force = false) => {
    const read = issueReads.current[id] ??= { pending: false, turn: 0 };
    if (read.pending && !force) return;
    const turn = ++read.turn;
    read.pending = true;
    setIssueStatus((current) => ({ ...current, [id]: { pending: true, error: "" } }));
    try {
      const payload = await request(`${api("issue-detail")}?${new URLSearchParams({ id, page })}`);
      if (turn !== read.turn) return;
      setDetails((current) => {
        // A later page of comments is added to the ones already read.
        if (page > 1 && current[id]) {
          const comments = new Map(current[id].comments.map((item) => [item.id, item]));
          for (const item of payload.comments) comments.set(item.id, item);
          payload.comments = Array.from(comments.values());
        }
        return { ...current, [id]: payload };
      });
      setIssueStatus((current) => ({ ...current, [id]: { pending: false, error: "" } }));
    } catch (error) {
      if (turn === read.turn) setIssueStatus((current) => ({ ...current, [id]: { pending: false, error: error.message } }));
    } finally {
      if (turn === read.turn) read.pending = false;
    }
  }, [request]);

  const { connect, copyInstructions, dialog: workerDialog } = useAgentConnect();

  const actions = useMemo(() => ({
    vote(kind, id, direction, pressed) {
      const value = pressed ? 0 : direction;
      return change("vote", { kind, id, value }, `${direction === 1 ? "Upvote" : "Downvote"} ${value ? "recorded" : "removed"}.`);
    },
    async postComment(goalId, text) {
      const board = await change("directions", { text, goal_id: goalId }, "Comment posted.");
      // The question now has an answer, so it would drop out of "Needs discussion".
      if (board) setView("all");
      return board;
    },
    editComment: (id, text) => change("directions/edit", { id, text }, "Comment updated."),
    deleteComment: (id) => (window.confirm("Delete this comment?") ? change("directions/delete", { id }, "Comment deleted.") : null),
    // Throws the server's objection, for the form to show.
    async editGoal(goal, fields) {
      const board = await save("goals/edit", { ...fields, id: goal.id, category: goal.category, revision: goal.revision, queued: goal.queued });
      if (board) announce("Goal updated.");
      return board;
    },
    loadIssue,
    followUp: (sourceId, comment) => setDraft({ followUp: { sourceId, comment } }),
    // A goal nobody has taken is claimed for the visitor's agent; any other is only described.
    copyGoal: (goal) => (available(goal, live) && access.allowed ? connect(goal) : copyInstructions(goal)),
  }), [change, save, announce, loadIssue, connect, copyInstructions, live, access.allowed]);

  function toggle(id) {
    const next = open === id ? null : id;
    setOpen(next);
    pushGoal(next);
  }

  // Posts a new question, then opens it in the full list.
  async function propose(fields) {
    const board = await save("goals", { ...fields, queued: false });
    if (!board) return;
    setOpen(board.created);
    setField("");
    setView("all");
    setQuery("");
    setDraft(null);
    pushGoal(board.created);
    announce("Question posted for discussion.");
  }

  const fields = useMemo(() => questionFields(goals ?? []), [goals]);
  const shown = useMemo(() => visibleQuestions(goals ?? [], { open, field, query, view }), [goals, open, field, query, view]);
  // Narrowing the list closes whatever was open.
  const narrow = (set) => (value) => { set(value); setOpen(null); };

  return (
    <div className="arena-goals">
      <div className="arena-board">
        <div className="arena-tools">
          <form role="search" aria-label="Search physics questions" onSubmit={(event) => event.preventDefault()}>
            <input type="search" maxLength={200} aria-label="Search questions and approaches" placeholder="Search questions and approaches"
              value={query} onChange={(event) => narrow(setQuery)(event.target.value)} />
          </form>
          <button type="button" className="button button-primary" onClick={() => { if (canWrite()) setDraft({ followUp: null }); }}>Ask a question</button>
        </div>
        {fields.length > 0 && (
          <div className="arena-choices" role="group" aria-label="Physics fields">
            {["", ...fields].map((name) => (
              <button key={name} type="button" aria-pressed={name === field} onClick={() => narrow(setField)(name)}>{name || "All fields"}</button>
            ))}
          </div>
        )}

        <div className="arena-list-head">
          <h2>Questions</h2>
          <div className="arena-choices" role="group" aria-label="Goal list view">
            {listViews.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={key === view} onClick={() => narrow(setView)(key)}>{label}</button>
            ))}
          </div>
        </div>
        {goals && !failed && <p className="arena-status" role="status">{shown.status}</p>}
        <section ref={list} aria-label="Goal list" aria-busy={goals === null && !failed}>
          {failed ? (
            <p className="arena-status">Goals could not load. <button type="button" className="arena-link" onClick={loadGoals}>Try again</button></p>
          ) : goals === null ? (
            <p className="arena-status">Loading goals…</p>
          ) : shown.questions.length === 0 ? (
            <p className="arena-empty">{shown.empty}</p>
          ) : (
            <ul className="arena-questions">
              {shown.questions.map((goal) => (
                <Question key={goal.id} goal={goal} open={goal.id === open} live={live} issueStatus={issueStatus[goal.source_id]}
                  onToggle={() => toggle(goal.id)} actions={actions} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <IssuePicker />

      <ProposalDialog draft={draft} goals={goals ?? []} onClose={() => setDraft(null)} onPropose={propose} />
      {workerDialog}
    </div>
  );
}
