// Lays a folder out as a treemap bent round a ring. A region of the ring is a span of
// radius and a span of angle (in turns); it is split again and again, down to single
// files, so that every piece has an area in proportion to how many declarations it holds.
// Each file is then filled with one small cell per declaration.

const TAU = 2 * Math.PI;
const arcLength = (r) => ((r.a1 - r.a0) * TAU * (r.r0 + r.r1)) / 2;

// Trims a region on all sides, to leave a gap between it and its neighbours.
function inset(region, gap) {
  const middle = (region.r0 + region.r1) / 2;
  const angle = gap / (TAU * middle);
  if (region.r1 - region.r0 < 3 * gap || region.a1 - region.a0 < 3 * angle) return region;
  return { r0: region.r0 + gap, r1: region.r1 - gap, a0: region.a0 + angle, a1: region.a1 - angle };
}

// Shares `region` among `items` in proportion to their counts. The items are halved
// into two groups of similar weight and the region is cut across its longer side, which
// keeps the pieces close to square.
function share(items, region, depth, out) {
  if (items.length === 1) return place(items[0], region, depth, out);
  const total = items.reduce((sum, item) => sum + item.count, 0);
  let first = 0, cut = 0;
  while (cut < items.length - 1 && first + items[cut].count / 2 < total / 2) first += items[cut++].count;
  if (cut === 0) first = items[cut++].count;
  const fraction = first / total;
  let one, two;
  if (arcLength(region) >= region.r1 - region.r0) {
    const at = region.a0 + fraction * (region.a1 - region.a0);
    one = { ...region, a1: at };
    two = { ...region, a0: at };
  } else {
    // Area grows with the square of the radius, so cut where the areas are in proportion.
    const at = Math.sqrt(region.r0 ** 2 + fraction * (region.r1 ** 2 - region.r0 ** 2));
    one = { ...region, r1: at };
    two = { ...region, r0: at };
  }
  share(items.slice(0, cut), one, depth, out);
  share(items.slice(cut), two, depth, out);
}

function place(node, region, depth, out) {
  if (node.name) out.regions.set(node, region);
  const parts = node.children || [];
  if (!parts.length) {
    out.files.push({ declarations: node.declarations, region });
    return;
  }
  // A folder can also hold declarations of its own, from a file with the same name.
  const items = node.declarations ? [...parts, { count: node.declarations.length, declarations: node.declarations }] : parts;
  share(items, inset(region, depth === 0 ? 1.1 : 0.5), depth + 1, out);
}

// Lays out `node` in `region`. Returns the region given to every folder and file
// (`regions`, by node) and the list of files to fill with cells (`files`).
export function layout(node, region, out = { regions: new Map(), files: [] }) {
  place(node, region, 0, out);
  return out;
}

// The largest a single cell may be, along either side. Without a limit, a folder with
// few declarations would fill its space with huge cells and look bigger than a folder
// with many.
export const MAX_CELL = 7;

// The cells for the declarations of one file: a grid of rows (along the radius) and
// columns (along the angle) inside the file's region, packed from its inner corner.
// Calls `each(declaration, cell)`.
export function cells(file, each) {
  const { declarations, region } = file;
  const n = declarations.length;
  const width = arcLength(region), height = region.r1 - region.r0;
  const rows = Math.max(1, Math.min(n, Math.round(Math.sqrt((n * height) / Math.max(width, 0.01)))));
  const columns = Math.ceil(n / rows);
  const tall = Math.min(height / rows, MAX_CELL), wide = Math.min(width / columns, MAX_CELL);
  // When the cells fill the region, rows are spaced so that each has the same area.
  const full = tall === height / rows;
  const edge = (row) => (full ? Math.sqrt(region.r0 ** 2 + (row / rows) * (region.r1 ** 2 - region.r0 ** 2)) : region.r0 + row * tall);
  const middle = (region.r0 + region.r1) / 2;
  for (let k = 0; k < n; k++) {
    const row = Math.floor(k / columns), column = k % columns;
    const turn = wide / (TAU * middle);
    each(declarations[k], { r0: edge(row), r1: edge(row + 1), a0: region.a0 + column * turn, a1: region.a0 + (column + 1) * turn });
  }
}

// Whether the point at radius `r` and angle `a` (in turns) lies in `region`.
export const contains = (region, r, a) => r >= region.r0 && r <= region.r1 && a >= region.a0 && a <= region.a1;
