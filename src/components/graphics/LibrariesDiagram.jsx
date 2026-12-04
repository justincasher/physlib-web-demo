// How the three libraries relate, as a picture: Physlib at the core, PhyslibAlpha around
// it, and PhyslibFrontier as the outer ring, each named beside the rings.
// Sizes are in the drawing's own units, about one pixel each at full width.
const rows = [
  { y: 62, line: "M250 62H352", pin: [250, 62], name: "PhyslibFrontier", note: "Written and reviewed by AI agents" },
  { y: 150, line: "M243 150H352", pin: [243, 150], name: "PhyslibAlpha", note: "AI-driven results built on Physlib, with light human review" },
  { y: 238, line: "M190 180 248 238H352", pin: [190, 180], core: true, name: "Physlib", note: "The trusted foundation, reviewed by maintainers" },
];

// The same three for a phone: where each name sits, and the line from its ring to it.
const narrowRows = [
  { y: 50, line: "M194 50H246", pin: [194, 50], name: "PhyslibFrontier" },
  { y: 125, line: "M184 125H246", pin: [184, 125], name: "PhyslibAlpha" },
  { y: 200, line: "M140 142 198 200H246", pin: [140, 142], core: true, name: "Physlib" },
];

export default function LibrariesDiagram() {
  const label = rows.map((row) => `${row.name}. ${row.note}.`).reverse().join(" ");
  return (
    <>
      <svg className="libraries-diagram wide" viewBox="0 0 830 300" role="img" aria-label={label}>
        <circle className="frontier" cx="170" cy="150" r="140" />
        <circle className="alpha" cx="170" cy="150" r="95" />
        <circle className="core" cx="170" cy="150" r="50" />
        {rows.map((row) => (
          <g key={row.name}>
            <path className="rule" d={row.line} />
            <circle className={row.core ? "pin light" : "pin"} cx={row.pin[0]} cy={row.pin[1]} r="3.5" />
            <text className="name" x="366" y={row.y - 2}>{row.name}</text>
            <text className="note" x="366" y={row.y + 22}>{row.note}</text>
          </g>
        ))}
      </svg>
      {/* For a phone: the rings at the left and each name beside them, joined to its
          ring by a line, as on a wide screen. There is no room for the notes, which
          are in the list under the picture. */}
      <svg className="libraries-diagram narrow" viewBox="0 0 380 250" role="img" aria-label={label}>
        <circle className="frontier" cx="122" cy="125" r="118" />
        <circle className="alpha" cx="122" cy="125" r="80" />
        <circle className="core" cx="122" cy="125" r="42" />
        {narrowRows.map((row) => (
          <g key={row.name}>
            <path className="rule" d={row.line} />
            <circle className={row.core ? "pin light" : "pin"} cx={row.pin[0]} cy={row.pin[1]} r="3.5" />
            <text className="name" x="254" y={row.y + 6}>{row.name}</text>
          </g>
        ))}
      </svg>
    </>
  );
}
