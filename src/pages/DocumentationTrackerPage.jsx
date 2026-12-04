import { useEffect } from "react";
import PageShell from "../components/PageShell.jsx";
import { Prose } from "../components/prose.jsx";
import { to } from "../lib/site.js";

// The files needing documentation are a tab of Find a Task, which reads the same exemption
// list, and the import graph this page also drew is on the Documentation Guide.
// /documentation-tracker is kept as an address because physlib.io and older links use it.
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
