// The Dependency Graphs page (/dependencies): which modules a view shows, how a view is
// written in the page's address, and how it is described in words.
import { ROOT_MODULE, SPACE_MODULE } from "./dependency-graph.mjs";

// A selection is { sources, targets }: two lists of module names.
export const defaultSelection = { sources: [], targets: [ROOT_MODULE] };
export const spaceSelection = { sources: [SPACE_MODULE], targets: [ROOT_MODULE] };

// An edge "A" -> "B" in my_graph.dot means "A is imported by B". So walking
// edges forwards from a module finds everything that builds on it, and
// walking them backwards finds everything it needs.
export const premadeViews = [
  { label: "Everything", selection: defaultSelection },
  { label: "Everything Built on Space", selection: spaceSelection },
  {
    label: "Proof of Wick's Theorem",
    selection: {
      sources: [
        "Physlib.SpaceAndTime.SpaceTime.Basic",
        "Physlib.Mathematics.List.InsertIdx",
        "Physlib.Mathematics.Fin",
        "Physlib.QFT.PerturbationTheory.CreateAnnihilate",
      ],
      targets: ["Physlib.QFT.PerturbationTheory.WickAlgebra.WicksTheorem"],
    },
  },
  {
    label: "1D Quantum Harmonic Oscillator",
    selection: {
      sources: [],
      targets: ["Physlib.QuantumMechanics.HarmonicOscillator.OneDimension.TISE"],
    },
  },
];

function parseUrlParam(param, fallback) {
  if (param === null) return fallback;
  return param.split(",").map((name) => name.trim()).filter(Boolean);
}

// What the address's query ("?sources=…&targets=…&subject=…&module=…") asks for.
export function readDependenciesSearch(search) {
  const params = new URLSearchParams(search);
  return {
    selection: {
      sources: parseUrlParam(params.get("sources"), defaultSelection.sources),
      targets: parseUrlParam(params.get("targets"), defaultSelection.targets),
    },
    subject: params.get("subject"),
    module: params.get("module"),
  };
}

// A shared link restores the preset, expanded subject and selected module.
export function selectionHref({ sources, targets }, subject = null, module = null) {
  const list = (names) => names.map(encodeURIComponent).join(",");
  const base = `/dependencies?sources=${list(sources)}&targets=${list(targets)}`;
  return base + (subject ? "&subject=" + encodeURIComponent(subject) : "")
    + (module ? "&module=" + encodeURIComponent(module) : "");
}

export function sameSelection(a, b) {
  const key = (names) => [...names].sort().join(",");
  return key(a.sources) === key(b.sources) && key(a.targets) === key(b.targets);
}

export function shortName(name) {
  return name === ROOT_MODULE ? name : name.replace(/^Physlib\./, "");
}

function nameList(names) {
  const shown = names.slice(0, 2).map(shortName).join(", ");
  return names.length > 2 ? `${shown} and ${names.length - 2} more` : shown;
}

export function describeSelection({ sources, targets }) {
  const allTargets = targets.length === 0 || (targets.length === 1 && targets[0] === ROOT_MODULE);
  if (sources.length === 0 && allTargets) return "Every module in Physlib";
  if (sources.length === 0) return `Everything needed by ${nameList(targets)}`;
  if (allTargets) return `Everything built on ${nameList(sources)}`;
  return `Everything between ${nameList(sources)} and ${nameList(targets)}`;
}

// The names a link asks for that the graph does not have. A shared link can outlive the
// modules it names (files get moved and renamed).
export function missingModules(known, { sources, targets }) {
  const names = new Set(known);
  return [...new Set([...sources, ...targets])].filter((name) => !names.has(name));
}

// The subject shown in "Subject Dependencies" before the reader has chosen one.
export function initialFocus(selection) {
  if (sameSelection(selection, spaceSelection)) return "SpaceAndTime";
  return selection.targets.find((name) => name !== ROOT_MODULE)?.split(".")[1] ?? "QuantumMechanics";
}

// The subject a module belongs to: the second part of its name.
export const subjectOfModule = (name) => name.split(".")[1] ?? ROOT_MODULE;
