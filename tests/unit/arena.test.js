import test from "node:test";
import assert from "node:assert/strict";
import {
  ARENA_API, ARENA_PAGES, api, goalAddress, arenaRequest, sourceURL, isGithubIssue, githubIssueURL, rank, age, goalFromHash,
  emptyLive, workersByGoal, issueLifecycle, goalStatus, questionMeta, available, editable, questionFields, visibleQuestions,
  connectionBrief, agentInstructions, issuePrompt, issueOption, followUpBody,
} from "../../src/lib/arena.js";

const goal = (fields) => ({ id: "g", title: "T", category: "Relativity", description: "", evidence: "", source_id: null, revision: 1, queued: false, votes: 0, directions: [], ...fields });
const live = (fields) => ({ ...emptyLive, ready: true, ...fields });

test("addresses are made from the one API address and the one map of pages", () => {
  assert.equal(ARENA_API, "/arena/api/");
  assert.equal(api("board"), "/arena/api/board");
  assert.deepEqual(ARENA_PAGES, { goals: "/arena/goals", about: "/arena/about" });
  assert.equal(goalAddress("a b"), "/arena/goals#goal-a%20b");
  assert.equal(goalFromHash("#goal-abc"), "abc");
  assert.equal(goalFromHash("#goals"), null);
});

test("a request reads with GET, sends JSON with POST, and throws the server's own sentence", async () => {
  const calls = [];
  const answer = (status, body) => async (url, options) => {
    calls.push([url, options]);
    return { ok: status < 400, status, json: async () => body };
  };
  assert.deepEqual(await arenaRequest("/arena/api/board", undefined, answer(200, { goals: [] })), { goals: [] });
  assert.deepEqual(calls[0], ["/arena/api/board", {}]);
  await arenaRequest("/arena/api/vote", { kind: "goal", id: "g", value: 1 }, answer(200, {}));
  assert.equal(calls[1][1].method, "POST");
  assert.equal(calls[1][1].body, '{"kind":"goal","id":"g","value":1}');
  await assert.rejects(arenaRequest("/x", {}, answer(409, { error: "Changed." })), (error) => error.message === "Changed." && error.status === 409 && !error.signIn);
  await assert.rejects(arenaRequest("/x", {}, answer(401, { error: "Sign in with GitHub to make changes." })), (error) => error.signIn === true);
  await assert.rejects(arenaRequest("/x", {}, answer(500, {})), /Request failed\./);
});

test("only https links and GitHub issue ids are accepted", () => {
  assert.equal(sourceURL("https://github.com/a/b"), "https://github.com/a/b");
  assert.equal(sourceURL("/docs/x"), "https://physlib.io/docs/x");
  assert.equal(sourceURL("javascript:alert(1)"), "");
  assert.equal(sourceURL(null), "");
  assert.ok(isGithubIssue("issue-12"));
  assert.ok(isGithubIssue("website-issue-3"));
  assert.ok(!isGithubIssue("todo-12"));
  assert.ok(!isGithubIssue(null));
  assert.equal(githubIssueURL("issue-12"), "https://github.com/leanprover-community/physlib/issues/12");
  assert.equal(githubIssueURL("website-issue-3"), "https://github.com/Kernel-Science/physlib-website/issues/3");
});

test("ranking is by votes and keeps the order of ties; ages are short", () => {
  assert.deepEqual(rank([{ id: 1, votes: 0 }, { id: 2, votes: 3 }, { id: 3, votes: 0 }]).map((item) => item.id), [2, 1, 3]);
  const now = Date.parse("2026-01-02T00:00:00Z");
  assert.equal(age("2026-01-01T23:59:58Z", now), "Just now");
  assert.equal(age("2026-01-01T23:59:30Z", now), "30s ago");
  assert.equal(age("2026-01-01T23:00:00Z", now), "1h ago");
  assert.equal(age("2025-12-30T00:00:00Z", now), "3d ago");
});

