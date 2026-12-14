import { createDoubleSlit, settleSteps } from "./schrodinger.js";

// Draws the double-slit simulation in schrodinger.js behind the hero.
//
// What is shown is the region behind the wall, drawn the way the rest of the site is
// drawn: in thin lines of the accent blue on the dark ground, like the logo's diagram and
// the pictures of the areas, not as a glow. Each line is a crest of the wave (where the
// phase of psi is zero), so the lines travel outwards from the slits; a line is as bright
// as the amplitude |psi| there, so the lines fade out along the dark fringes.
//
// To stay light on any machine:
// - Settling the wave before it is shown, the one heavy calculation, is done on another
//   thread (settleWorker.js), so it never holds up the page.
// - After that the processor only advances the simulation, a fraction of a millisecond
//   per frame, at a rate set by the clock rather than by the screen's refresh rate.
// - Where there is a graphics card, the wave is handed to it as two small textures and
//   a shader does the rest: scaling it up smoothly, colouring it, drawing the wall, and
//   softening it behind the title panel, which stands in for a far more costly live blur
//   of the page. Where there is none, the same picture is drawn one pixel per grid cell
//   on a plain canvas and the browser scales it up, since a full-screen shader run in
//   software would occupy every core of the machine.
// - Nothing is computed or drawn while the first screen is scrolled away, and nothing is
//   drawn on a frame in which the wave has not changed.
const BRIGHTNESS = 0.72;
// A crest is a line this many CSS pixels wide, and between the lines the wave leaves
// only this faint a wash. Behind the title the lines are dimmed to this much.
const LINE_PX = 1.5, WASH = 0.06, UNDER_PANEL = 0.3;
// The wall with its two slits stands at the left edge of the screen, and the waves spread
// out from the slits to interfere. Every line is drawn in the same blue at the same
// brightness, LINE; a line is broken only where the wave has all but cancelled, which is
// what leaves the dark fringes.
const LINE = 0.45;
// The pointer is a small, mostly transparent absorber the visitor can move through the
// wave. It leaves a faint wake rather than a hard shadow.
const POINTER_RADIUS = 2, POINTER_STRENGTH = 0.024;
// The wave is first run unseen until it has settled, then faded in. If the settling
// cannot be done on another thread it is done here between frames; the budget is how
// much of each frame it may then use.
const WAVENUMBER = 0.55, WARM_UP_BUDGET_MS = 12, FADE_IN_MS = 830;
// Simulation steps per second: slow enough that the wavefronts glide, and the same on
// every screen whatever its refresh rate (one step a frame at 120 Hz, two at 60 Hz).
// A frame that arrives late catches up, but by no more than MAX_STEPS, so a slow
// machine falls behind the clock instead of falling over.
const STEPS_PER_SECOND = 120, MAX_STEPS = 6;
// Without a graphics card the picture is redrawn less often.
const PLAIN_FRAME_MS = 1000 / 30;
const SLATE = [11, 20, 32], GLOW = [111, 183, 255], CHALK = [233, 237, 242];

