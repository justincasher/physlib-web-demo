import { LinkList, Prose } from "./prose.jsx";
import { site, to } from "../lib/site.js";

// "How you can contribute": one link per way in, each going straight to the place to
// start. The full guide is the Ways to Contribute page.
const ways = [
  { title: "Review a PR", note: "Give feedback on submitted changes", href: to("/pr-tracker") },
  { title: "Write an API Map", note: "Explain a physics topic and link it to Lean", href: to("/api-maps/new") },
  { title: "Find a Task", note: "Browse issues, TODOs, and documentation tasks", href: to("/tasks") },
  { title: "Join the Discussion", note: "Talk to the community on Zulip", href: site.zulip, external: true },
];

export default function ContributeLinks() {
  return (
    <div className="page-section">
      <LinkList items={ways} />
      <Prose>
        <p><a href={to("/get-involved")}>All the ways to contribute →</a></p>
      </Prose>
    </div>
  );
}
