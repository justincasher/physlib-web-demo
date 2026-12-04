// A small diagram for each area of physics on the home page, keyed by the area's
// folder name in the library. Each area has a few diagrams drawn (see `areaDiagrams`
// at the bottom); `CHOSEN` says which one is shown, and `variant` overrides it.
// Drawings are on a 64 x 64 grid. Class "hl" takes the accent colour, "faint" is grey,
// "solid" is filled with ink, and "hl fill" is filled with the accent.

const dots = (points, className, r = 3) => points.map(([x, y]) => <circle key={`${x}-${y}`} className={className} cx={x} cy={y} r={r} />);
// A wavy line of `count` half-waves starting at (x, y), each `step` wide and `height` tall.
const wavy = (x, y, step, height, count) => `M${x} ${y}q${step / 2} ${-height} ${step} 0${`t${step} 0`.repeat(count - 1)}`;
// The six corners of a hexagon centred on (32, 32).
const hexagon = [0, 1, 2, 3, 4, 5].map((k) => [32 + 18 * Math.sin((k * Math.PI) / 3), 32 - 18 * Math.cos((k * Math.PI) / 3)]);
// A small field of arrows that turns as it crosses the picture.
const arrows = [14, 32, 50].flatMap((y, row) => [14, 32, 50].map((x, column) => {
  const angle = (row - column) * 0.7 - 0.5, dx = 6 * Math.cos(angle), dy = 6 * Math.sin(angle);
  return `M${(x - dx).toFixed(1)} ${(y - dy).toFixed(1)}L${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}m${(-3.5 * Math.cos(angle - 0.6)).toFixed(1)} ${(-3.5 * Math.sin(angle - 0.6)).toFixed(1)}L${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}l${(-3.5 * Math.cos(angle + 0.6)).toFixed(1)} ${(-3.5 * Math.sin(angle + 0.6)).toFixed(1)}`;
}));

// The path of a charged particle in a magnetic field: a circle that tightens into a
// spiral as the particle loses energy. Drawn around (cx, cy) from radius `from` at angle
// `start` (radians) down to radius `to`, over `turns` turns; `way` is 1 for clockwise.
function spiral(cx, cy, from, to, start, turns, way = 1) {
  const steps = Math.ceil(turns * 40);
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, angle = start + way * t * turns * 2 * Math.PI, radius = from + (to - from) * t;
    d += `${i ? "L" : "M"}${(cx + radius * Math.cos(angle)).toFixed(1)} ${(cy + radius * Math.sin(angle)).toFixed(1)}`;
  }
  return d;
}