const VERTEX = `#version 300 es
void main() {
  // One triangle that covers the whole canvas.
  gl_Position = vec4(vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0), 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uRe, uIm;
uniform vec2 uSize, uGrid, uOrigin;        // canvas size, grid size, where the grid's corner sits (CSS px)
uniform float uPixels, uScale;             // device pixels per CSS px, CSS px per grid cell
uniform float uReference, uFade, uWallX;
uniform float uTurn;                      // 1 on a tall screen, where the wall runs along the top
uniform vec4 uSlits, uPanel;               // slit openings (top, bottom, top, bottom); panel (x, y, w, h)
uniform float uPanelRadius;
uniform vec4 uEmitter; // grid position, core radius, held source level
out vec4 colour;

const vec3 SLATE = vec3(11.0, 20.0, 32.0) / 255.0;
const vec3 GLOW = vec3(111.0, 183.0, 255.0) / 255.0;
const vec3 CHALK = vec3(233.0, 237.0, 242.0) / 255.0;

float brightness(vec2 cell) {
  vec2 uv = cell / uGrid;
  vec2 psi = vec2(texture(uRe, uv).r, texture(uIm, uv).r);
  float amplitude = length(psi);
  float v = smoothstep(0.03, 0.2, amplitude / uReference) * ${LINE.toFixed(2)};
  // How far this point is from the nearest crest, in CSS pixels.
  float away = (amplitude > 1e-6 ? abs(atan(psi.y, psi.x)) : 3.14159) / ${WAVENUMBER.toFixed(2)} * uScale;
  float crest = 1.0 - smoothstep(${(LINE_PX / 2).toFixed(2)}, ${(LINE_PX / 2 + 1).toFixed(2)}, away);
  return v * crest * ${BRIGHTNESS.toFixed(2)};
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y * uPixels - gl_FragCoord.y) / uPixels;
  // On a tall screen the picture is turned a quarter: the wall lies along the top and
  // the light spreads down the screen. "along" is the point as the simulation sees it.
  vec2 along = uTurn > 0.5 ? px.yx : px.xy;
  vec2 cell = (along - uOrigin) / uScale;

  // Inside the title panel (a rectangle, rounded or not) the lines are dimmed, so the
  // title reads first.
  vec2 fromCentre = abs(px - uPanel.xy - uPanel.zw / 2.0) - uPanel.zw / 2.0 + uPanelRadius;
  float outside = length(max(fromCentre, 0.0)) + min(max(fromCentre.x, fromCentre.y), 0.0) - uPanelRadius;
  float v = brightness(cell) * (outside < 0.0 ? ${UNDER_PANEL.toFixed(2)} : 1.0);

  // Show the source's emission level steadily, without the phase flicker used
  // to reveal traveling wavefronts. The surrounding field still interferes.
  if (uEmitter.z > 0.0) {
    float core = 1.0 - smoothstep(0.0, uEmitter.z, distance(cell, uEmitter.xy));
    v = mix(v, ${(BRIGHTNESS * 0.1).toFixed(3)} * uEmitter.w, core);
  }

  vec3 shade = mix(mix(SLATE, GLOW, min(1.0, v / 0.6)), CHALK, max(0.0, (v - 0.6) / 0.4));

  bool inSlit = (along.y > uSlits.x && along.y < uSlits.y) || (along.y > uSlits.z && along.y < uSlits.w);
  // The wall is not drawn here: it is a hairline down the left edge of the screen, drawn
  // by the page (.bb-hero-graphic in home.css).

  colour = vec4(mix(SLATE, shade, uFade), 1.0);
}`;

function compile(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
}

// Whether WebGL here is run by a graphics card. Where it is run in software a
// full-screen shader is far too slow, and the plain picture is used instead. This asks
// on a canvas of its own, because a canvas that has given out a WebGL context cannot
// then be drawn on in any other way.
function hasGraphicsCard() {
  const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  const names = gl.getExtension("WEBGL_debug_renderer_info");
  const renderer = String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
}

// The two ways of putting the wave on the canvas. Each returns
//   resize(place)  when the canvas or the title panel changes size; `place` is where the
//                  grid sits on the canvas (see layout in startWave)
//   draw(frame)    the wave as it is now: `frame` is { reference, fade, emitter }
// or nothing at all, if this machine cannot draw that way.

