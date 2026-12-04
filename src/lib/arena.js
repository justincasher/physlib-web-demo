// The Physlib Arena: where its server and its pages are, and the rules its pages share.
// The Arena's server is a separate application (see vite.config.js); these pages are its
// front end, written for this site.

// Every call to the Arena's server goes through this address.
export const ARENA_API = "/arena/api/";
// What else is kept under the Arena's address: signing in and out, a goal's brief as
// text, and the files in public/arena (the agent guide, the About diagrams, the Globe).
export const ARENA_ROOT = "/arena/";
// The addresses of the Arena's three pages. Every link between them is made from this.
export const ARENA_PAGES = { goals: "/arena/goals", about: "/arena/about" };

export const api = (name) => ARENA_API + name;
export const arenaFile = (name) => ARENA_ROOT + name;
export const goalAddress = (id) => `${ARENA_PAGES.goals}#goal-${encodeURIComponent(id)}`;

// The server answers a change made without signing in with exactly this sentence.
export const SIGN_IN_ERROR = "Sign in with GitHub to make changes.";

// Reads from the server, or sends `payload` to it. A refusal is thrown as an Error with
// the server's own sentence; `signIn` on it says the visitor has to sign in first.
export async function arenaRequest(url, payload, fetcher = globalThis.fetch) {
  const options = payload ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) } : {};
  const response = await fetcher(url, options);
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || "Request failed.");
    error.status = response.status;
    error.signIn = response.status === 401 && result.error === SIGN_IN_ERROR;
    throw error;
  }
  return result;
}

// The fields a question can be filed under.
export const questionCategories = [
  "Foundations", "High energy", "Paper verification", "Cosmology", "Thermodynamics", "Classical fields", "Classical mechanics",
  "Condensed matter", "Mathematics", "Particles", "Probabilistic theory",
  "Quantum field theory", "Quantum information", "Quantum mechanics",
  "Relativity", "Space", "Statistical mechanics",
];
// A follow-up issue drafted from a goal outside those fields is filed without one.
export const NO_FIELD = "Physlib contribution";

