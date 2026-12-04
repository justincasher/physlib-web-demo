import { useEffect } from "react";
import PageShell from "../../site/PageShell.jsx";
import { Prose } from "../../ui/prose.jsx";
import { to } from "../../site/site.js";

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
