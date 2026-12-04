import { useEffect, useState } from "react";
import PageShell from "../components/PageShell.jsx";
import { getTopicIdeas, getIssueIdeas, MIN_LEAN_FILES } from "../lib/project-ideas.js";
import { site, to } from "../lib/site.js";
import "../styles/pages/project-ideas.css";

const external = { target: "_blank", rel: "noopener noreferrer" };

function Idea({ idea }) {
  const left = idea.claims - idea.formalized;
  const percent = Math.round((idea.formalized / idea.claims) * 100);
  const href = to(`/api-maps#${idea.path}`);
  return (
    <li>
      <p className="ideas-area">{idea.area}</p>
      <h3><a href={href}>{idea.title}</a></h3>
      <p className="ideas-summary">{idea.summary}</p>
      <div className="ideas-progress">
        <div
          className="ideas-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={idea.claims}
          aria-valuenow={idea.formalized}
          aria-label={`${idea.formalized} of ${idea.claims} claims formalized`}
        >
          <div style={{ width: `${percent}%` }} />
        </div>
        <p><strong>{left}</strong> of {idea.claims} claims left to formalize</p>
        <p><a className="ideas-link" href={href}>Read the API map</a></p>
      </div>
    </li>
  );
}

export default function ProjectIdeasPage() {
  // The topics come with the site; the labeled issues are read from GitHub.
  const [topics, setTopics] = useState(null);
  const [topicsFailed, setTopicsFailed] = useState(false);
  const [issues, setIssues] = useState(null);

  useEffect(() => {
    getTopicIdeas().then(setTopics, () => setTopicsFailed(true));
    getIssueIdeas().then(setIssues);
  }, []);

  const proposed = issues?.proposed ?? [];
  const goodFirstIssues = issues?.goodFirstIssues ?? 0;

  return (
    <PageShell
      wide
      title="Project Ideas"
      intro={<>Physics topics with claims still to formalize. This page lists whole topics; <a href={to("/tasks")}>Find a Task</a> lists individual tasks.</>}
    >
      <div className="ideas">
        {topics && (
          <p className="page-intro">
            {topics.total} of {topics.roadmapCount} API maps list claims still to formalize.{" "}
            {topics.unmapped.length > 0 && <>This page also highlights {topics.unmapped.length} areas for a new API map.{" "}</>}
            <a href={to("/api-maps")}>See every topic</a>.
            {goodFirstIssues > 0 && (
              <>
                {" "}For something smaller, see the{" "}
                <a href={to(`/tasks?q=${encodeURIComponent("good first issue")}`)}>good first issues</a>.
              </>
            )}
          </p>
        )}
        {!topics && !topicsFailed && <p className="ideas-status" role="status">Loading the topics…</p>}
        {topicsFailed && (
          <p className="ideas-status" role="status">
            The topics could not be loaded. <a href={to("/api-maps")}>See every topic</a> in the API maps.
          </p>
        )}

        {proposed.length > 0 && (
          <section className="ideas-section">
            <h2 id="proposed">Labeled issues</h2>
            <p className="ideas-count">Issues with the project-idea label.</p>
            <ul className="ideas-issues">
              {proposed.map((task) => (
                <li key={task.id}>
                  <a href={task.href} {...external}>{task.title} →</a>
                  {task.detail && <p>{task.detail}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}
        {issues && !issues.complete && (
          <p className="ideas-status" role="status">
            {proposed.length > 0 ? "Not all of the open issues could be read from GitHub, so this list may be incomplete." : "The issues with the project-idea label could not be read from GitHub."}{" "}
            <a href={`${site.github}/issues`} {...external}>See the open issues on GitHub</a>.
          </p>
        )}

        {topics?.groups.map((group) => (
          <section key={group.key} className="ideas-section">
            <h2 id={group.key}>{group.label}</h2>
            <p className="ideas-count">{group.total} topics</p>
            <ul className="ideas-list">
              {group.ideas.map((idea) => <Idea key={idea.path} idea={idea} />)}
            </ul>
          </section>
        ))}

        {topics && topics.unmapped.length > 0 && (
          <section className="ideas-section">
            <h2 id="no-roadmap">Topics without an API map</h2>
            <p className="ideas-count">
              These {topics.unmapped.length} areas each have at least {MIN_LEAN_FILES} Lean files and no API map in the directory, its parents, or its subdirectories.
            </p>
            <ul className="ideas-list ideas-list-three">
              {topics.unmapped.map((area) => (
                <li key={area.path}>
                  <p className="ideas-area">{area.area}</p>
                  <h3>{area.title}</h3>
                  <p className="ideas-summary">{area.leanFiles} Lean files</p>
                  <p>
                    <a className="ideas-link" href={to(`/api-maps/new?path=${encodeURIComponent(area.path)}&title=${encodeURIComponent(area.title)}`)}>
                      Write an API map
                    </a>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </PageShell>
  );
}
