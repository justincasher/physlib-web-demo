import { useCallback, useState } from "react";
import { Markdown } from "./prose.jsx";
import { getItemType, itemTypes } from "../lib/task-search.js";
import { copyTagText, githubLabel } from "../lib/todo.js";
import { site, to } from "../lib/site.js";
import "../styles/pages/todo.css";

const external = { target: "_blank", rel: "noopener noreferrer" };

// The expand/collapse marker: points right when closed and down when open.
export function Chevron({ open }) {
  return (
    <svg className={`todo-chevron ${open ? "is-open" : ""}`} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
    </svg>
  );
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }, [text]);
  return <button type="button" className="todo-action" onClick={handleCopy}>{copied ? "Copied!" : "Copy Tag"}</button>;
}

// One entry of the TODO list: its kind and name, its text, and links to its place on
// GitHub and to itself. Used by the TODO list and by Find a Task.
//   tagHref        where the entry's tag links to: "#<tag>" on the TODO list, or the
//                  "/address" of another page of the site
//   linkedIssue    the GitHub issue opened for the entry: { href, label, assignees? }
//   compactLabels  leave out the "TODO Item" label and call a sorryful result an unfinished proof
//   children       shown under the entry's links
export default function TodoItem({ item, tagHref = `#${item.tag}`, linkedIssue, compactLabels = false, children }) {
  const type = getItemType(item);
  const label = githubLabel(item);
  return (
    <div id={item.tag} className="todo-item">
      {item.legacyTag && <span id={item.legacyTag} aria-hidden="true" className="todo-item-alias" />}
      <p className="todo-item-head">
        {(!compactLabels || type !== "todo") && (
          <span className={`todo-kind todo-tone-${itemTypes[type].tone}`}>
            {compactLabels && type === "sorryful" ? "Unfinished proof" : itemTypes[type].label}
          </span>
        )}
        <span className="todo-item-name">{item.name}</span>
      </p>
      {item.content && (
        item.isGitHubIssue ? (
          <div className="todo-item-text"><Markdown text={item.content.trim()} /></div>
        ) : (
          <p className="todo-item-text">{item.content.trim()}</p>
        )
      )}
      <div className="todo-item-links">
        <a className="todo-action" href={item.githubLink} {...external} aria-label={linkedIssue ? `Lean source: ${label}` : undefined}>
          {label} →
        </a>
        {linkedIssue && <a className="todo-action" href={linkedIssue.href} {...external}>{linkedIssue.label} →</a>}
        <a className="todo-action" href={tagHref.startsWith("/") ? to(tagHref) : tagHref}>Tag: {item.tag}</a>
        <CopyButton text={copyTagText(item, tagHref, `${site.origin}/todo`)} />
        {linkedIssue?.assignees && (
          <span>{linkedIssue.assignees.length ? "Assigned to " + linkedIssue.assignees.join(", ") : "Unassigned"}</span>
        )}
      </div>
      {children}
    </div>
  );
}
