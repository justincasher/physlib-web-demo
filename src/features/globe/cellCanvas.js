import { cells } from "./polarTreemap.js";

// Paints the Globe's cells: one small four-sided shape per declaration, up to tens of
// thousands of them, in a 504-unit square centred on the canvas.
//
// There are two ways of doing it, and both take a few hundredths of a second. (Drawing
// the cells one by one through the ordinary canvas interface took most of a second.)
// - With WebGL, which nearly every phone and computer supports, the cells go to the
//   graphics hardware as one list of triangles and are drawn in a single call.
// - Without it, the cells are filled in pixel by pixel in plain JavaScript. This needs
//   nothing from the device beyond a canvas.

const HALF = 252;
const angle = (turn) => turn * 2 * Math.PI - Math.PI / 2;

// The corners of each cell, trimmed by a sliver so neighbours read as separate squares.
function eachCell(files, visit) {
  for (const file of files) {
    cells(file, (declaration, cell) => {
      const gap = Math.min(0.35, (cell.r1 - cell.r0) * 0.14);
      const turn = Math.min(gap / (2 * Math.PI * cell.r0), (cell.a1 - cell.a0) * 0.14);
      visit(declaration.reviewed, cell.r0 + gap, cell.r1 - gap, angle(cell.a0 + turn), angle(cell.a1 - turn));
    });
  }
}

const hex = (colour) => [1, 3, 5].map((i) => parseInt(colour.trim().slice(i, i + 2), 16) / 255);

const VERTEX = `#version 300 es
in vec3 corner;            // x, y, and which colour (0 or 1)
uniform vec3 reviewed, alpha;
out vec3 colour;
void main() {
  colour = corner.z > 0.5 ? reviewed : alpha;
  gl_Position = vec4(corner.x / ${HALF}.0, -corner.y / ${HALF}.0, 0.0, 1.0);
}`;
const FRAGMENT = `#version 300 es
precision mediump float;
in vec3 colour;
out vec4 pixel;
void main() { pixel = vec4(colour, 1.0); }`;

function paintWithWebGL(gl, files, colours) {
  // Two triangles per straight-sided piece. A wide cell is cut into several pieces so
  // that its curved sides still look curved.
  let data = new Float32Array(1 << 16), used = 0;
  const pixelsPerUnit = gl.canvas.width / (2 * HALF);
  eachCell(files, (reviewed, r0, r1, a0, a1) => {
    const pieces = Math.max(1, Math.ceil(((a1 - a0) * r1 * pixelsPerUnit) / 10));
    if (used + pieces * 18 > data.length) {
      const bigger = new Float32Array(Math.max(data.length * 2, used + pieces * 18));
      bigger.set(data);
      data = bigger;
    }
    const tone = reviewed ? 1 : 0;
    for (let p = 0; p < pieces; p++) {
      const from = a0 + ((a1 - a0) * p) / pieces, to = a0 + ((a1 - a0) * (p + 1)) / pieces;
      const cf = Math.cos(from), sf = Math.sin(from), ct = Math.cos(to), st = Math.sin(to);
      data.set([r0 * cf, r0 * sf, tone, r1 * cf, r1 * sf, tone, r1 * ct, r1 * st, tone, r0 * cf, r0 * sf, tone, r1 * ct, r1 * st, tone, r0 * ct, r0 * st, tone], used);
      used += 18;
    }
  });

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, used), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 3, gl.FLOAT, false, 0, 0);
  gl.uniform3fv(gl.getUniformLocation(program, "reviewed"), hex(colours.reviewed));
  gl.uniform3fv(gl.getUniformLocation(program, "alpha"), hex(colours.alpha));
  gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, used / 3);
  gl.deleteBuffer(buffer);
  gl.deleteProgram(program);
  return true;
}

// Fills each cell by testing the pixels around it: a pixel belongs to a cell if its
// distance from the centre and its angle both fall inside the cell.
function paintWithPixels(ctx, files, colours) {
  const size = ctx.canvas.width, scale = size / (2 * HALF), middle = size / 2;
  const image = ctx.createImageData(size, size);
  const px = image.data;
  const tones = { true: hex(colours.reviewed).map((v) => v * 255), false: hex(colours.alpha).map((v) => v * 255) };
  const TAU = 2 * Math.PI;
  eachCell(files, (reviewed, r0, r1, a0, a1) => {
    const [red, green, blue] = tones[reviewed];
    // The box of pixels that could belong to the cell: around its corners and the
    // middle of its outer edge, where a wide cell bulges.
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const [r, a] of [[r0, a0], [r0, a1], [r1, a0], [r1, a1], [r1, (a0 + a1) / 2], [r1, a0 + (a1 - a0) / 4], [r1, a0 + ((a1 - a0) * 3) / 4]]) {
      const x = middle + r * Math.cos(a) * scale, y = middle + r * Math.sin(a) * scale;
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    for (let y = Math.max(0, Math.floor(top)); y <= Math.min(size - 1, Math.ceil(bottom)); y++) {
      for (let x = Math.max(0, Math.floor(left)); x <= Math.min(size - 1, Math.ceil(right)); x++) {
        const dx = (x + 0.5 - middle) / scale, dy = (y + 0.5 - middle) / scale;
        const r = Math.hypot(dx, dy);
        if (r < r0 || r > r1) continue;
        // The angle from the cell's first edge, wrapped to a full turn.
        const turned = (((Math.atan2(dy, dx) - a0) % TAU) + TAU) % TAU;
        if (turned > a1 - a0) continue;
        const at = (y * size + x) * 4;
        px[at] = red; px[at + 1] = green; px[at + 2] = blue; px[at + 3] = 255;
      }
    }
  });
  ctx.putImageData(image, 0, 0);
}

// Paints `files` (from polarTreemap's layout) on `canvas`, sized to `pixels` square.
// `colours` gives the two cell colours as #rrggbb. `plain` skips WebGL, for testing the
// other way. A canvas keeps whichever kind of drawing it was first given, so that choice
// is remembered on the element. Returns whether the cells were painted.
export function paintCells(canvas, files, colours, pixels, plain = false) {
  canvas.width = canvas.height = pixels;
  canvas.painter ??= (!plain && canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true })) || canvas.getContext("2d");
  const painter = canvas.painter;
  if (painter instanceof CanvasRenderingContext2D) paintWithPixels(painter, files, colours);
  else if (painter.isContextLost() || !paintWithWebGL(painter, files, colours)) return false;
  return true;
}
