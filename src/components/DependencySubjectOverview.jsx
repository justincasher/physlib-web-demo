// "Subject Dependencies" on the Dependency Graphs page: the subject in focus, the
// subjects it imports from on its left and the subjects that import it on its right,
// and every subject to choose from underneath. Styled by src/styles/pages/dependencies.css.
//
// A subject is { name, label, color, count, imports: [{ name, count }] }, as
// subjectSummary in src/lib/dependency-graph.mjs returns them.
import { useRef } from "react";

const subjectColor = (subject) => ({ "--subject-color": subject.color });

function Connections({ links, incoming, onFocus }) {
  const heading = incoming ? "Imports From" : "Imported By";
  return (
    <div className={incoming ? "dso-incoming" : "dso-outgoing"}>
      <h4 className="dso-column-title">{heading}</h4>
      {links.length === 0 ? <p className="dso-empty">No other subjects</p> : (
        <div className="dso-branch">
          <ul className="dso-neighbors">
            {links.map(({ subject, count }) => (
              <li key={subject.name}>
                <button type="button" onClick={() => onFocus(subject.name)} style={subjectColor(subject)}
                  title={`${count} direct module ${count === 1 ? "import" : "imports"}`}
                  aria-label={`Focus on ${subject.label}, ${count} direct ${count === 1 ? "import" : "imports"}`}>
                  <i aria-hidden="true" className="dso-dot" />
                  <span>{subject.label}</span>
                  <span className="dso-count">{count}</span>
                </button>
              </li>
            ))}
          </ul>
          <svg className="dso-curves" viewBox={`0 0 48 ${links.length * 44}`} preserveAspectRatio="none" aria-hidden="true">
            {links.map(({ subject }, i) => {
              const lineY = (i + 0.5) * 44;
              const centerY = links.length * 22;
              const [from, to] = incoming ? [lineY, centerY] : [centerY, lineY];
              return (
                <path key={subject.name} d={`M0,${from} C22,${from} 26,${to} 48,${to}`}
                  fill="none" stroke={subject.color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}

export default function DependencySubjectOverview({ subjects, focusName, onFocusSubject }) {
  const center = useRef(null);
  const ordered = [...subjects].sort((a, b) => a.label.localeCompare(b.label, "en"));
  const active = ordered.find(({ name }) => name === focusName) ?? ordered[0];
  if (!active) return null;

  const importsFrom = new Map(active.imports.map(({ name, count }) => [name, count]));
  const inputs = ordered.map((subject) => ({ subject, count: importsFrom.get(subject.name) ?? 0 }));
  const outputs = ordered.map((subject) => ({
    subject, count: subject.imports.find(({ name }) => name === active.name)?.count ?? 0,
  }));
  const connected = (items) => items.filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count || a.subject.label.localeCompare(b.subject.label, "en"));
  const focusNeighbor = (name) => {
    onFocusSubject(name);
    center.current?.focus({ preventScroll: true });
  };
  const moduleCount = `${active.count} ${active.count === 1 ? "module" : "modules"}`;

  return (
    <section className="dso" aria-label="Subject dependency overview">
      <div className="dso-header">
        <h2 id="subject-dependencies">Subject Dependencies</h2>
        <a href="#module-graph" className="dso-full"><span aria-hidden="true">←</span> Dependency Graph</a>
        <p>Choose a subject to expand its modules in the graph above and see what it imports and what depends on it.</p>
      </div>
      <div className="dso-flow" role="group" aria-label={`Dependencies of ${active.label}`}>
        <Connections links={connected(inputs)} incoming onFocus={focusNeighbor} />
        <div ref={center} role="group" tabIndex={-1} className="dso-active" style={subjectColor(active)}
          aria-label={`${active.label}, ${moduleCount}`}>
          <i className="dso-dot" aria-hidden="true" />
          <strong>{active.label}</strong>
          <span>{moduleCount}</span>
        </div>
        <Connections links={connected(outputs)} incoming={false} onFocus={focusNeighbor} />
      </div>
      <p className="dso-caption">Arrows point from a prerequisite subject to the subject that imports it. Counts are direct module imports.</p>
      <div className="dso-index">
        <h4 className="dso-index-title">Explore by Subject <span>Modules</span></h4>
        <ul className="dso-subjects">
          {ordered.map((subject) => (
            <li key={subject.name}>
              <button type="button" className="dso-choice" aria-pressed={active.name === subject.name}
                onClick={() => onFocusSubject(subject.name)} style={subjectColor(subject)}
                aria-label={`${subject.label}, ${subject.count} ${subject.count === 1 ? "module" : "modules"}`}>
                <i className="dso-dot" aria-hidden="true" />
                <span>{subject.label}</span>
                <span className="dso-count">{subject.count}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
