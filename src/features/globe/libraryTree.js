// Turns the flat list of Lean files and their declarations into a tree organised by
// area of physics. Physlib, PhyslibAlpha and QuantumInfo are merged: a folder that
// exists in more than one of them becomes one node, which remembers how much of it
// has had full human review (Physlib and QuantumInfo) and how much is in PhyslibAlpha.

const AREA_NAMES = {
  QFT: "Quantum field theory",
  QuantumInfo: "Quantum information",
  Mathematics: "Mathematical methods",
  Particles: "Particle physics",
  ProbabilisticTheory: "Probabilistic theories",
  Meta: "Tooling",
  ForMathlib: "For Mathlib",
};

// Shorter names for the areas, tried in order when the full name does not fit on the
// ring. The abbreviations are the ones physlib.io uses.
const SHORT_NAMES = {
  QuantumMechanics: ["QM"],
  QFT: ["QFT"],
  QuantumInfo: ["QI"],
  ClassicalMechanics: ["CM"],
  CondensedMatter: ["CMT"],
  ClassicalFieldTheory: ["Classical fields", "CFT"],
  Particles: ["Particles"],
  ProbabilisticTheory: ["Probabilistic theory", "Probabilistic"],
  SpaceAndTime: ["Space"],
  StatisticalMechanics: ["Stat mech"],
  Electromagnetism: ["EM"],
  StringTheory: ["Strings"],
  Thermodynamics: ["Thermo"],
};

// Areas that always go by a shorter name on the ring, even when the full one would fit.
const RING_NAMES = { Mathematics: "Math" };

// "ClassicalFieldTheory" -> "Classical field theory"; known abbreviations are spelled out.
export function readable(name) {
  if (AREA_NAMES[name]) return AREA_NAMES[name];
  const words = name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").split(" ");
  return words.map((w, i) => (i === 0 || /^[A-Z0-9]+$/.test(w) ? w : w.toLowerCase())).join(" ");
}

function node(name, parent) {
  // `sources` are the paths in the repository that were merged into this node.
  return { name, label: readable(name), ring: RING_NAMES[name], short: SHORT_NAMES[name] || [], parent, children: [], count: 0, reviewed: 0, declarations: null, sources: [] };
}

// `files` maps a path such as "Physlib/Relativity/Tensors/Basic.lean" to its
// declarations, each `[name, kind, line]`.
export function buildTree(files) {
  const root = node("Physlib", null);
  for (const [path, declarations] of Object.entries(files)) {
    if (!declarations.length) continue;
    const [library, ...rest] = path.replace(/\.lean$/, "").split("/");
    // QuantumInfo has no area folder of its own, so it becomes one.
    const parts = library === "QuantumInfo" ? ["QuantumInfo", ...rest] : rest;
    const reviewed = library !== "PhyslibAlpha";
    const remember = (n, source) => n.sources.includes(source) || n.sources.push(source);
    // Each part's own path in the repository: a folder, or for the last part the file itself.
    const segments = path.split("/"), skip = segments.length - parts.length;
    let at = root;
    remember(root, library);
    parts.forEach((part, depth) => {
      let next = at.children.find((child) => child.name === part);
      if (!next) at.children.push((next = node(part, at)));
      at = next;
      remember(at, segments.slice(0, skip + depth + 1).join("/"));
    });
    at.declarations = (at.declarations || []).concat(declarations.map(([name, kind, line]) => ({ name, kind, line, path, reviewed })));
    for (let up = at; up; up = up.parent) {
      up.count += declarations.length;
      if (reviewed) up.reviewed += declarations.length;
    }
  }
  const sort = (n) => {
    n.children.sort((a, b) => b.count - a.count);
    n.children.forEach(sort);
  };
  sort(root);
  return root;
}

// The names from the root down to `n`, not counting the root: its address.
export function address(n) {
  const names = [];
  for (let at = n; at.parent; at = at.parent) names.unshift(at.name);
  return names;
}

export function findByAddress(root, names) {
  let at = root;
  for (const name of names) {
    const next = at.children.find((child) => child.name === name);
    if (!next) break;
    at = next;
  }
  return at;
}

// The people who have worked on a node, most surviving lines first. `data` is the
// contributors file: per path, a list of people (as indexes into `names` and `logins`)
// and, in step with it, how many current lines each wrote.
export function contributorsOf(n, data) {
  const lines = new Map();
  for (const source of n.sources) {
    (data.paths[source] || []).forEach((person, i) => lines.set(person, (lines.get(person) || 0) + (data.loc[source]?.[i] || 0)));
  }
  // The same person can appear under more than one name; a GitHub login identifies them.
  const people = new Map();
  for (const [person, count] of lines) {
    const key = data.logins[person] || data.names[person];
    const known = people.get(key) || { name: data.names[person], login: data.logins[person], lines: 0 };
    known.lines += count;
    people.set(key, known);
  }
  return [...people.values()].sort((a, b) => b.lines - a.lines);
}
