import { seeded } from "../../lib/random.js";

// The three libraries drawn as three states of matter: Frontier is a gas of loose
// results, PhyslibAlpha a liquid that is settling, Physlib an ordered crystal.
function lattice() {
  const points = [];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 10; col++) {
      points.push({ x: 38 + col * 36 + (row % 2) * 18, y: 42 + row * 36, row, col });
    }
  }
  return points;
}

function build(phase) {
  const rand = seeded({ crystal: 3, liquid: 11, gas: 23 }[phase]);
  if (phase === "gas") {
    const atoms = Array.from({ length: 24 }, () => {
      const angle = rand.between(0, Math.PI * 2);
      const speed = rand.between(14, 34);
      return { x: rand.between(30, 370), y: rand.between(30, 270), dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, accent: rand() < 0.25 };
    });
    return { atoms, bonds: [] };
  }
  const jitter = phase === "liquid" ? 13 : 0;
  const atoms = lattice().map((p) => ({ x: p.x + rand.between(-jitter, jitter), y: p.y + rand.between(-jitter, jitter), accent: rand() < (phase === "crystal" ? 0.1 : 0.16) }));
  const reach = phase === "liquid" ? 31 : 42;
  const bonds = [];
  for (let i = 0; i < atoms.length; i++) {
    for (let j = i + 1; j < atoms.length; j++) {
      const d = Math.hypot(atoms[i].x - atoms[j].x, atoms[i].y - atoms[j].y);
      if (d < reach) bonds.push([atoms[i], atoms[j]]);
    }
  }
  return { atoms, bonds };
}

export default function PhaseGraphic({ phase }) {
  const { atoms, bonds } = build(phase);
  return (
    <svg className="phase-graphic" viewBox="0 0 400 300" aria-hidden="true">
      {bonds.map(([a, b], i) => (
        <path key={i} className="phase-bond" d={`M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}`} />
      ))}
      {atoms.map((a, i) => (
        <g key={i} className={a.accent ? "phase-atom phase-atom-accent" : "phase-atom"}>
          {a.dx !== undefined && <path d={`M${a.x.toFixed(1)} ${a.y.toFixed(1)}l${(-a.dx).toFixed(1)} ${(-a.dy).toFixed(1)}`} />}
          <circle cx={a.x.toFixed(1)} cy={a.y.toFixed(1)} r={phase === "gas" ? 4.5 : 5} />
        </g>
      ))}
    </svg>
  );
}