// With a graphics card: a shader over the whole canvas.
function shaderPicture(canvas, sim) {
  if (!hasGraphicsCard()) return null;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
  if (!gl || gl.isContextLost()) return null;
  const { nx, ny, wallAt, mid, re, im } = sim;
  let program;
  try {
    program = compile(gl);
  } catch (error) {
    // A graphics driver that rejects the shader should cost the animation, not the page.
    console.warn("Physlib hero animation unavailable:", error);
    return null;
  }
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());
  const uniforms = {};
  const uniform = (name) => (uniforms[name] ??= gl.getUniformLocation(program, name));

  // One single-channel texture each for the real and imaginary parts. The graphics card
  // interpolates the wave itself, which is more faithful than interpolating its brightness.
  [re, im].forEach((data, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, nx, ny, 0, gl.RED, gl.FLOAT, data);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
      gl.texParameteri(gl.TEXTURE_2D, key, value);
    }
  });
  gl.uniform1i(uniform("uRe"), 0);
  gl.uniform1i(uniform("uIm"), 1);
  gl.uniform2f(uniform("uGrid"), nx, ny);
  gl.clearColor(SLATE[0] / 255, SLATE[1] / 255, SLATE[2] / 255, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);

  return {
    resize({ width, height, scale, left, top, turned, panel }) {
      // One device pixel per CSS pixel is plenty for a picture this soft.
      const pixels = Math.min(window.devicePixelRatio || 1, 1);
      canvas.width = Math.round(width * pixels);
      canvas.height = Math.round(height * pixels);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(uniform("uTurn"), turned ? 1 : 0);
      gl.uniform2f(uniform("uSize"), width, height);
      gl.uniform1f(uniform("uPixels"), pixels);
      gl.uniform1f(uniform("uScale"), scale);
      gl.uniform2f(uniform("uOrigin"), left, top);
      gl.uniform1f(uniform("uWallX"), left + (wallAt + 1.5) * scale);
      const [a, b] = sim.slitOffsets;
      const edge = (offset, side) => top + (mid + offset + side * (sim.slitHalfWidth + 0.5) + 0.5) * scale;
      gl.uniform4f(uniform("uSlits"), edge(a, -1), edge(a, 1), edge(b, -1), edge(b, 1));
      if (panel) {
        gl.uniform4f(uniform("uPanel"), panel.x, panel.y, panel.width, panel.height);
        gl.uniform1f(uniform("uPanelRadius"), panel.radius);
      }
    },
    draw({ reference, fade, emitter }) {
      [re, im].forEach((data, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, nx, ny, gl.RED, gl.FLOAT, data);
      });
      gl.uniform1f(uniform("uReference"), reference);
      gl.uniform4f(uniform("uEmitter"), ...emitter);
      gl.uniform1f(uniform("uFade"), fade);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

// Without one: the same picture at one pixel per grid cell, which the browser stretches
// over the canvas. About sixty thousand pixels are coloured per frame instead of a
// million, and the stretching costs the browser very little. It is a little softer than
// the shader's picture, and the wall is a faint column rather than a hairline.
function plainPicture(canvas, sim) {
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return null;
  const { nx, ny, wallAt, mid, re, im } = sim;
  const inSlit = (j) => sim.slitOffsets.some((offset) => Math.abs(j - mid - offset) <= sim.slitHalfWidth);
  // For each pixel: the grid cell it shows (or -1 for the dark in front of the wall),
  // and whether it is part of the wall. `soft` lists the pixels behind the title panel,
  // each with the nine cells it averages, as the shader does.
  let image = null, pixels = null, cells = null, wall = null, soft = null, softCells = null;
  const pack = ([r, g, b]) => (255 << 24) | (b << 16) | (g << 8) | r;
  const mix = (from, to, t) => from.map((value, k) => Math.round(value + (to[k] - value) * t));
  // Brightness (0 to 255) to colour, as the shader shades it; rebuilt while fading in.
  const shades = new Uint32Array(256), wallShades = new Uint32Array(256);
  let shadedAt = -1;
  const shade = (fade) => {
    if (fade === shadedAt) return;
    shadedAt = fade;
    for (let k = 0; k < 256; k++) {
      const v = k / 255;
      const colour = v < 0.6 ? mix(SLATE, GLOW, v / 0.6) : mix(GLOW, CHALK, (v - 0.6) / 0.4);
      shades[k] = pack(mix(SLATE, colour, fade));
      wallShades[k] = pack(mix(SLATE, mix(colour, CHALK, 0.14), fade));
    }
  };
  const level = (n, reference) => {
    const amplitude = Math.sqrt(re[n] * re[n] + im[n] * im[n]);
    if (amplitude < 1e-6) return 0;
    return Math.min(1, amplitude / reference) * (re[n] / amplitude > 0.8 ? 1 : WASH * 2) * BRIGHTNESS;
  };

  return {
    frameMs: PLAIN_FRAME_MS,
    resize({ width, height, scale, left, top, turned, panel }) {
      const across = Math.max(1, Math.round(width / scale)), down = Math.max(1, Math.round(height / scale));
      canvas.width = across;
      canvas.height = down;
      image = context.createImageData(across, down);
      pixels = new Uint32Array(image.data.buffer);
      cells = new Int32Array(across * down);
      wall = new Uint8Array(across * down);
      const softAt = [], softOf = [];
      const cellAt = (i, j) => Math.min(ny - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i));
      for (let q = 0; q < down; q++) {
        for (let p = 0; p < across; p++) {
          // The middle of this pixel on the page, then on the grid.
          const x = ((p + 0.5) * width) / across, y = ((q + 0.5) * height) / down;
          const i = Math.floor(((turned ? y : x) - left) / scale), j = Math.floor(((turned ? x : y) - top) / scale);
          const k = q * across + p;
          cells[k] = i <= wallAt ? -1 : cellAt(i, j);
          wall[k] = i === wallAt + 1 && !inSlit(j) ? 1 : 0;
          if (panel && i > wallAt && x > panel.x && x < panel.x + panel.width && y > panel.y && y < panel.y + panel.height) {
            softAt.push(k);
            for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) softOf.push(cellAt(i + Math.round(3.5 * a), j + Math.round(3.5 * b)));
          }
        }
      }
      soft = Int32Array.from(softAt);
      softCells = Int32Array.from(softOf);
    },
    draw({ reference, fade, emitter }) {
      if (!image) return;
      shade(fade);
      for (let k = 0; k < cells.length; k++) {
        const n = cells[k];
        const v = n < 0 ? 0 : level(n, reference);
        pixels[k] = (wall[k] ? wallShades : shades)[Math.round(v * 255)];
      }
      for (let s = 0; s < soft.length; s++) {
        let v = 0;
        for (let c = s * 9; c < s * 9 + 9; c++) v += level(softCells[c], reference);
        pixels[soft[s]] = shades[Math.round((v / 9) * 255)];
      }
      // A held source is shown steadily, without the flicker of the phase.
      const [ci, cj, radius, held] = emitter;
      if (radius > 0) {
        for (let k = 0; k < cells.length; k++) {
          const n = cells[k];
          if (n < 0) continue;
          const distance = Math.hypot((n % nx) + 0.5 - ci, Math.floor(n / nx) + 0.5 - cj);
          if (distance >= radius) continue;
          const t = distance / radius, core = 1 - t * t * (3 - 2 * t);
          const v = level(n, reference);
          pixels[k] = shades[Math.round((v + (BRIGHTNESS * 0.1 * held - v) * core) * 255)];
        }
      }
      context.putImageData(image, 0, 0);
    },
  };
}

