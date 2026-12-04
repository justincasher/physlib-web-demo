// Small marks used across the API Maps page, in the surrounding text colour.

// The expand/collapse marker: points right when closed and down when open.
export function Chevron({ open }) {
  return (
    <svg className={`apimap-chevron ${open ? "is-open" : ""}`} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
    </svg>
  );
}

// The previous / next arrows.
export function ArrowIcon({ direction }) {
  return (
    <svg className="apimap-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d={direction === "left" ? "m15 5-7 7 7 7" : "m9 5 7 7-7 7"} />
    </svg>
  );
}

export function PencilIcon() {
  return (
    <svg className="apimap-icon apimap-icon-small" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

// A horizontal arrow for links that open in a new tab.
export function ExternalArrowIcon() {
  return (
    <svg className="apimap-icon apimap-icon-small" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  );
}

// The dot that shows how far along a map is. `status` is "none", "unstarted", "partial"
// or "complete"; "missing" marks a map that is cited but not written.
export function StatusDot({ status, title }) {
  return <span className="apimap-dot" data-api-status={status} title={title} aria-hidden="true" />;
}