const diagrams = {
  // A pendulum.
  ClassicalMechanics: (
    <>
      <path d="M16 10h32" />
      <path className="faint" d="M32 10v38M18 47q14 8 28 0" />
      <path d="M32 10 46 43" />
      <circle className="hl fill" cx="46" cy="43" r="5" />
    </>
  ),
  // Field lines between two opposite charges.
  Electromagnetism: (
    <>
      <path d="M17 32h30M15 28q17-19 34 0M15 36q17 19 34 0" />
      <path className="faint" d="M11 27q21-38 42 0M11 37q21 38 42 0" />
      <circle className="hl fill" cx="12" cy="32" r="5.5" />
      <circle className="solid" cx="52" cy="32" r="5.5" />
      <path className="sign" d="M9.5 32h5M12 29.5v5M49.5 32h5" />
    </>
  ),
  // A light cone, with the path of something at rest through its tip.
  Relativity: (
    <>
      <path d="M14 12 50 52M50 12 14 52" />
      <ellipse cx="32" cy="12" rx="18" ry="4" />
      <ellipse cx="32" cy="52" rx="18" ry="4" />
      <path className="hl" d="M32 56V8" />
      <circle className="hl fill" cx="32" cy="32" r="3" />
    </>
  ),
  // The harmonic oscillator: a parabolic potential, its evenly spaced energy levels
  // (the lowest sits half a step above the bottom), and the ground-state wavefunction.
  QuantumMechanics: (
    <>
      <path d="M10 10q22 84 44 0" />
      <path className="faint" d="M23.3 45.5h17.4M17 32.5h30M12.6 19.5h38.8" />
      <path className="hl" d="M23.3 45.5c4 0 5.5-10 8.7-10s4.7 10 8.7 10" />
    </>
  ),
  // A Feynman diagram: two particles exchanging a photon.
  QFT: (
    <>
      <path d="M6 12 19 32 6 52M58 12 45 32 58 52" />
      <path className="hl" d={wavy(19, 32, 4.33, 5, 6)} />
      {dots([[19, 32], [45, 32]], "solid", 2.5)}
    </>
  ),
  // The track of a charged particle in a detector's magnetic field: it curves, and as
  // it loses energy the curve tightens into a spiral.
  Particles: (
    <>
      <path className="hl" d={spiral(36, 32, 31.6, 3, 2.536, 2.25)} />
      <circle className="solid" cx="10" cy="50" r="3.4" />
    </>
  ),
  // Spins on a lattice, some up and some down.
  StatisticalMechanics: (
    <>
      {[16, 32, 48].flatMap((y, row) => [16, 32, 48].map((x, column) => {
        const up = [1, 0, 1, 1, 1, 0, 0, 1, 1][row * 3 + column];
        return <path key={`${x}-${y}`} className={up ? "hl" : undefined} d={up ? `M${x} ${y + 6}v-12m-3.5 3.5 3.5-3.5 3.5 3.5` : `M${x} ${y - 6}v12m-3.5-3.5 3.5 3.5 3.5-3.5`} />;
      }))}
    </>
  ),
  // A honeycomb lattice, as in graphene.
  CondensedMatter: (
    <>
      <path d={`M${hexagon.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`} />
      <path d={hexagon.map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}l${((x - 32) * 0.5).toFixed(1)} ${((y - 32) * 0.5).toFixed(1)}`).join("")} />
      {dots(hexagon.filter((_, k) => k % 2 === 0), "hl fill")}
      {dots(hexagon.filter((_, k) => k % 2 === 1), "solid")}
    </>
  ),
  // The Bloch sphere: the state of one qubit.
  QuantumInfo: (
    <>
      <circle cx="32" cy="32" r="20" />
      <ellipse className="faint" cx="32" cy="32" rx="20" ry="6" />
      <path className="faint" d="M32 3v58" />
      <path className="hl" d="M32 32 46 18" />
      <circle className="hl fill" cx="46" cy="18" r="3.5" />
    </>
  ),
  // The universe expanding from the Big Bang: a point at the left, widening with time.
  Cosmology: (
    <>
      <path d="M6 32C12 22 30 16 56 10M6 32C12 42 30 48 56 54" />
      <ellipse className="faint" cx="24" cy="32" rx="2.5" ry="10.5" />
      <ellipse className="faint" cx="40" cy="32" rx="4" ry="16.5" />
      <ellipse cx="56" cy="32" rx="5" ry="22" />
      <circle className="hl fill" cx="6" cy="32" r="2.6" />
    </>
  ),
  // A field: a value at every point along a line.
  ClassicalFieldTheory: (
    <>
      <path className="faint" d="M6 34h52M12.5 34v-11M25.5 34v11M38.5 34v-11M51.5 34v11" />
      <path className="hl" d={wavy(6, 34, 13, 22, 4)} />
    </>
  ),
  // A flame.
  Thermodynamics: (
    <>
      <path d="M32 6c10 12 16 20 16 31a16 16 0 0 1-32 0c0-11 6-19 16-31z" />
      <path className="hl fill" d="M32 31c5 6 7 9 7 13a7 7 0 0 1-14 0c0-4 2-7 7-13z" />
    </>
  ),
};

const shapes = {
  // A planet's orbit: an ellipse with the star at one focus (Kepler's first law).
  ClassicalMechanics: (
    <>
      <ellipse cx="32" cy="32" rx="25" ry="15" />
      <circle className="solid" cx="12" cy="32" r="4.5" />
      <circle className="hl fill" cx="54" cy="25" r="3.5" />
    </>
  ),
  // A light wave: the electric and magnetic fields rise and fall in step, at right
  // angles to each other (the second is drawn smaller, as if seen edge on).
  Electromagnetism: (
    <>
      <path className="faint" d="M4 32h56" />
      <path d={wavy(6, 32, 13, 36, 4)} />
      <path className="hl" d={wavy(6, 32, 13, 14, 4)} />
    </>
  ),
  // Space bent by a mass at its centre. (The familiar "rubber sheet" picture: an
  // analogy physicists use for a wide audience, not a literal diagram.)
  Relativity: (
    <>
      <path d="M6 12q26 10 52 0M6 52q26-10 52 0M12 6q10 26 0 52M52 6q-10 26 0 52" />
      <path className="faint" d="M6 24q26 14 52 0M6 40q26-14 52 0M24 6q14 26 0 52M40 6q-14 26 0 52" />
      <circle className="hl fill" cx="32" cy="32" r="5" />
    </>
  ),
  // The energy levels of hydrogen, which crowd together towards the top, and the atom
  // dropping from the second level to the first, giving off light.
  QuantumMechanics: (
    <>
      <path d="M10 54h28M10 24h28M10 18.4h28M10 16.5h28" />
      <path className="faint" d="M10 14h28" />
      <path className="hl" d="M24 24v30m-3.5-4 3.5 4 3.5-4" />
      <path className="hl" d={wavy(42, 39, 4, 5, 4)} />
    </>
  ),
  // A one-loop Feynman diagram: a particle briefly becoming a pair and back again.
  QFT: (
    <>
      <path d="M6 32h14M44 32h14" />
      <circle className="hl" cx="32" cy="32" r="12" />
      {dots([[20, 32], [44, 32]], "solid", 2.5)}
    </>
  ),
  // The Standard Model's table: twelve matter particles in three generations, and the
  // four force carriers beside them.
  Particles: (
    <>
      {[9, 22, 35, 48].flatMap((y) => [9, 22, 35].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="9" height="9" rx="2" />))}
      {[9, 22, 35, 48].map((y) => <rect key={y} className="hl fill" x="48" y={y} width="9" height="9" rx="2" />)}
    </>
  ),
  // A gas in a box.
  StatisticalMechanics: (
    <>
      <rect x="9" y="9" width="46" height="46" rx="3" />
      {dots([[20, 20], [44, 16], [30, 31], [17, 44], [47, 44], [38, 49]], "solid", 2.6)}
      <path className="hl" d="M27 18l8 5M44 30l-7 6" />
      {dots([[35, 23], [37, 36]], "hl fill", 2.6)}
    </>
  ),
  // Two energy bands with a gap between them.
  CondensedMatter: (
    <>
      <path className="faint" d="M8 32h48" />
      <path d="M8 54q24-26 48 0" />
      <path className="hl" d="M8 10q24 26 48 0" />
    </>
  ),
  // A two-qubit circuit: a gate on one wire controlling the other.
  QuantumInfo: (
    <>
      <path d="M6 22h52M6 44h52M24 22v27" />
      <circle className="solid" cx="24" cy="22" r="3.5" />
      <circle className="hl" cx="24" cy="44" r="5" />
      <rect className="hl" x="38" y="15" width="14" height="14" rx="2" />
    </>
  ),
  // Galaxies moving apart as space expands.
  Cosmology: (
    <>
      <circle className="faint" cx="32" cy="32" r="10" />
      <circle className="faint" cx="32" cy="32" r="19" />
      <circle cx="32" cy="32" r="27" />
      {dots([[32, 5], [57.7, 23.7], [47.9, 53.8], [16.1, 53.8], [6.3, 23.7]], "hl fill", 3.2)}
      <circle className="solid" cx="32" cy="32" r="2.5" />
    </>
  ),
  // A field of arrows: a direction at every point.
  ClassicalFieldTheory: (
    <>
      {arrows.map((d, i) => <path key={i} className={i === 4 ? "hl" : undefined} d={d} />)}
    </>
  ),
  // Heat rising from a hot surface.
  Thermodynamics: (
    <>
      <path d="M10 54h44" />
      <path className="hl" d={[20, 32, 44].map((x) => `M${x} 46c-5-6 5-10 0-16s5-10 0-16`).join("")} />
    </>
  ),
};

const more = {
  // A mass on a spring.
  ClassicalMechanics: (
    <>
      <path d="M8 14v36" />
      <path d="M8 32h5l3-8 5 16 5-16 5 16 5-16 3 8h4" />
      <rect className="hl fill" x="43" y="23" width="15" height="18" rx="2" />
    </>
  ),
  // A bar magnet and its field, looping from one pole round to the other.
  Electromagnetism: (
    <>
      <path d="M25 27C17 10 47 10 39 27M25 37C17 54 47 54 39 37" />
      <path className="faint" d="M21 28C3 0 61 0 43 28M21 36C3 64 61 64 43 36M4 32h14M46 32h14" />
      <rect className="hl fill" x="20" y="27" width="12" height="10" />
      <path className="solid" d="M32 27h12v10H32z" />
    </>
  ),
  // Light bending as it passes a mass.
  Relativity: (
    <>
      <path className="faint" d="M4 18h56" />
      <path className="hl" d="M4 18q32 1 56 20" />
      <circle className="solid" cx="34" cy="42" r="8" />
    </>
  ),
  // The double-slit experiment: waves spreading from two gaps in a wall.
  QuantumMechanics: (
    <>
      <path className="faint" d="M8 10v44M15 10v44" />
      <path d="M24 6v16M24 28v8M24 42v16" />
      <path className="hl" d="M24 19a6 6 0 0 1 0 12M24 13a12 12 0 0 1 0 24M24 33a6 6 0 0 1 0 12M24 27a12 12 0 0 1 0 24" />
    </>
  ),
  // The "Mexican hat" potential, with the field settled in one of its dips.
  QFT: (
    <>
      <path d="M6 10c4 34 9 44 15 44s8-18 11-18 5 18 11 18 11-10 15-44" />
      <circle className="hl fill" cx="43" cy="48" r="4.5" />
    </>
  ),
  // Three quarks bound together inside a proton.
  Particles: (
    <>
      <circle cx="32" cy="32" r="25" />
      <path className="faint" d="M32 17 19 41h26z" />
      <circle className="hl fill" cx="32" cy="17" r="5" />
      <circle className="solid" cx="19" cy="41" r="5" />
      <circle className="solid" cx="45" cy="41" r="5" />
    </>
  ),
  // A gas let through a gap into the empty half of its box: it spreads until it fills it.
  StatisticalMechanics: (
    <>
      <rect x="8" y="12" width="48" height="40" rx="2" />
      <path d="M32 12v14M32 38v14" />
      {dots([[14, 19], [22, 17], [17, 27], [26, 25], [13, 35], [21, 37], [27, 33], [15, 45], [24, 46]], "solid", 2)}
      {dots([[37, 32], [45, 26], [47, 40]], "hl fill", 2)}
    </>
  ),
  // An electron wave passing through a crystal.
  CondensedMatter: (
    <>
      {dots([14, 32, 50].flatMap((y) => [14, 32, 50].map((x) => [x, y])), "solid", 2.6)}
      <path className="hl" d={wavy(5, 23, 9, 9, 6)} />
      <path className="hl" d={wavy(5, 41, 9, 9, 6)} />
    </>
  ),
  // Two entangled qubits: measuring one fixes the other.
  QuantumInfo: (
    <>
      <circle cx="15" cy="32" r="10" />
      <circle cx="49" cy="32" r="10" />
      <path className="hl" d={wavy(25, 32, 3.5, 5, 4)} />
      <path d="M15 37V27m-3 3 3-3 3 3M49 27v10m-3-3 3 3 3-3" />
    </>
  ),
  // The sky map of the afterglow of the Big Bang.
  Cosmology: (
    <>
      <ellipse cx="32" cy="32" rx="27" ry="16" />
      <path className="faint" d="M5 32h54M32 16v32" />
      <path className="hl" d="M14 28q4-5 9-2t7 0M36 38q5 4 10 0t6-3M38 24q3 3 7 1" />
    </>
  ),
  // Ripples spreading from a point.
  ClassicalFieldTheory: (
    <>
      <circle className="hl" cx="32" cy="32" r="9" />
      <circle cx="32" cy="32" r="18" />
      <circle className="faint" cx="32" cy="32" r="27" />
      <circle className="hl fill" cx="32" cy="32" r="2.8" />
    </>
  ),
  // A gas in a cylinder, pushing a piston.
  Thermodynamics: (
    <>
      <path d="M16 10v44h32V10" />
      <path className="hl" d="M16 28h32M32 28V6" />
      {dots([[24, 38], [38, 36], [32, 46]], "solid", 2.4)}
    </>
  ),
};

// What each diagram shows, in plain words, in the same order as the diagrams. Shown when
// the pointer rests on a diagram, so that a reader who is not a physicist can tell what
// they are looking at.
export const diagramCaptions = {
  ClassicalMechanics: ["A swinging pendulum", "A planet orbiting a star", "A weight bouncing on a spring"],
  Electromagnetism: ["The electric field between a positive and a negative charge", "A light wave, made of electric and magnetic fields", "The magnetic field around a bar magnet"],
  Relativity: ["A light cone: everywhere a flash of light can reach, and nothing can get outside it", "Space curved by a massive object", "Starlight bending as it passes a massive object"],
  QuantumMechanics: ["A particle trapped in a well can only have certain energies", "The energy levels of a hydrogen atom, and light given off in a jump between two", "The double-slit experiment: a particle behaving as a wave"],
  QFT: ["A Feynman diagram: two particles pushing each other apart by exchanging light", "A Feynman diagram with a loop: a particle briefly turning into a pair", "The potential behind the Higgs mechanism"],
  Particles: ["The three quarks inside a proton", "The table of elementary particles", "The track of a charged particle spiralling in a magnet"],
  StatisticalMechanics: ["Atomic magnets in a material, some pointing up and some down", "The molecules of a gas in a box", "A gas spreading out to fill its box"],
  CondensedMatter: ["The honeycomb of atoms in graphene", "The energies electrons can and cannot have in a solid", "An electron moving as a wave through a crystal"],
  QuantumInfo: ["The state of a quantum bit, as a point on a sphere", "A small quantum circuit", "Two entangled quantum bits"],
  Cosmology: ["The universe expanding from the Big Bang", "Galaxies moving apart as the universe expands", "A map of the oldest light in the sky"],
  ClassicalFieldTheory: ["A field: a quantity with a value at every point", "A field with a direction at every point", "Ripples spreading from a point"],
  Thermodynamics: ["A flame", "Heat rising from a hot surface", "A gas pushing a piston"],
};

// The diagrams on offer for each area, in order.
export const areaDiagrams = Object.fromEntries(Object.keys(diagrams).map((name) => [name, [diagrams[name], shapes[name], more[name]]]));
// Particle physics leads with the three quarks.
areaDiagrams.Particles.reverse();

// The diagram shown for each area: the first, unless listed here.
const CHOSEN = { QuantumMechanics: 1, StatisticalMechanics: 1, Thermodynamics: 1, ClassicalFieldTheory: 1 };

export default function AreaIcon({ name, variant = CHOSEN[name] ?? 0 }) {
  return (
    <svg className="area-icon" viewBox="0 0 64 64" role="img" aria-label={diagramCaptions[name]?.[variant]}>
      <title>{diagramCaptions[name]?.[variant]}</title>
      {areaDiagrams[name]?.[variant] ?? areaDiagrams[name]?.[0]}
    </svg>
  );
}
