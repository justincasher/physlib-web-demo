// The moving pictures in the opening band of the home page, one for each use of Physlib,
// all drawn on a canvas from many fine lines:
//   test      a theory checked against measurements (`wave`). The faint curves are what
//             it predicts, a dying oscillation, for every value of one assumption; the
//             bold curve is the value being tried, which sweeps to and fro and turns blue
//             only while it passes through the measurements
//   compress  a web of results that all follows from three of them (`web`). Each result
//             is a point, joined to the ones nearest it. Starting from three principles,
//             the web lights up step by step, each point lit by a neighbour; then it dims
//             back the same way until only the three are left
//   verify    exact orbits round a star, each planet keeping to its ellipse, and one
//             unchecked orbit spiralling away (`orbits`)
// The About page has still pictures drawn in the same manner (`rocket`, `measured`, `system`,
// `impact`),
// run with `startUse(canvas, null, look)`.
// `startUse(canvas, kind, look)` runs one and returns a function that stops it. It only
// runs while on screen; with reduced motion it draws a single still frame.
const usual = { test: "wave", compress: "web", verify: "orbits" };

const BLUE = "36, 99, 235", INK = "14, 23, 34", GREY = "150, 160, 174";
const TURN = 2 * Math.PI;
// For the pictures on a dark band: the pale line colour and the lighter blue.
const CHALK = "233, 237, 242", SKY = "143, 180, 245";

// A bright ball for a dark band: a star, or with `ringed` a planet with a pale edge.
function glow(c, x, y, r, ringed = false) {
  const shade = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  shade.addColorStop(0, "#eaf2ff");
  shade.addColorStop(1, ringed ? "#5b8fe8" : "#8fb4f5");
  c.fillStyle = shade;
  c.beginPath();
  c.arc(x, y, r, 0, TURN);
  c.fill();
  if (!ringed) return;
  c.lineWidth = 1.5;
  c.strokeStyle = `rgb(${CHALK})`;
  c.stroke();
}

// A shaded ball, lit from the upper left.
function ball(c, x, y, r, dark = false) {
  const shade = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  shade.addColorStop(0, dark ? "#5b6b82" : "#8fb4f5");
  shade.addColorStop(1, dark ? "#0e1722" : "#1d4ed8");
  c.fillStyle = shade;
  c.beginPath();
  c.arc(x, y, r, 0, TURN);
  c.fill();
}

