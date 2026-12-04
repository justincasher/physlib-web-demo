import { useEffect } from "react";
import PageShell from "../components/PageShell.jsx";
import { Prose } from "../components/prose.jsx";
import { to } from "../lib/site.js";

const team = to("/team#maintainers");

// physlib.io sends /maintainers to the maintainers on the Team page; so does this.
export default function MaintainersPage() {
  useEffect(() => location.replace(team), []);
  return (
    <PageShell title="Maintainers">
      <Prose>
        <p><a href={team}>Maintainers</a></p>
      </Prose>
    </PageShell>
  );
}
