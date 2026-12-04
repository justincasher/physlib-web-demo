import { useEffect } from "react";
import PageShell from "../../site/PageShell.jsx";
import { Prose } from "../../ui/prose.jsx";
import { to } from "../../site/site.js";

// The files needing documentation are a tab of Find a Task. /documentation-tracker is
// kept as an address because physlib.io and older links use it, and sends the visitor
// to that tab.
const files = to("/tasks?type=documentation");

export default function DocumentationTrackerPage() {
  useEffect(() => location.replace(files), []);
  return (
    <PageShell title="Documentation Tracker">
      <Prose>
        <p><a href={files}>Files Needing Documentation</a></p>
        <p><a href={to("/documentation-guide")}>Documenting a File</a></p>
      </Prose>
    </PageShell>
  );
}