// Starts the animation on `canvas`. `panel` is the title panel element drawn over it.
// Returns a function that stops it. If the canvas cannot be drawn on it is left dark.
export function startWave(canvas, panel) {
  const sim = createDoubleSlit({ wavenumber: WAVENUMBER });
  const picture = shaderPicture(canvas, sim) || plainPicture(canvas, sim);
  if (!picture) return () => {};
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const { nx, ny, wallAt } = sim;
  const warmUp = settleSteps(sim, WAVENUMBER);

  // Where the grid sits on the canvas, in CSS pixels: the wall at the left edge, and the
  // grid covering the canvas.
  let scale = 1, left = 0, top = 0, turned = false, sized = false;
  // A point of the canvas as the simulation's grid has it.
  const toGrid = (x, y) => (turned ? [(y - left) / scale, (x - top) / scale] : [(x - left) / scale, (y - top) / scale]);
  const layout = () => {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    // The wall is drawn at column wallAt + 1.5 (see uWallX): that column is put exactly
    // on the left edge of the screen, with nothing to the left of it.
    const firstColumn = wallAt + 1.5;
    // A screen taller than it is wide (a phone) gets the picture turned a quarter, so
    // the wall runs along the top, just under the navigation bar, and the light spreads
    // down the screen instead of off its side.
    turned = box.height > box.width;
    const length = turned ? box.height : box.width, breadth = turned ? box.width : box.height, under = turned ? 56 : 0;
    scale = Math.max((length - under) / (nx - firstColumn), breadth / ny);
    left = under - firstColumn * scale;
    top = (breadth - ny * scale) / 2;
    const card = panel?.getBoundingClientRect();
    picture.resize({
      width: box.width, height: box.height, scale, left, top, turned,
      panel: card && { x: card.left - box.left, y: card.top - box.top, width: card.width, height: card.height, radius: parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0 },
    });
    sized = true;
    changed = true;
    wake();
  };

  // The brightness scale: the strongest amplitude of the settled wave. Measured once, so
  // that a held source does not change the exposure of the whole picture as it builds up.
  let reference = 1;
  const measure = () => {
    let peak = 0;
    for (let j = 0; j < ny; j++) {
      for (let i = wallAt + 2; i < nx; i++) peak = Math.max(peak, sim.density(i, j));
    }
    reference = Math.sqrt(peak) || 1;
  };

  // The wave settles on another thread where it can. Until it has, nothing is shown.
  let settled = false, settler = null, settleHere = false;
  const finish = () => {
    settled = true;
    measure();
    changed = true;
    wake();
  };
  const here = () => {
    settler?.terminate();
    settler = null;
    settleHere = true;
    wake();
  };
  try {
    settler = new Worker(new URL("./settleWorker.js", import.meta.url), { type: "module" });
    settler.onmessage = ({ data }) => {
      sim.restore(data);
      settler.terminate();
      settler = null;
      finish();
    };
    settler.onerror = here;
    settler.postMessage(WAVENUMBER);
  } catch {
    settleHere = true;
  }

  const dot = { x: 0, y: 0, pointerId: null };
  // The canvas sits behind the title, so follow the pointer on the window instead.
  const pointer = { x: 0, y: 0, inside: false };
  // `changed` says the picture on the canvas is out of date; `shownAt` is when the wave
  // was first shown, for the fade.
  let changed = false, shownAt = 0, drawnAt = -Infinity;
  const draw = (now) => {
    if (!settled || !sized) return;
    shownAt ||= now;
    const fade = still ? 1 : Math.min(1, (now - shownAt) / FADE_IN_MS);
    picture.draw({ reference, fade, emitter: [...toGrid(dot.x, dot.y), dot.pointerId === null ? 0 : 3, sim.emitterLevel] });
    drawnAt = now;
    changed = fade < 1;
  };
  const redraw = () => {
    changed = true;
    wake();
  };

  const track = (event) => {
    const box = canvas.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
    pointer.inside = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= box.width && pointer.y <= box.height && !event.target.closest?.("main, .bb-nav, .bb-hero-card, a, button, input");
  };
  const cancel = () => {
    dot.pointerId = null;
    sim.setEmitter(null, null);
    pointer.inside = false;
    redraw();
  };
  const press = (event) => {
    if (event.button !== 0 || !event.isPrimary || dot.pointerId !== null || !settled) return;
    track(event);
    if (!pointer.inside) return;
    dot.x = pointer.x;
    dot.y = pointer.y;
    dot.pointerId = event.pointerId;
    sim.setEmitter(...toGrid(dot.x, dot.y));
    // Reduced motion keeps the field still; a short calculation reveals the source
    // without starting an ongoing animation.
    if (still) for (let i = 0; i < 40; i++) sim.step();
    redraw();
  };
  const release = (event) => {
    if (event.pointerId !== dot.pointerId) return;
    sim.setEmitter(null, null);
    dot.pointerId = null;
    redraw();
  };
  const move = (event) => {
    if (dot.pointerId !== null && event.pointerId !== dot.pointerId) return;
    track(event);
    if (dot.pointerId === null) return;
    if (!pointer.inside || !(event.buttons & 1)) { cancel(); return; }
    dot.x = pointer.x;
    dot.y = pointer.y;
    sim.setEmitter(...toGrid(dot.x, dot.y));
    if (still) redraw();
  };

  // The frame loop runs only while there is something for it to do: not while the wave
  // is settling elsewhere, not once the first screen has been scrolled away, and, with
  // reduced motion, only for the frame that shows a change. wake() starts it again.
  let raf = 0, last = 0, credit = 0;
  const inView = () => window.scrollY < window.innerHeight;
  const busy = () => inView() && (settled ? !still || changed : settleHere);
  function wake() {
    if (raf || !busy()) return;
    last = 0;
    raf = requestAnimationFrame(loop);
  }
  function loop(now) {
    raf = 0;
    if (!busy()) return;
    raf = requestAnimationFrame(loop);
    if (!settled) {
      const began = performance.now();
      while (sim.steps < warmUp && performance.now() - began < WARM_UP_BUDGET_MS) sim.step();
      if (sim.steps < warmUp) return;
      finish();
    }
    if (!still) {
      // As many steps as the time since the last frame calls for.
      credit += last ? Math.min(now - last, 250) * (STEPS_PER_SECOND / 1000) : 1;
      last = now;
      let steps = Math.min(Math.floor(credit), MAX_STEPS);
      credit = Math.min(credit - steps, 1);
      if (steps) changed = true;
      for (; steps > 0; steps--) sim.step();
      if (pointer.inside && dot.pointerId === null) {
        sim.absorb(...toGrid(pointer.x, pointer.y), POINTER_RADIUS, POINTER_STRENGTH);
        changed = true;
      }
    }
    if (changed && now - drawnAt >= (picture.frameMs || 0) - 2) draw(now);
    if (still && !changed) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  const scrolled = () => {
    cancel();
    wake();
  };
  const observer = new ResizeObserver(layout);
  observer.observe(canvas);
  if (panel) observer.observe(panel);
  layout();
  wake();
  window.addEventListener("pointerdown", press);
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", cancel);
  window.addEventListener("blur", cancel);
  window.addEventListener("scroll", scrolled, { passive: true });
  document.documentElement.addEventListener("pointerleave", cancel);
  window.addEventListener("pointermove", move);

  return () => {
    cancelAnimationFrame(raf);
    settler?.terminate();
    observer.disconnect();
    window.removeEventListener("pointerdown", press);
    window.removeEventListener("pointerup", release);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("blur", cancel);
    window.removeEventListener("scroll", scrolled);
    window.removeEventListener("pointermove", move);
    document.documentElement.removeEventListener("pointerleave", cancel);
  };
}
