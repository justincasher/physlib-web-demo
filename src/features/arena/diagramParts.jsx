// The pieces the two diagrams on the Arena's About page are drawn from. Each diagram is
// an SVG laid out by hand in its own units, one unit to a pixel at full width, so text
// sizes here are the sizes on screen.

// Lines of text set one under the other. `anchor` is "start", "middle" or "end".
export function Lines({ className, x, y, lines, step = 17, anchor = "start" }) {
  return (
    <text className={className} x={x} y={y} textAnchor={anchor}>
      {[].concat(lines).map((line, i) => (
        <tspan key={i} x={x} dy={i ? step : 0}>{line}</tspan>
      ))}
    </text>
  );
}

// A line through the given points, ending in a small arrowhead unless `head` is false.
// The head is drawn as a shape, not an SVG marker, so no ids have to be kept unique
// between the wide and narrow drawings of one diagram.
export function Arrow({ points, kind = "", head = true }) {
  const d = points.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("");
  const [x1, y1] = points[points.length - 2];
  const [x2, y2] = points[points.length - 1];
  const length = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / length;
  const uy = (y2 - y1) / length;
  const bx = x2 - ux * 7;
  const by = y2 - uy * 7;
  return (
    <g>
      <path className={`dg-line ${kind}`} d={d} />
      {head && <polygon className={`dg-head ${kind}`} points={`${x2},${y2} ${bx - uy * 3.2},${by + ux * 3.2} ${bx + uy * 3.2},${by - ux * 3.2}`} />}
    </g>
  );
}

// A box with a centred title and, under it, quieter lines. The text is centred in the
// box's height, whatever the number of lines.
export function Box({ x, y, w, h, kind = "", title, sub = [], mono = false }) {
  const titles = [].concat(title);
  const top = y + (h - (17 * (titles.length + sub.length) - 3)) / 2 + 12;
  return (
    <g>
      <rect className={`dg-box ${kind}`} x={x} y={y} width={w} height={h} rx="8" />
      <Lines className={mono ? "dg-title dg-mono" : "dg-title"} x={x + w / 2} y={top} lines={titles} anchor="middle" />
      {sub.length > 0 && <Lines className="dg-sub" x={x + w / 2} y={top + 17 * titles.length} lines={sub} anchor="middle" />}
    </g>
  );
}

// What a person says: text set from the left in a plain outline. `rows` makes the
// outline taller than the text needs, so that neighbouring quotes end on one line.
export function Quote({ x, y, w, lines, rows = lines.length }) {
  return (
    <g>
      <rect className="dg-box quote" x={x} y={y} width={w} height={18 * rows + 18} rx="8" />
      <Lines className="dg-sub" x={x + 10} y={y + 24} lines={lines} step={18} />
    </g>
  );
}

// A box with a heading and a few lines of description, set from the left.
// It is 44 high plus 18 for each line.
export function Card({ x, y, w, kind = "", title, lines }) {
  return (
    <g>
      <rect className={`dg-box ${kind}`} x={x} y={y} width={w} height={44 + 18 * lines.length} rx="8" />
      <text className="dg-card-title" x={x + 14} y={y + 26}>{title}</text>
      <Lines className="dg-sub" x={x + 14} y={y + 47} lines={lines} step={18} />
    </g>
  );
}

// A person: a head and shoulders with the name underneath. `x` is the centre and `y`
// the top of the head. The figure is 35 high and the name sits 53 below `y`.
export function Person({ x, y, kind = "", name }) {
  return (
    <g>
      <circle className={`dg-person ${kind}`} cx={x} cy={y + 8} r="8" />
      <rect className={`dg-person ${kind}`} x={x - 15} y={y + 18} width="30" height="17" rx="8.5" />
      <text className="dg-name" x={x} y={y + 53} textAnchor="middle">{name}</text>
    </g>
  );
}

// Several people at once: two smaller figures side by side over one name.
export function People({ x, y, name }) {
  return (
    <g>
      {[-11, 11].map((dx) => (
        <g key={dx}>
          <circle className="dg-person" cx={x + dx} cy={y + 6} r="6" />
          <rect className="dg-person" x={x + dx - 10} y={y + 14} width="20" height="13" rx="6.5" />
        </g>
      ))}
      <text className="dg-name" x={x} y={y + 49} textAnchor="middle">{name}</text>
    </g>
  );
}

// A dashed outline around the things that live in one repository.
export function Group({ x, y, w, h }) {
  return <rect className="dg-group" x={x} y={y} width={w} height={h} rx="10" />;
}
