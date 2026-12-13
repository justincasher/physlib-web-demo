// The words on the home page, apart from the headings written into HomePage.jsx.
import { site, to } from "../../site/site.js";

export const name = "Physlib";

export const headline = "Digitalizing Physics in Lean 4";

// As on physlib.io.
export const intro = "An open-source, community project to formalize physics.";

// The four ways in from the first screen, styled as on physlib.io: a filled main
// button, an outlined one, a tinted one and an inverted one.
export const heroLinks = [
  { label: "Get Started", kind: "primary", iconAfter: "arrow", href: to("/getting-started") },
  { label: "Learn More", kind: "outline", href: to("/about") },
  { label: "Join Community", kind: "tinted", iconBefore: "zulip", href: "https://leanprover.zulipchat.com/#narrow/channel/479953-Physlib" },
  { label: "View Code", kind: "inverse", iconBefore: "github", href: site.github },
];

// The two libraries side by side: how many declarations each holds, and whom it is for.
// `goal` is in the words Joseph Tooby-Smith gave on Zulip (the "Your goal / The project
// for you" table): the two differ in how contributions are reviewed. The counts are from
// the Physlib Globe snapshot on physlib.io (December 2026). `tone` picks the colour of
// the library's marker: the ones the Globe draws the two libraries in.
export const initiatives = [
  {
    name: "Physlib",
    tone: "core",
    count: "14,581",
    goal: "Help form the best formalisations possible to act as the trusted foundation of all future formalisations, or discover new methods, reductions or techniques within physics by carefully and comprehensively covering an area.",
  },
  {
    name: "PhyslibAlpha",
    tone: "alpha",
    count: "14,427",
    goal: "Help test, plan, explore and optimise ways of formalising results in physics collaboratively and at speed, with the goal of seeing what works and what doesn't for potential inclusion into Physlib.",
  },
];

// The ways to contribute, as on physlib.io. `external` links leave the Physlib site.
export const contributions = [
  { title: "Review a PR", note: "Give feedback on submitted changes", href: to("/pr-tracker") },
  { title: "Write an API Map", note: "Explain a physics topic and link it to Lean", href: to("/api-maps/new") },
  { title: "Find a Task", note: "Browse issues, TODOs, and documentation tasks", href: to("/tasks") },
  { title: "Join the Discussion", note: "Talk to the community on Zulip", href: "https://leanprover.zulipchat.com/#narrow/channel/479953-Physlib", external: true },
];
export const allContributions = to("/get-involved");