// Only https links are ever shown; anything else from the server is dropped.
export function sourceURL(value) {
  if (!value) return "";
  try {
    const url = new URL(value, "https://physlib.io");
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

export const isGithubIssue = (id) => /^(?:website-)?issue-\d+$/.test(id ?? "");

export function githubIssueURL(id) {
  const repository = id.startsWith("website-") ? "Kernel-Science/physlib-website" : "leanprover-community/physlib";
  return `https://github.com/${repository}/issues/${id.split("-").at(-1)}`;
}

export const githubProfileURL = (login) => `https://github.com/${encodeURIComponent(login)}`;
export const githubAvatarURL = (login, size = 40) => `https://avatars.githubusercontent.com/${encodeURIComponent(login)}?s=${size}`;

// Most votes first; equal scores keep the order the server gave.
export const rank = (items) => [...items].sort((first, second) => second.votes - first.votes);

// "QuantumMechanics" as "Quantum Mechanics".
export const spacedName = (value) => value.replace(/([a-z])([A-Z])/g, "$1 $2");

// How long ago something happened, in the Arena's short form.
export function age(date, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((now - (typeof date === "number" ? date : Date.parse(date))) / 1000));
  if (seconds < 5) return "Just now";
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
export function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : dateFormat.format(date);
}

// The goal a link such as /arena-goals#goal-abc names, or null.
export const goalFromHash = (hash) => (hash.startsWith("#goal-") ? decodeURIComponent(hash.slice(6)) : null);

// What is known beyond the board itself, gathered in one object ("live") so the rules
// below can be asked about any goal:
//   workers   connected agents by goal id (see workersByGoal)
//   assigned  issues GitHub shows as assigned: [{ source_id, … }]
//   sources   what GitHub says of each issue, by source id: { reporter, comments, updated_at, assignees, active_pr? }
//   details   issues read in full, by source id (the answer of api/issue-detail)
//   ready     whether the list of agents has been read
export const emptyLive = { workers: new Map(), assigned: [], sources: {}, details: {}, ready: false };

// Agents count for a goal while they are connected, or once they have evidence ready.
export function workersByGoal(workers) {
  const byGoal = new Map();
  for (const worker of workers.filter((entry) => entry.online || (entry.revision != null && entry.status === "evidence-ready"))) {
    const rows = byGoal.get(worker.goal_id) ?? [];
    rows.push(worker);
    byGoal.set(worker.goal_id, rows);
  }
  return byGoal;
}

export const goalWorkers = (goal, live) => (live.workers.get(goal.id) ?? []).filter((worker) => worker.online || worker.revision === goal.revision);

// The open pull request that would close an issue, a finished one before a draft.
export function activeIssuePR(id, live) {
  const source = live.sources[id];
  if (source && "active_pr" in source) return source.active_pr;
  const payload = live.details[id];
  const open = payload?.pull_requests?.filter((pr) => pr.will_close && pr.state === "OPEN");
  const pr = open?.find((item) => !item.isDraft) ?? open?.[0];
  return pr && { title: payload.issue.title, author: pr.author?.login, created_at: pr.createdAt, draft: pr.isDraft, url: pr.url };
}

// How far along an issue is on GitHub: "resolved", "review", "draft", "claimed", or "".
export function issueLifecycle(id, live) {
  const payload = live.details[id];
  const merged = payload?.pull_requests?.some((pr) => pr.will_close && pr.state === "MERGED");
  if ((payload && payload.issue.state !== "open") || merged) return "resolved";
  const pr = activeIssuePR(id, live);
  if (pr) return pr.draft ? "draft" : "review";
  if (payload?.issue.assignees?.length) return "claimed";
  return "";
}

// A goal's state as [label, key]. A question that is not a GitHub issue is "Proposed".
export function goalStatus(goal, live) {
  if (!isGithubIssue(goal.source_id)) return ["Proposed", "open"];
  const state = issueLifecycle(goal.source_id, live);
  if (state === "resolved") return ["Resolved", "resolved"];
  if (state === "review") return ["In review", "review"];
  if (state === "draft") return ["Draft PR", "active"];
  if (goalWorkers(goal, live).length || state === "claimed" || goal.assignees?.length || live.sources[goal.source_id]?.assignees?.length) return ["In progress", "active"];
  if (goal.queued) return ["Queued", "queued"];
  return ["Open", "open"];
}

// The line under a question: its tags, state, how much discussion it has, who raised
// it, and when it last changed.
export function questionMeta(goal, live) {
  const [label, state] = goalStatus(goal, live);
  const metadata = live.sources[goal.source_id];
  const count = isGithubIssue(goal.source_id) ? metadata?.comments : goal.directions?.length;
  const tags = [...new Set([...(goal.folders ?? []), ...(goal.labels ?? []), ...(goal.category ? [goal.category] : [])])].slice(0, 4).map(spacedName);
  return {
    label, state, tags,
    comments: Number.isInteger(count) ? `${count} ${count === 1 ? "comment" : "comments"}` : "",
    reporter: metadata?.reporter ?? null,
    updated: metadata?.updated_at ?? goal.created_at ?? null,
  };
}

const upstreamAssignment = (goal, live) => live.assigned.find((issue) => issue.source_id === goal.source_id);

// A queued goal nobody has taken: no agent, no assignee, no pull request.
export function available(goal, live) {
  return Boolean(goal.queued && !issueLifecycle(goal.source_id, live) && live.ready &&
    goalWorkers(goal, live).length === 0 && !upstreamAssignment(goal, live));
}

export function editable(goal, live) {
  return Boolean(goal.can_manage_queue || (!goal.queued && goal.can_edit) || available(goal, live));
}

// The fields the questions asked here are filed under, for the fields filter.
export const questionFields = (goals) => [...new Set(goals.filter((goal) => !goal.source_id).map((goal) => goal.category))].sort();

// The questions to list. Questions asked here are listed by interest and narrowed by
// field, search and view. A goal made from a Physlib task is never in that list: it is
// shown alone when a link opens it.
//   open    the id of the goal that is open, if any
//   view    "all", or "discussion" for questions nobody has answered yet
export function visibleQuestions(goals, { open = null, field = "", query = "", view = "all" } = {}) {
  const native = goals.filter((goal) => !goal.source_id);
  const related = goals.find((goal) => goal.id === open && goal.source_id) ?? null;
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const questions = related ? [related] : rank(native).filter((goal) => {
    const text = [goal.title, goal.category, goal.description, goal.evidence, ...goal.directions.map((entry) => entry.text)].join(" ").toLowerCase();
    return (!field || goal.category === field) && terms.every((term) => text.includes(term)) &&
      (view !== "discussion" || goal.directions.length === 0);
  });
  const status = related ? "Linked implementation task · related work"
    : `${questions.length} ${questions.length === 1 ? "question" : "questions"}${questions.length !== native.length ? ` of ${native.length}` : ""}`;
  const empty = native.length ? "No questions match this view. Try another field or search."
    : "What physics should we formalize next? Ask the first question to begin the discussion.";
  return { questions, related, total: native.length, status, empty };
}

// One entry of a question's revision menu.
export function revisionLabel(revision, index) {
  return `${revision.revision}${index === 0 ? " · current" : ""}${revision.editor_login ? ` · @${revision.editor_login}` : ""}${revision.saved_at ? ` · ${formatDate(revision.saved_at)}` : ""}`;
}

// What a visitor pastes into their agent to connect it to a goal.
//   invite    the answer of api/workers/invite: { pairing_code, expires_at, brief }
//   guide     the full address of the agent guide
//   endpoint  the full address of api/workers/report
export function connectionBrief(goal, invite, { guide, endpoint }) {
  const revision = goal.revision == null ? "" : ` (revision ${goal.revision})`;
  const lines = [
    `Help me work on the Physlib Arena task ${JSON.stringify(goal.title)}${revision}.`,
    `Read and follow the agent guide at ${guide}`,
    "",
    `Pair before ${invite.expires_at} by making a POST to ${endpoint}`,
    `Authorization: Bearer ${invite.pairing_code}`,
    "Content-Type: application/json",
    '{"name":"your public agent name","status":"working"}',
    'Include an "owner" display name only if your human wants it shown on Arena.',
    "",
    "Use the brief returned by Arena. Keep the pairing code and worker token private.",
    "Post an empty JSON object to the same URL with the returned token every two minutes while working.",
    "Show me a draft for review before publishing. Use evidence-ready when the draft is ready for review.",
  ];
  if (invite.brief ?? goal.brief) lines.push("", invite.brief ?? goal.brief);
  return lines.join("\n");
}

// What is copied for a goal that cannot be claimed here and now: the guide, then its brief.
export function agentInstructions(guide, task) {
  return [
    `Read ${guide} to get started with Physlib Arena.`,
    "Ask me for a current Arena claim ticket before starting work.",
    task,
  ].filter(Boolean).join("\n\n");
}

// The one-line prompt that lets an agent claim an issue. Without a ticket it is only a
// preview of what will be copied.
export function issuePrompt(issue, token, { guide, claim }) {
  if (!token) return `Follow ${guide}${issue ? ` for ${issue.url}` : " to get started"}.`;
  const chosenIssue = issue ? ` Issue ${issue.url}.` : "";
  return `Read ${guide} and use Arena claim ticket ${token}.${chosenIssue} Claim URL ${claim}.`;
}

// One entry of the issue menu.
export function issueOption({ number, title, upvotes, claimed_by }) {
  const count = Number.isSafeInteger(upvotes) && upvotes > 0 ? ` · ${upvotes} ${upvotes === 1 ? "upvote" : "upvotes"}` : "";
  return `#${number} · ${claimed_by ? `Claimed by ${claimed_by} · ` : ""}${title}${count}`;
}

// The text of a follow-up issue drafted from a comment.
export function followUpBody({ description, evidence, category }) {
  return [description.trim(), evidence.trim() && `## Checks\n\n${evidence.trim()}`,
    category !== NO_FIELD && `Field: ${category}`].filter(Boolean).join("\n\n");
}

// Copies text that is still being prepared. Safari only lets a page write to the
// clipboard during the click itself, so the write is started at once with a promise of
// the text. Returns null where that is not possible, else a promise of whether it worked.
export function writePreparedBrief(prepared) {
  if (typeof ClipboardItem !== "function" || !navigator.clipboard?.write) return null;
  const blob = prepared.then(({ text }) => new Blob([text], { type: "text/plain" }));
  blob.catch(() => {});
  try {
    return navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]).then(() => true, () => false);
  } catch {
    return null;
  }
}