test("an agent counts for a goal while connected, or once its evidence is ready", () => {
  const byGoal = workersByGoal([
    { goal_id: "g", online: true, status: "working", revision: 1 },
    { goal_id: "g", online: false, status: "evidence-ready", revision: 1 },
    { goal_id: "g", online: false, status: "done", revision: 1 },
    { goal_id: "h", online: false, status: "evidence-ready", revision: null },
  ]);
  assert.equal(byGoal.get("g").length, 2);
  assert.equal(byGoal.has("h"), false);
});

test("an issue's state follows its pull requests, then its assignees", () => {
  const detail = (issue, pull_requests = []) => ({ details: { "issue-1": { issue: { state: "open", assignees: [], ...issue }, pull_requests } } });
  assert.equal(issueLifecycle("issue-1", live()), "");
  assert.equal(issueLifecycle("issue-1", live(detail({ state: "closed" }))), "resolved");
  assert.equal(issueLifecycle("issue-1", live(detail({}, [{ will_close: true, state: "MERGED" }]))), "resolved");
  assert.equal(issueLifecycle("issue-1", live(detail({}, [{ will_close: true, state: "OPEN", isDraft: true }]))), "draft");
  assert.equal(issueLifecycle("issue-1", live(detail({}, [{ will_close: true, state: "OPEN", isDraft: true }, { will_close: true, state: "OPEN", isDraft: false }]))), "review");
  assert.equal(issueLifecycle("issue-1", live(detail({}, [{ will_close: false, state: "OPEN" }]))), "");
  assert.equal(issueLifecycle("issue-1", live(detail({ assignees: ["ada"] }))), "claimed");
  assert.equal(issueLifecycle("issue-1", live({ sources: { "issue-1": { active_pr: { draft: false } } } })), "review");
});

test("a question asked here is Proposed; an issue goal shows how far along it is", () => {
  assert.deepEqual(goalStatus(goal(), live()), ["Proposed", "open"]);
  const issue = goal({ source_id: "issue-1" });
  assert.deepEqual(goalStatus(issue, live()), ["Open", "open"]);
  assert.deepEqual(goalStatus({ ...issue, queued: true }, live()), ["Queued", "queued"]);
  assert.deepEqual(goalStatus(issue, live({ sources: { "issue-1": { assignees: ["ada"] } } })), ["In progress", "active"]);
  assert.deepEqual(goalStatus(issue, live({ workers: new Map([["g", [{ online: true }]]]) })), ["In progress", "active"]);
});

test("the line under a question gives its tags, discussion and last change", () => {
  const meta = questionMeta(goal({ category: "QuantumMechanics", created_at: "2026-01-01T00:00:00Z", directions: [{ text: "a" }] }), live());
  assert.deepEqual(meta.tags, ["Quantum Mechanics"]);
  assert.equal(meta.comments, "1 comment");
  assert.equal(meta.updated, "2026-01-01T00:00:00Z");
  const issue = questionMeta(goal({ source_id: "issue-1" }), live({ sources: { "issue-1": { comments: 4, reporter: "ada", updated_at: "2026-02-01T00:00:00Z" } } }));
  assert.equal(issue.comments, "4 comments");
  assert.equal(issue.reporter, "ada");
  assert.equal(issue.updated, "2026-02-01T00:00:00Z");
});

test("a queued goal is available until someone takes it, and only once the agents are known", () => {
  const queued = goal({ source_id: "issue-1", queued: true });
  assert.equal(available(queued, live()), true);
  assert.equal(available(queued, live({ ready: false })), false);
  assert.equal(available(goal({ source_id: "issue-1" }), live()), false);
  assert.equal(available(queued, live({ assigned: [{ source_id: "issue-1" }] })), false);
  assert.equal(available(queued, live({ workers: new Map([["g", [{ online: true }]]]) })), false);
  assert.equal(editable(queued, live()), true);
  assert.equal(editable(goal({ can_edit: true }), live()), true);
  assert.equal(editable(goal({ can_edit: true, queued: true }), live({ ready: false })), false);
  assert.equal(editable(goal({ can_manage_queue: true, queued: true }), live({ ready: false })), true);
});

