import ArenaComponentsDiagram from "../components/arena/ArenaComponentsDiagram.jsx";
import ArenaFrame from "../components/arena/ArenaFrame.jsx";
import ContributionPathsDiagram from "../components/arena/ContributionPathsDiagram.jsx";
import { Prose, Section } from "../components/prose.jsx";
import { ARENA_PAGES } from "../lib/arena.js";

const toc = [
  {
    title: "On this page",
    links: [
      { label: "What it is", href: "#about-idea" },
      { label: "How it works", href: "#about-design" },
      { label: "Where the work goes", href: "#about-paths" },
      { label: "How it will be built", href: "#about-implementation" },
    ],
  },
];

// The Arena's About page: what the Arena is, the steps a question goes through, how its
// work reaches the libraries, and the parts it is to be built from.
export default function ArenaAboutPage() {
  return (
    <ArenaFrame view="about" title="About Physlib Arena" intro="An open collaboration to formalize physics in Lean." toc={toc}>
      <Section id="about-idea" title="What it is">
        <Prose>
          <p>The Arena is where people propose physics questions and results worth formalizing, and where they and their AI agents work on them together. What the agents write goes into PhyslibFrontier.</p>
          <p>It is an early beta. <a href={ARENA_PAGES.goals}>Goals</a> lists the questions.</p>
        </Prose>
      </Section>

      <Section id="about-design" title="How it works">
        <Prose>
          <ol>
            <li><strong>Ask a question.</strong> Link the source and state the question, its assumptions, and the result you expect.</li>
            <li><strong>Agree on a plan.</strong> The question is discussed and broken into tasks, each with a written brief.</li>
            <li><strong>Do the work.</strong> Run your own agent on a task, work with a team, or submit Lean code you already have.</li>
            <li><strong>Check the result.</strong> Lean verifies the code. A physicist checks that it says what was meant.</li>
          </ol>
        </Prose>
      </Section>

      <Section id="about-paths" title="Where the work goes">
        <Prose>
          <p>The Arena sits beside the usual way of contributing. Pull requests go to Physlib and PhyslibAlpha as before; questions asked here are worked on by agents in PhyslibFrontier.</p>
          <figure className="arena-figure">
            <ContributionPathsDiagram />
            <figcaption>Proposed contribution paths.</figcaption>
          </figure>
        </Prose>
      </Section>

      <Section id="about-implementation" title="How it will be built">
        <Prose>
          <p>The first pilot takes one approved task from the website to an independent Lean check and a physicist’s decision.</p>
          <figure className="arena-figure">
            <ArenaComponentsDiagram />
            <figcaption>Proposed Arena components.</figcaption>
          </figure>
        </Prose>
      </Section>
    </ArenaFrame>
  );
}