// The same "random" numbers every time, so a picture never changes between visits.
function dice(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let v = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

// Strokes a path through `points`.
function trace(c, points, colour, dash = [], offset = 0) {
  c.beginPath();
  points.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.setLineDash(dash);
  c.lineDashOffset = offset;
  c.strokeStyle = colour;
  c.stroke();
  c.setLineDash([]);
}

// A small filled or hollow dot.
function dot(c, x, y, r, colour, hollow = false) {
  c.beginPath();
  c.arc(x, y, r, 0, TURN);
  c.fillStyle = hollow ? "#fff" : colour;
  c.fill();
  if (hollow) {
    c.lineWidth = 1.5;
    c.strokeStyle = colour;
    c.stroke();
    c.lineWidth = 1;
  }
}

// Draws a theory being tested. `predict(x, value)` is what the theory gives, between 0 and
// 1, for x between 0 and 1; `values` is the range of the assumption, `truth` the value the
// measurements were made with, `near` how close a tried value must be to agree, `at` where
// the measurements were taken, and `curves` how many faint predictions to draw.
function testing(c, w, h, t, { predict, values: [low, high], truth, near, at, curves }) {
  const place = (x, y) => [w * 0.04 + x * w * 0.92, h * 0.9 - y * h * 0.78];
  const curve = (value) => Array.from({ length: 141 }, (_, k) => place(k / 140, predict(k / 140, value)));
  c.lineWidth = 1;
  for (let k = 0; k < curves; k++) trace(c, curve(low + ((high - low) * k) / (curves - 1)), `rgba(${BLUE}, 0.2)`);
  const tried = (low + high) / 2 + ((high - low) / 2) * Math.sin(t * 0.45), agrees = Math.abs(tried - truth) < near;
  c.lineWidth = 2.25;
  trace(c, curve(tried), agrees ? `rgb(${BLUE})` : `rgba(${GREY}, 1)`, agrees ? [] : [5, 5]);
  c.lineWidth = 1;
  // The measurements, each a little off the true curve, with its error bar.
  at.forEach((x, k) => {
    const [px, py] = place(x, predict(x, truth) + 0.028 * Math.sin(k * 12.9898)), bar = h * 0.045;
    trace(c, [[px, py - bar], [px, py + bar]], `rgba(${INK}, 0.6)`);
    dot(c, px, py, 3.4, agrees ? `rgb(${BLUE})` : `rgb(${INK})`);
  });
}

// The shape of the `web` picture, in shares of the width and height: points scattered
// evenly (none too close to another), each linked to its three nearest. Three of them,
// well apart, are the principles; `steps` is how many links a point is from the nearest
// principle, and `furthest` the largest such number.
const web = (() => {
  const random = dice(4), points = [], wide = 4 / 3;
  const apart = (a, b) => Math.hypot((a.x - b.x) * wide, a.y - b.y);
  for (let tries = 0; tries < 4000 && points.length < 86; tries++) {
    const point = { x: 0.04 + random() * 0.92, y: 0.05 + random() * 0.9 };
    if (points.every((other) => apart(point, other) > 0.105)) points.push(point);
  }
  const links = [], seen = new Set();
  points.forEach((point, i) => {
    const nearest = points.map((other, j) => [apart(point, other), j]).sort((a, b) => a[0] - b[0]).slice(1, 4);
    for (const [, j] of nearest) {
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (!seen.has(key)) links.push([point, points[j]]);
      seen.add(key);
    }
  });
  // The principles are the points nearest three chosen places; the rest are counted out
  // from them, one link at a time.
  let edge = [[0.2, 0.28], [0.8, 0.36], [0.46, 0.8]].map(([x, y]) => points.reduce((best, point) => (apart(point, { x, y }) < apart(best, { x, y }) ? point : best)));
  edge.forEach((point) => (point.steps = 0));
  let furthest = 0;
  while (edge.length) {
    const next = [];
    for (const [a, b] of links) {
      for (const [from, to] of [[a, b], [b, a]]) {
        if (edge.includes(from) && to.steps === undefined) {
          to.steps = from.steps + 1;
          furthest = to.steps;
          next.push(to);
        }
      }
    }
    edge = next;
  }
  // A point that no link reaches lights last.
  points.forEach((point) => (point.steps ??= furthest + 1));
  return { points, links, furthest };
})();

const steps = (count, from, to) => Array.from({ length: count }, (_, k) => from + ((to - from) * k) / (count - 1));

// A rocket seen a little from the side of its nose, so that the rings round its hull
// show as ellipses. `along` is how many lines run the length of the hull on the side
// facing us, and `round` where the rings go, from -1 at the tail to 1 at the nose.
function ship(c, w, h, { along, round }) {
  const R = 0.155, tilt = 0.4, ct = Math.cos(tilt), st = Math.sin(tilt), size = h * 0.66;
  // The hull's radius along its length: a pointed nose, a straight body, a narrowed tail.
  const radius = (x) => (x > 0.3 ? R * (1 - ((x - 0.3) / 0.7) ** 2) ** 0.62 : x > -0.55 ? R : R - (R - 0.112) * Math.min(1, (-0.55 - x) / 0.11));
  // A point `out` from the axis at `x`, turned `angle` round it (0 at the top, a quarter
  // turn facing us), as it falls on the page.
  const place = (x, out, angle) => [x * ct + out * Math.sin(angle) * st, -out * Math.cos(angle)];
  const line = (points, colour, width = 1) => { c.lineWidth = width / size; trace(c, points, colour); };
  const solid = (points, width = 1.5) => {
    c.beginPath();
    points.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = "#fff";
    c.fill();
    c.lineWidth = width / size;
    c.strokeStyle = `rgb(${INK})`;
    c.stroke();
  };
  const ink = `rgb(${INK})`, fine = `rgba(${BLUE}, 0.42)`, half = Math.PI;
  const lengths = steps(90, -0.66, 1);

  c.save();
  c.translate(w * 0.56, h * 0.5);
  c.rotate(-0.62);
  c.scale(size, size);
  c.lineJoin = "round";

  // The flame: a few fine lines closing to a point and fading to nothing. Nothing moves.
  for (let k = 0; k < 9; k++) {
    const across = (k / 8) * 2 - 1, pieces = 8;
    for (let piece = 0; piece < pieces; piece++) {
      const points = Array.from({ length: 5 }, (_, i) => {
        const s = (piece + i / 4) / pieces;
        return place(-0.87 - s * (0.56 - 0.18 * Math.abs(across)), 0.1 * across * (1 - s) ** 0.7 + Math.sin(s * 9 + k * 1.7) * 0.012 * s, 0);
      });
      line(points.map(([x, y]) => [x, -y]), `rgba(${BLUE}, ${(0.75 * (1 - (piece + 0.5) / pieces) ** 1.6).toFixed(3)})`);
    }
  }

  // A fin: a swept plate standing out from the tail.
  const fin = (angle) => solid([[-0.26, R], [-0.6, R + 0.27], [-0.78, R + 0.27], [-0.64, 0.115]].map(([x, out]) => place(x, out, angle)));
  // The two fins on the far side go under the hull.
  fin(half * 1.25);
  fin(half * 1.75);

  // The engine's bell, wider at its mouth, with flutes down it.
  const bell = (x) => 0.058 + (0.118 - 0.058) * ((-0.66 - x) / 0.21) ** 0.7, mouth = -0.87;
  const bellEdge = steps(12, -0.66, mouth);
  solid([...bellEdge.map((x) => place(x, bell(x), 0)), ...steps(13, 0, half).map((a) => place(mouth, bell(mouth), a)), ...[...bellEdge].reverse().map((x) => place(x, bell(x), half))]);
  for (const a of steps(3, half * 0.25, half * 0.75)) line(bellEdge.map((x) => place(x, bell(x), a)), fine);

  // The hull, then the lines along it and round it on the side facing us.
  solid([...lengths.map((x) => place(x, radius(x), 0)), ...[...lengths].reverse().map((x) => place(x, radius(x), half))]);
  for (const a of steps(along + 2, 0, half).slice(1, -1)) line(lengths.map((x) => place(x, radius(x), a)), fine);
  const ring = (x) => steps(25, 0, half).map((a) => place(x, radius(x), a));
  for (const x of round) line(ring(x), fine);
  // Where its stages join, and the base of the nose cone.
  for (const x of [-0.22, 0.3]) line(ring(x), ink, 1.5);
  line(ring(-0.55), ink, 1.5);

  // A window in the side facing us: a plain ring, glazed in pale blue.
  const [wx, wy] = place(0.5, radius(0.5), half / 2);
  c.beginPath();
  c.arc(wx, wy, 0.04, 0, TURN);
  c.fillStyle = "#dbe8fd";
  c.fill();
  c.lineWidth = 1.5 / size;
  c.strokeStyle = ink;
  c.stroke();

  // The two near fins go over the hull.
  fin(half * 0.25);
  fin(half * 0.75);
  c.restore();
}

// Two beams meeting head on at the middle of the picture, each a bundle of fine lines
// that closes to a point. `spread` is how wide each is at the edge, as a part of the height.
function beams(c, w, h, spread) {
  const cx = w / 2, cy = h / 2;
  c.lineWidth = 1;
  for (const side of [-1, 1]) {
    for (const off of steps(11, -1, 1)) trace(c, [[cx + side * w * 0.36, cy + off * h * spread], [cx + side * w * 0.05, cy + off * h * spread * 0.16], [cx, cy]], `rgba(${BLUE}, 0.4)`);
  }
}

// The path of a charged particle from (x, y): it leaves at the angle `turn` and bends by
// `bend` radians for every pixel it travels, for `length` pixels.
function track(x, y, turn, bend, length) {
  const points = [[x, y]], step = length / 40;
  for (let k = 0; k < 40; k++) {
    x += Math.cos(turn) * step;
    y += Math.sin(turn) * step;
    turn += bend * step;
    points.push([x, y]);
  }
  return points;
}

// A star, the rings of its orbits, and two planets, for a dark band. The whole picture
// leans a few degrees.
//   count    how many rings        flat     how flat they are seen (1 is from above)
//   lean     how far the picture is turned, in radians
//   reach    the radius of the outermost ring
function system(c, w, h, { count = 22, flat = 0.36, lean = -0.1, reach = w * 0.46 }) {
  const rings = steps(count, reach * 0.16, reach), held = [Math.round(count * 0.3), Math.round(count * 0.86)];
  // A point on ring k, `a` round it.
  const on = (k, a) => [rings[k] * Math.cos(a), rings[k] * flat * Math.sin(a)];
  c.save();
  c.translate(w / 2, h / 2);
  c.rotate(lean);
  c.lineWidth = 1;
  // The rings, dimmer the further out.
  rings.forEach((r, k) => {
    c.beginPath();
    c.ellipse(0, 0, r, r * flat, 0, 0, TURN);
    c.strokeStyle = `rgba(${SKY}, ${(0.52 - (0.34 * k) / count).toFixed(2)})`;
    c.stroke();
  });
  // Each planet, and the bright stretch of orbit it has just travelled.
  const planets = [[held[0], 3.55, 0.028], [held[1], 0.4, 0.038]];
  c.lineWidth = 1.75;
  for (const [k, a] of planets) {
    for (let piece = 0; piece < 10; piece++) trace(c, steps(6, a - 1.7 + piece * 0.17, a - 1.7 + (piece + 1) * 0.17).map((at) => on(k, at)), `rgba(${CHALK}, ${((piece + 1) / 10).toFixed(2)})`);
  }
  glow(c, 0, 0, h * 0.08);
  for (const [k, a, size] of planets) glow(c, ...on(k, a), h * size, true);
  c.restore();
}

const sketches = {
  wave: (c, w, h, t) => testing(c, w, h, t, { predict: (x, pitch) => 0.5 + 0.47 * Math.exp(-2.1 * x) * Math.cos(TURN * pitch * x), values: [2, 4], truth: 3.1, near: 0.06, at: steps(12, 0.04, 0.96), curves: 13 }),

  // Kepler orbits: one ellipse turned through many angles about the star at its focus.
  orbits(c, w, h, t) {
    const fx = w / 2, fy = h / 2, a = Math.min(w, h) * 0.31, e = 0.55, b = a * Math.sqrt(1 - e * e), orbits = 28;
    const at = (turn, E, grow = 1) => {
      const x = a * (Math.cos(E) - e) * grow, y = b * Math.sin(E) * grow;
      return [fx + x * Math.cos(turn) - y * Math.sin(turn), fy + x * Math.sin(turn) + y * Math.cos(turn)];
    };
    // Where a planet is at a given time: solve Kepler's equation M = E - e sin E.
    const anomaly = (M) => {
      let E = M;
      for (let k = 0; k < 5; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      return E;
    };
    c.lineWidth = 1;
    for (let o = 0; o < orbits; o++) {
      const turn = (o / orbits) * TURN + t * 0.02;
      c.beginPath();
      for (let s = 0; s <= 72; s++) {
        const [x, y] = at(turn, (s / 72) * TURN);
        if (s) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.strokeStyle = `rgba(${BLUE}, 0.42)`;
      c.stroke();
    }
    // An unchecked simulation gains a little energy every step, and spirals away.
    const turn = t * 0.02 + 0.6, upto = ((t * 0.5) % 14) + 0.5;
    c.beginPath();
    for (let s = 0; s <= upto; s += 0.05) {
      const [x, y] = at(turn, s, 1 + s * 0.085);
      if (s) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.setLineDash([3, 5]);
    c.strokeStyle = `rgba(${GREY}, 0.95)`;
    c.stroke();
    c.setLineDash([]);
    const [gx, gy] = at(turn, upto, 1 + upto * 0.085);
    c.fillStyle = "#fff";
    c.strokeStyle = `rgb(${GREY})`;
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(gx, gy, 4, 0, TURN);
    c.fill();
    c.stroke();
    for (let o = 0; o < orbits; o += 4) {
      const [x, y] = at((o / orbits) * TURN + t * 0.02, anomaly((t * 0.6 + o * 1.7) % TURN));
      c.fillStyle = `rgb(${BLUE})`;
      c.beginPath();
      c.arc(x, y, 3.6, 0, TURN);
      c.fill();
    }
    ball(c, fx, fy, a * 0.13, true);
  },



  // The About page's still pictures.
  // Mission: a rocket and nothing else, drawn as a solid. Rings run round its hull, as
  // ribs do, so it has volume without shading.
  rocket: (c, w, h) => ship(c, w, h, { along: 1, round: steps(15, -0.48, 0.93) }),

  // Values: measured values.
  // Every bell the measurements might have followed, faint, and the one they do, bold.
  measured(c, w, h) {
    const floor = h * 0.86, mid = w / 2, bell = (width) => steps(121, w * 0.04, w * 0.96).map((x) => [x, floor - h * 0.74 * (0.115 / width) * Math.exp(-(((x - mid) / (w * width)) ** 2) / 2)]);
    c.lineWidth = 1;
    for (const width of steps(13, 0.115, 0.3)) trace(c, bell(width), `rgba(${BLUE}, 0.26)`);
    c.lineWidth = 2.25;
    trace(c, bell(0.17), `rgb(${BLUE})`);
    c.lineWidth = 1.5;
    trace(c, [[w * 0.04, floor], [w * 0.96, floor]], `rgb(${INK})`);
    const off = [3, -4, 5, -3, 4, -5, 3, -4, 5, -3, 4];
    steps(11, w * 0.12, w * 0.88).forEach((x, k) => dot(c, x, floor - h * 0.74 * (0.115 / 0.17) * Math.exp(-(((x - mid) / (w * 0.17)) ** 2) / 2) + off[k] * (h / 180), 3.6, `rgb(${BLUE})`, true));
  },

  // Beneficiaries, on the deep blue band: a star with its orbits as many fine rings,
  // dimmer the further out, and a planet on two of them for the section's two audiences,
  // each marked by the bright stretch of orbit it has just travelled.
  system: (c, w, h) => system(c, w, h, {}),

  // Impact: a collision inside a collider, seen from the side. Two beams, each a bundle
  // of fine lines, meet head on, and what they make sprays out across them: a few tracks
  // curling in the detector's field, evenly spread, and four of them picked out.
  impact(c, w, h) {
    const cx = w / 2, cy = h / 2;
    beams(c, w, h, 0.085);
    for (const side of [-1, 1]) {
      steps(9, -0.95, 0.95).forEach((off, k) => {
        // Alternate tracks curl opposite ways, as particles of opposite charge do.
        const bend = (k % 2 ? 1 : -1) * 0.012, reach = h * (0.4 - 0.1 * Math.abs(off));
        trace(c, track(cx, cy, side * (Math.PI / 2) + off, bend, reach), `rgba(${BLUE}, 0.42)`);
      });
    }
    c.lineWidth = 2.25;
    for (const [turn, bend] of [[-1.05, 0.011], [-2.1, -0.011], [1.05, -0.011], [2.1, 0.011]]) trace(c, track(cx, cy, turn, bend, h * 0.47), `rgb(${BLUE})`);
    ball(c, cx, cy, h * 0.05, true);
  },

  // A web of results, lit outwards from three principles and dimmed back to them.
  web(c, w, h, t) {
    // A continuous outward-and-back sweep, with no fully lit or unlit hold.
    // Keep the front within the graph so some nodes are always transitioning.
    const reach = 0.15 + (web.furthest - 0.15) * (1 - Math.cos(t * TURN / 14)) / 2;
    const lit = (point) => {
      const level = Math.max(0, Math.min(1, reach - point.steps + 1));
      return level * level * (3 - 2 * level);
    };
    // Drawn at nine tenths of the frame, about its centre.
    c.save();
    c.translate(w / 2, h / 2);
    c.scale(0.9, 0.9);
    c.translate(-w / 2, -h / 2);
    c.lineWidth = 1.1;
    for (const [a, b] of web.links) {
      const glow = Math.min(lit(a), lit(b)), path = [[a.x * w, a.y * h], [b.x * w, b.y * h]];
      trace(c, path, `rgba(${GREY}, ${0.3 * (1 - glow)})`);
      if (glow > 0) trace(c, path, `rgba(${BLUE}, ${0.6 * glow})`);
    }
    for (const point of web.points) {
      if (!point.steps) continue;
      const glow = lit(point);
      const colour = `rgba(${150 + (36 - 150) * glow}, ${160 + (99 - 160) * glow}, ${174 + (235 - 174) * glow}, ${0.7 + 0.3 * glow})`;
      dot(c, point.x * w, point.y * h, 2 + 1.4 * glow, colour);
    }
    for (const point of web.points) if (!point.steps) ball(c, point.x * w, point.y * h, h * 0.045);
    c.restore();
  },
};

export function startUse(canvas, kind, look = usual[kind]) {
  const context = canvas.getContext("2d");
  const sketch = sketches[look];
  if (!context || !sketch) return () => {};
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let width = 0, height = 0, frame = 0, visible = false, time = still ? 3 : 0, last;

  const draw = () => {
    if (!width || !height) return;
    context.clearRect(0, 0, width, height);
    sketch(context, width, height, time);
  };
  const tick = (now) => {
    frame = 0;
    if (!visible) return;
    if (last !== undefined) time += Math.min(now - last, 100) / 1000;
    last = now;
    draw();
    frame = requestAnimationFrame(tick);
  };
  const run = () => {
    if (still || !visible || frame) return;
    last = undefined;
    frame = requestAnimationFrame(tick);
  };
  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  };

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const views = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) run();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  });
  views.observe(canvas);
  resize();
  return () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    views.disconnect();
  };
}
