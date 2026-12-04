import { useEffect, useMemo, useRef, useState } from "react";
import PageShell from "../components/PageShell.jsx";
import TodoItem from "../components/TodoItem.jsx";
import { readTodo } from "../lib/todo.js";
import {
  PAGE_SIZE, taskKinds, documentationExemptions, repositoryOf, getOpenIssues, getDocumentationFiles, buildFindTasks,
  todoTaskPath, readTaskFilters, writeTaskFilters, taskView, countOfKind,
} from "../lib/find-tasks.js";
import { site, to } from "../lib/site.js";
import "../styles/pages/tasks.css";

const external = { target: "_blank", rel: "noopener noreferrer" };
const libraryRepository = repositoryOf(site.github);

// What each tab holds and how to pick something up from it.
const tabHelp = {
  issue:
    "Open issues in the Physlib repository, good first issues and help-wanted issues first. Comment on an issue before you start work on it.",
  todo:
    "Informal results in the Lean files that still need a formal statement or proof, and TODO notes.",
  documentation:
    "Lean files that still need a module docstring.",
  "api-map":
    "Issues about API maps, the Markdown guides that explain a topic and link to the relevant Lean declarations.",
};

// One-click searches for the things people most often look for in a tab.
const quickSearches = {
  issue: ["good first issue", "help-wanted", "priority: High"],
  todo: ["Informal Lemma", "Informal Definition"],
};

function IssueActions({ step }) {
  const [copyState, setCopyState] = useState("ready");
  async function copyBrief() {
    try {
      await navigator.clipboard.writeText(step.agentBrief);
      setCopyState("copied");
    } catch {
      setCopyState("manual");
    }
  }

  return (
    <div className="tasks-actions">
      <a href={step.discussionUrl} {...external}>Volunteer on GitHub →</a>
      <button type="button" onClick={copyBrief}>Copy task brief for an agent</button>
      <span role="status">
        {copyState === "copied" && "Brief copied"}
        {copyState === "manual" && "Select and copy the brief below."}
      </span>
      {copyState === "manual" && (
        <textarea aria-label="Task brief for an agent" readOnly rows={5} value={step.agentBrief}
          onFocus={(event) => event.currentTarget.select()} />
      )}
    </div>
  );
}

function TaskRows({ tasks, onLabel }) {
  return (
    <ul className="tasks-rows">
      {tasks.map((task) => task.todoItem ? (
        <li key={task.id}>
          <TodoItem
            item={task.todoItem}
            tagHref={todoTaskPath(task.todoItem.tag)}
            compactLabels
            linkedIssue={task.kinds.includes("issue") ? { href: task.href, label: task.source, assignees: task.assignees } : undefined}
          >
            {task.nextStep && <IssueActions step={task.nextStep} />}
          </TodoItem>
        </li>
      ) : (
        <li key={task.id} className="tasks-row">
          <a className="tasks-title" href={task.href} {...external}>
            {task.title} <span aria-hidden="true">→</span>
          </a>
          <span className="tasks-source">
            {task.source}
            {task.assignees && (task.assignees.length ? (
              <span>Assigned to {task.assignees.join(", ")}</span>
            ) : (
              <span className="tasks-unassigned">Unassigned</span>
            ))}
          </span>
          {task.detail && <p className="tasks-detail">{task.detail}</p>}
          {task.unreviewed && (
            <p className="tasks-unreviewed">
              Filed by an automated checker and not yet reviewed by a person. Confirm the error before fixing it.
            </p>
          )}
          {task.labels && task.labels.length > 0 && (
            <div className="tasks-labels">
              {task.labels.map((label) => (
                <button key={label} type="button" onClick={() => onLabel(label)} title={`Show tasks labeled ${label}`}>
                  {label}
                </button>
              ))}
            </div>
          )}
          {task.nextStep && <IssueActions step={task.nextStep} />}
        </li>
      ))}
    </ul>
  );
}

