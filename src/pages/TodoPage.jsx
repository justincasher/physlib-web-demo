import { useEffect } from "react";
import PageShell from "../components/PageShell.jsx";
import { Prose } from "../components/prose.jsx";
import { todoTaskPath } from "../lib/find-tasks.js";
import { to } from "../lib/site.js";

// The TODO list is a tab of Find a Task, which reads the same TODO data. /todo is kept as
// an address because physlib.io and older links still use it, and a /todo#<tag> link goes
// to that entry's row in the tab.
const list = to("/tasks?type=todo");

export default function TodoPage() {
  useEffect(() => {
    const tag = decodeURIComponent(location.hash.slice(1));
    location.replace(tag ? todoTaskPath(tag) : list);
  }, []);
  return (
    <PageShell title="TODO List">
      <Prose>
        <p><a href={list}>TODO List</a></p>
      </Prose>
    </PageShell>
  );
}
