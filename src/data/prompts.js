// The prompt library: the prompts themselves, and the preamble that can be copied with them.
import { site } from "../lib/site.js";

// Prepended when "Copy with preamble" is used, so a prompt pasted into a
// fresh agent session also carries the steps needed to turn its output into
// an actual Physlib contribution, not just the task itself.
export const PREAMBLE = `Before starting, set yourself up to contribute to Physlib:
1. Fork ${site.github} and clone the fork, with the original repository as the \`upstream\` remote (the GitHub Guide, ${site.origin}/gh-guide, has the commands).
2. Read README.md, AGENTS.md and AI-POLICY.md in the repository root, and the Getting Started guide (${site.origin}/getting-started) for how to install Lean, build the project, and the naming/docstring/style conventions we expect.
3. Create a new branch off the latest \`upstream/master\` for this change.
4. Run \`lake exe get_cache\`, then confirm \`lake build\` succeeds before you start.
5. Once done, confirm \`lake build\` still succeeds and \`lake exe lint_all\` passes, then show me the diff. After I review the diff, commit the work. I will write the pull request description. Once I give it to you, open the pull request against ${site.github} using my text. I will handle all communication with reviewers.

With that in mind:

`;

// Appended by new-ideas/api-map when a source material path/URL is set -
// omitted entirely otherwise, rather than pointing the agent at nothing.
function sourceSentence(source) {
  return source
    ? ` Use \`${source}\` as the source material to base this on.`
    : "";
}

export const PROMPTS = [
  {
    id: "explain",
    title: "Explain",
    category: "Understand",
    chipColor: "accent",
    summary:
      "Get a natural-language walkthrough of what the code in a folder does, how its pieces fit together, and where to start reading.",
    template: (folder) =>
      `Explain \`${folder}\` to me: what physical or mathematical topic it covers, how its main definitions and theorems relate to each other, and how it fits into the rest of Physlib. Point me to the key files/declarations to start reading.`,
  },
  {
    id: "new-ideas",
    title: "New ideas",
    category: "Research",
    chipColor: "warning",
    summary:
      "Have the agent compare a folder against the standard textbook treatment of its topic and come back with a prioritized list of what's missing.",
    template: (folder, source) =>
      `Research \`${folder}\` and its API map, if one exists, against the standard textbook/reference treatment of this topic.${sourceSentence(source)} Identify definitions, theorems, or edge cases that are missing and would be worth formalizing next, and explain why each one matters. Don't write any Lean code — just produce a prioritized list of suggestions.`,
  },
  {
    id: "physlib-alpha",
    title: "PhyslibAlpha",
    category: "Cleanup",
    chipColor: "danger",
    summary: "Improve any sections of code in PhyslibAlpha.",
    template: () =>
      `Search through /PhyslibAlpha. This is the staging ground for code which has been submitted without adhering to the rigorous quality standards of /Physlib. The code may be in the wrong subfolder location or proofs may be too long etc. Your job is to find a self contained piece of work from this folder, improve the code quality, and insert it into the correct place in /Physlib.`,
  },
  {
    id: "golf",
    title: "Golf",
    category: "Refactor",
    chipColor: "default",
    summary:
      "Shorten proofs that are longer than they need to be, without changing what they state — a good low-risk way to get familiar with a folder's style.",
    template: (folder) =>
      `Look at the proofs in \`${folder}\` and golf (shorten) any that are longer than necessary, without changing what they state. Preserve declaration names, types, and docstrings — only rewrite the proof term/tactic block. Run \`lake build\` afterwards to confirm nothing broke.`,
  },
  {
    id: "api-map",
    title: "API Map",
    category: "Docs",
    chipColor: "accent",
    summary:
      "Write or update an API map that explains the physics in a Lean folder and cites its formal results.",
    template: (folder, source) =>
      `Look at \`${folder}\` and write or update its API map in \`API-map.md\`. Follow \`docs/API_MAP_GUIDE.md\`. Explain the physics in this folder, close each claim with a numbered citation of the Lean declarations that formalize it (or [TODO] if it is not formalized yet), and list those declarations under Lean References and the literature under References. Check the result with \`lake exe api_map_lint\`.${sourceSentence(source)}`,
  },
  {
    id: "todo",
    title: "TODO",
    category: "New Code",
    chipColor: "success",
    summary:
      "Pick up an existing TODO comment in a folder and turn it into a complete, sorry-free proof, rather than starting a formalization from scratch.",
    template: (folder) =>
      `Look through any TODO comments in \`${folder}\` and formalize one of them properly, with a complete, sorry-free proof.`,
  },
];

// Folders aren't tracked as their own data — derive them from the import
// graph's file-level node names (e.g. "Physlib.ClassicalMechanics.Basic")
// by taking every proper dotted prefix, which is exactly the directory path.
export function deriveFolders(dotText) {
  const nodeRegex = /"([^"]+)"\s*\[/g;
  const folders = new Set(["Physlib"]);
  let m;
  while ((m = nodeRegex.exec(dotText)) !== null) {
    const parts = m[1].split(".");
    for (let i = 1; i < parts.length; i++) {
      folders.add(parts.slice(0, i).join("/"));
    }
  }
  return Array.from(folders).sort();
}