// The tabs, search and filters, and the tasks they select.
//   tasks, issuesAvailable, documentationAvailable, leanTodosAvailable   from buildFindTasks
//   loading   the sources still being read: any of "issue", "todo" and "documentation"
function TaskList({ tasks, issuesAvailable, documentationAvailable, leanTodosAvailable, loading }) {
  const [initial] = useState(() => readTaskFilters(window.location.search));
  const [type, setType] = useState(initial.type);
  const [query, setQuery] = useState(initial.query);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [chosenSubfield, setSubfield] = useState(initial.subfield);
  const [unassignedOnly, setUnassignedOnly] = useState(initial.unassigned);

  const { matchingSearch, subfields, subfield, results, filtered } = useMemo(
    () => taskView(tasks, { type, query, subfield: chosenSubfield, unassigned: unassignedOnly }),
    [tasks, type, query, chosenSubfield, unassignedOnly],
  );
  const stillLoading = loading.length > 0;

  function updateView(next) {
    const nextType = next.type ?? type;
    const nextQuery = next.query ?? query;
    // A subfield belongs to one tab, so changing tab clears it. While the tasks are still
    // arriving the tab's subfields are not all known, so the one asked for is kept.
    const nextSubfield = next.subfield ?? (nextType === type ? (stillLoading ? chosenSubfield : subfield) : "");
    const nextUnassigned = next.unassignedOnly ?? unassignedOnly;
    setType(nextType);
    setQuery(nextQuery);
    setSubfield(nextSubfield);
    setUnassignedOnly(nextUnassigned);
    setLimit(PAGE_SIZE);
    // Keep a shareable URL without taking users away from the current results.
    window.history.replaceState(null, "", writeTaskFilters(window.location.href, {
      type: nextType, query: nextQuery, subfield: nextSubfield, unassigned: nextUnassigned,
    }));
  }
  const clearFilters = () => updateView({ query: "", subfield: "", unassignedOnly: false });

  const shown = Math.min(limit, results.length);
  const picks = quickSearches[type] ?? [];
  // A tab with nothing to list may only be waiting for its tasks.
  const waiting = results.length === 0 && stillLoading;

  return (
    <div className="tasks">
      <div role="group" aria-label="Task type" className="tasks-tabs">
        {taskKinds.map(([key, label]) => (
          <button key={key} type="button" aria-pressed={type === key} onClick={() => updateView({ type: key })}>
            {label}
            <span>{countOfKind(matchingSearch, key)}</span>
          </button>
        ))}
      </div>
      <p className="tasks-help">{tabHelp[type]}</p>

      <div className={`tasks-controls ${subfields.length > 0 ? "has-subfields" : ""}`}>
        <label className="tasks-field">
          Search tasks
          <input
            type="search"
            value={query}
            onChange={(event) => updateView({ query: event.target.value })}
            placeholder="Search by topic, file, label, or issue number"
          />
        </label>
        {subfields.length > 0 && (
          <label className="tasks-field">
            Subfield
            <select value={subfield} onChange={(event) => updateView({ subfield: event.target.value })}>
              <option value="">All subfields</option>
              {subfields.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
        )}
      </div>

      {picks.length > 0 && (
        <div role="group" aria-label="Common searches" className="tasks-picks">
          <span>Common searches:</span>
          {picks.map((pick) => {
            const active = query.trim().toLowerCase() === pick.toLowerCase();
            return (
              <button key={pick} type="button" aria-pressed={active} onClick={() => updateView({ query: active ? "" : pick })}>
                {pick}
              </button>
            );
          })}
        </div>
      )}

      <div className="tasks-bar">
        <div>
          <p role="status">
            {waiting
              ? "Loading tasks…"
              : results.length === 0
                ? "No tasks match these filters."
                : shown < results.length
                  ? `Showing ${shown} of ${results.length} tasks`
                  : `${results.length} ${results.length === 1 ? "task" : "tasks"}`}
          </p>
          {type === "issue" && (
            <label className="tasks-check">
              <input type="checkbox" checked={unassignedOnly} onChange={(event) => updateView({ unassignedOnly: event.target.checked })} />
              unassigned only
            </label>
          )}
          {filtered && <button type="button" className="tasks-link" onClick={clearFilters}>Clear filters</button>}
        </div>
        <div>
          {(type === "issue" || !issuesAvailable) && (
            <a href={`${site.github}/issues`} {...external}>Browse issues on GitHub →</a>
          )}
          {type === "documentation" && <a href={to("/documentation-guide")}>Documentation help</a>}
          {type === "api-map" && <a href={to("/api-maps")}>Browse and edit API maps</a>}
        </div>
      </div>

      {stillLoading && (
        <p className="tasks-notice" role="status">
          {loading.includes("todo") && "Loading the Lean TODOs… "}
          {loading.includes("issue") && "Loading the open issues from GitHub… "}
          {loading.includes("documentation") && "Loading the documentation list from GitHub…"}
        </p>
      )}

      {(!issuesAvailable || !documentationAvailable || !leanTodosAvailable) && (
        <p className="tasks-notice">
          {!issuesAvailable && (
            <>GitHub issues may be incomplete. <a href={`${site.github}/issues`} {...external}>See the open issues on GitHub →</a>{" "}</>
          )}
          {!leanTodosAvailable && (
            <>Lean TODOs are temporarily unavailable. <a href={site.github} {...external}>See Physlib on GitHub →</a>{" "}</>
          )}
          {!documentationAvailable && (
            <>
              The documentation list is temporarily unavailable.{" "}
              <a href={`${site.github}/blob/master/${documentationExemptions}`} {...external}>See the list on GitHub →</a>
            </>
          )}
        </p>
      )}

      {results.length > 0 && <TaskRows tasks={results.slice(0, limit)} onLabel={(label) => updateView({ query: label })} />}

      {results.length === 0 && !waiting && (
        <div className="tasks-empty">
          <p>Nothing in {taskKinds.find(([key]) => key === type)?.[1]} matches.</p>
          <p>
            {taskKinds.filter(([key]) => key !== type).map(([key, label]) => {
              const count = countOfKind(matchingSearch, key);
              return count > 0 && (
                <button key={key} type="button" className="tasks-link" onClick={() => updateView({ type: key })}>
                  {count} in {label}
                </button>
              );
            })}
            {filtered && <button type="button" className="tasks-link" onClick={clearFilters}>Clear filters</button>}
          </p>
        </div>
      )}

      {results.length > limit && (
        <div className="tasks-more">
          <button type="button" onClick={() => setLimit((current) => current + PAGE_SIZE)}>
            Show {Math.min(PAGE_SIZE, results.length - limit)} more
          </button>
          <button type="button" onClick={() => setLimit(results.length)}>
            Show all {results.length}
          </button>
        </div>
      )}
    </div>
  );
}

export default function TasksPage() {
  // The three sources arrive separately. `todo` comes with the site: undefined while it
  // loads, null if that failed. `issues` and `documentationFiles` are read from GitHub:
  // undefined while being read; `documentationFiles` is null when it could not be read.
  const [todo, setTodo] = useState(undefined);
  const [issues, setIssues] = useState(undefined);
  const [documentationFiles, setDocumentationFiles] = useState(undefined);

  useEffect(() => {
    Promise.all([import("../data/TODO.json"), import("../data/TODOTags.json")]).then(
      ([data, tags]) => setTodo(readTodo(data.default, tags.default)),
      () => setTodo(null),
    );
    getOpenIssues(libraryRepository).then(setIssues);
    getDocumentationFiles(libraryRepository).then(setDocumentationFiles);
  }, []);

  const loading = [
    todo === undefined && "todo",
    issues === undefined && "issue",
    documentationFiles === undefined && "documentation",
  ].filter(Boolean);

  // A source still being read counts as available, and simply has no tasks yet.
  const data = useMemo(() => buildFindTasks({
    todo: todo === undefined ? { TODOItem: [] } : todo,
    issues: issues?.issues ?? [],
    complete: issues?.complete ?? true,
    documentationFiles: documentationFiles === undefined ? [] : documentationFiles,
    site,
  }), [todo, issues, documentationFiles]);

  // A link such as /tasks?type=todo&q=<tag>#<tag> names a row that is drawn only once its
  // tasks have arrived, so go there then. Later arrivals can move the row, so follow it
  // until everything has been read, unless the visitor has scrolled somewhere else since.
  const settledAt = useRef(null);
  useEffect(() => {
    if (location.hash.length <= 1) return;
    if (settledAt.current !== null && Math.abs(window.scrollY - settledAt.current) > 4) return;
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!target) return;
    target.scrollIntoView();
    settledAt.current = window.scrollY;
  }, [data]);

  return (
    <PageShell
      wide
      title="Find a Task"
      intro={
        <>
          Find GitHub issues, unfinished work marked in Lean files, and tasks for documentation and API maps.{" "}
          <a href={to("/ai-resources#task-discovery")}>Connect an AI assistant</a>{" or "}
          <a href={to("/api/tasks")}>get the task list as JSON</a>.
        </>
      }
    >
      <p className="page-intro tasks-intro">
        If you are new, start with <a href={to("/getting-started#installing")}>Getting Started</a> and the{" "}
        <a href={to("/gh-guide#work-on-the-problem")}>GitHub Guide</a>, or{" "}
        <a href={site.zulip} {...external}>ask on Zulip →</a>.
      </p>

      <section className="tasks-section">
        <h2 id="browse-tasks">Browse tasks</h2>
        <TaskList {...data} loading={loading} />
      </section>

      <section className="tasks-section">
        <h2 id="next-steps">Next steps</h2>
        <ul className="tasks-next">
          <li><a href={to("/gh-guide#make-a-pull-request")}>Open a pull request</a></li>
          <li><a href={to("/pr-tracker")}>See the PR queue</a></li>
          <li><a href={to("/project-ideas")}>Browse larger project ideas</a></li>
          <li><a href={site.zulip} {...external}>Discuss on Zulip →</a></li>
        </ul>
      </section>
    </PageShell>
  );
}
