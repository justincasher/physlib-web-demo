import { site, to } from "./site.js";

// Shared copy for the home page options, so the layouts can be compared like for like.

export const name = "Physlib";

export const headline = "Digitalizing Physics in Lean 4";

export const intro = "An open-source, community project to formally verify theoretical physics.";

// The four ways in from the first screen, styled as on physlib.io: a filled main
// button, an outlined one, a tinted one and an inverted one.
export const heroLinks = [
  { label: "Get Started", kind: "primary", iconAfter: "arrow", href: to("/getting-started") },
  { label: "Learn More", kind: "outline", href: to("/about") },
  { label: "Join Community", kind: "tinted", iconBefore: "zulip", href: "https://leanprover.zulipchat.com/#narrow/channel/479953-Physlib" },
  { label: "View Code", kind: "inverse", iconBefore: "github", href: "https://github.com/leanprover-community/physlib" },
];

// The three parts of the project. Declaration counts are from the Physlib Globe
// snapshot on physlib.io (December 2026).
// The Physlib Arena: where the questions that PhyslibFrontier works on come from. It
// leads the ways to contribute.
export const arena = {
  title: "Ask a question in the Physlib Arena",
  note: "Propose a physics question for AI agents to answer, and vote on others",
  href: `${site.arena}goals`,
};

// What digitalized physics makes possible: one sentence, and three uses.
export const why = {
  heading: "A new tool for physics",
  intro: "Once physics is written in Lean, a computer can check it, search it, and build on it.",
  uses: [
    { kind: "test", title: "Test a theory in minutes", note: "Change an assumption and verify which results still hold." },
    { kind: "compress", title: "Compress physics", note: "See how much follows from a few starting principles." },
    { kind: "verify", title: "Verified simulations", note: "Prove that the code computes the physics it claims to." },
  ],
};

// The three libraries, from the core outwards: two sentences on each, and one fact.
export const initiatives = [
  {
    name: "Physlib",
    body: "The definitions, conventions and theorems the community has agreed on. A maintainer reads and reviews every change.",
    fact: "14,581 definitions and theorems",
  },
  {
    name: "PhyslibAlpha",
    body: "A larger pool of results for anyone to build on. One person approves each change.",
    fact: "14,427 definitions and theorems",
  },
  {
    name: "PhyslibFrontier",
    body: "AI agents write the Lean and other agents review it. Each result comes with a written report, so that people can judge it.",
    fact: "Experimental, and being built now",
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
