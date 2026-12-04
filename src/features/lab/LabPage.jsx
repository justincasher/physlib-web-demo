import PageShell from "../../site/PageShell.jsx";
import { Section, LinkList } from "../../ui/prose.jsx";
import { site } from "../../site/site.js";

// The Lab: experimental projects run by members of the community, kept apart from
// Physlib and PhyslibAlpha. To list a project, add a line to `projects` below.
const projects = [
  { title: "Physlib Arena", note: "An open collaboration to formalize physics in Lean. Early beta.", href: `${site.arena}about` },
  { title: "PhyslibFrontier", note: "An experimental library written and reviewed by AI agents.", href: site.frontier, external: true },
];

export default function LabPage() {
  return (
    <PageShell title="Physlib Lab" intro="Experimental projects from the Physlib community.">
      <Section id="projects" title="Projects" intro="The projects listed here are community experiments. They are separate from Physlib and PhyslibAlpha: each is run by its own contributors, and none of them is part of the reviewed library.">
        <LinkList items={projects} />
      </Section>
    </PageShell>
  );
}