test("the list holds the questions asked here, narrowed by field, search and view", () => {
  const goals = [
    goal({ id: "a", title: "Black holes", category: "Relativity", votes: 1 }),
    goal({ id: "b", title: "Spin chains", category: "Condensed matter", votes: 5, directions: [{ text: "Use the Bethe ansatz" }] }),
    goal({ id: "c", title: "From an issue", source_id: "issue-9", votes: 9 }),
  ];
  assert.deepEqual(questionFields(goals), ["Condensed matter", "Relativity"]);
  const all = visibleQuestions(goals);
  assert.deepEqual(all.questions.map((item) => item.id), ["b", "a"]);
  assert.equal(all.status, "2 questions");
  assert.equal(visibleQuestions(goals, { field: "Relativity" }).status, "1 question of 2");
  assert.deepEqual(visibleQuestions(goals, { query: "bethe  ANSATZ" }).questions.map((item) => item.id), ["b"]);
  assert.deepEqual(visibleQuestions(goals, { view: "discussion" }).questions.map((item) => item.id), ["a"]);
  const none = visibleQuestions(goals, { query: "nothing" });
  assert.equal(none.empty, "No questions match this view. Try another field or search.");
  assert.equal(visibleQuestions([]).empty, "What physics should we formalize next? Ask the first question to begin the discussion.");
  // A goal made from a task is shown alone when it is the one open.
  const related = visibleQuestions(goals, { open: "c", field: "Relativity" });
  assert.deepEqual(related.questions.map((item) => item.id), ["c"]);
  assert.equal(related.status, "Linked implementation task · related work");
  assert.equal(visibleQuestions(goals, { open: "a" }).related, null);
});

test("the briefs an agent is given name the guide, the ticket and where to report", () => {
  const addresses = { guide: "https://x.test/arena/agent-guide.txt", endpoint: "https://x.test/arena/api/workers/report", claim: "https://x.test/arena/api/issue-claims" };
  const brief = connectionBrief({ title: 'A "quoted" task', revision: 2, brief: "Board brief" }, { pairing_code: "pair_1", expires_at: "2026-01-01T00:10:00Z", brief: "Invite brief" }, addresses);
  assert.ok(brief.startsWith('Help me work on the Physlib Arena task "A \\"quoted\\" task" (revision 2).'));
  assert.ok(brief.includes("Pair before 2026-01-01T00:10:00Z by making a POST to https://x.test/arena/api/workers/report"));
  assert.ok(brief.includes("Authorization: Bearer pair_1"));
  assert.ok(brief.endsWith("\n\nInvite brief"));
  assert.equal(agentInstructions(addresses.guide, ""), `Read ${addresses.guide} to get started with Physlib Arena.\n\nAsk me for a current Arena claim ticket before starting work.`);
  const issue = { url: "https://github.com/leanprover-community/physlib/issues/7" };
  assert.equal(issuePrompt(null, null, addresses), `Follow ${addresses.guide} to get started.`);
  assert.equal(issuePrompt(issue, null, addresses), `Follow ${addresses.guide} for ${issue.url}.`);
  assert.equal(issuePrompt(issue, "arena_claim_x", addresses), `Read ${addresses.guide} and use Arena claim ticket arena_claim_x. Issue ${issue.url}. Claim URL ${addresses.claim}.`);
  assert.equal(issueOption({ number: 7, title: "Fix it", upvotes: 2 }), "#7 · Fix it · 2 upvotes");
  assert.equal(issueOption({ number: 7, title: "Fix it", upvotes: 0, claimed_by: "bot" }), "#7 · Claimed by bot · Fix it");
});

test("a follow-up issue is its description, then its checks and field", () => {
  assert.equal(followUpBody({ description: " Do this. ", evidence: " It builds. ", category: "Relativity" }), "Do this.\n\n## Checks\n\nIt builds.\n\nField: Relativity");
  assert.equal(followUpBody({ description: "Do this.", evidence: "", category: "Physlib contribution" }), "Do this.");
});
