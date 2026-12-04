// Geometry for the ring chart on the Globe page. Angles are in turns (0 to 1),
// starting at the top and going clockwise.
const point = (radius, turn) => [radius * Math.sin(turn * 2 * Math.PI), -radius * Math.cos(turn * 2 * Math.PI)];

// The SVG path of a ring segment between two radii and two angles.
export function segment(inner, outer, from, to) {
  // A full circle cannot be drawn as one arc, so stop a hair short.
  const end = Math.min(to, from + 0.99999);
  const large = end - from > 0.5 ? 1 : 0;
  const [ax, ay] = point(outer, from), [bx, by] = point(outer, end);
  const [cx, cy] = point(inner, end), [dx, dy] = point(inner, from);
  const f = (v) => v.toFixed(2);
  return `M${f(ax)} ${f(ay)}A${outer} ${outer} 0 ${large} 1 ${f(bx)} ${f(by)}L${f(cx)} ${f(cy)}A${inner} ${inner} 0 ${large} 0 ${f(dx)} ${f(dy)}Z`;
}

// Splits the span from `from` to `to` among `items` in proportion to `size(item)`.
export function divide(items, size, from = 0, to = 1) {
  const total = items.reduce((sum, item) => sum + size(item), 0) || 1;
  let at = from;
  return items.map((item) => {
    const start = at;
    at += ((to - from) * size(item)) / total;
    return { item, from: start, to: at };
  });
}

// An open arc along a slice at the given radius, for setting a line of its name along
// the curve. In the lower half of the ring the arc runs the other way, so the name is
// never upside down. `room` is the length of the arc, to check that the text fits.
export function nameArc(radius, slice) {
  const lower = isLower(slice);
  const [ax, ay] = point(radius, lower ? slice.to : slice.from), [bx, by] = point(radius, lower ? slice.from : slice.to);
  const large = slice.to - slice.from > 0.5 ? 1 : 0;
  return { d: `M${ax.toFixed(2)} ${ay.toFixed(2)}A${radius} ${radius} 0 ${large} ${lower ? 0 : 1} ${bx.toFixed(2)} ${by.toFixed(2)}`, room: 2 * Math.PI * radius * (slice.to - slice.from) };
}

// Whether the middle of a slice is in the lower half of the ring.
export function isLower(slice) {
  const middle = (slice.from + slice.to) / 2;
  return middle > 0.25 && middle < 0.75;
}
