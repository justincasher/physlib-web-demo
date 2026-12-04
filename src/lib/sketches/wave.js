import { createDoubleSlit, settleSteps } from "../schrodinger.js";

// Draws the double-slit simulation in ../schrodinger.js behind the hero.
//
// What is shown is the region behind the wall. Brightness is the amplitude |psi| on one
// linear scale across the whole picture, lightly modulated by the phase of psi so that
// the wavefronts are visible as they travel.
//
// To stay light on any machine, the processor only advances the simulation (a fraction
// of a millisecond per frame). The wave is handed to the graphics card as two small
// textures, and a shader does the rest: scaling it up smoothly, colouring it, drawing
// the wall, and softening it behind the title panel, which stands in for a far more
// costly live blur of the page.
const RIPPLE = 0.14, BRIGHTNESS = 0.72;
// The pointer is a small, mostly transparent absorber the visitor can move through the
// wave. It leaves a faint wake rather than a hard shadow.
const POINTER_RADIUS = 2, POINTER_STRENGTH = 0.024;
// The wave is first run unseen until it has settled, then faded in. Settling costs about
// 0.6 s of computing; the budget is how much of each frame it may use (most of the frame,
// since nothing else on the page is moving yet), so it takes under a second in all.
const WARM_UP_BUDGET_MS = 12, FADE_IN_FRAMES = 50;
// Simulation steps per displayed frame. Below one, so the wavefronts glide slowly.
const STEPS_PER_FRAME = 0.67;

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
  float v = min(1.0, amplitude / uReference);
  v *= 1.0 - ${RIPPLE.toFixed(2)} + ${RIPPLE.toFixed(2)} * (amplitude > 1e-6 ? psi.x / amplitude : 0.0);
  return v * ${BRIGHTNESS.toFixed(2)};
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y * uPixels - gl_FragCoord.y) / uPixels;
  // On a tall screen the picture is turned a quarter: the wall lies along the top and
  // the light spreads down the screen. "along" is the point as the simulation sees it.
  vec2 along = uTurn > 0.5 ? px.yx : px.xy;
  vec2 cell = (along - uOrigin) / uScale;

  // Inside the title panel (a rounded rectangle), average nearby points: a soft blur.
  vec2 fromCentre = abs(px - uPanel.xy - uPanel.zw / 2.0) - uPanel.zw / 2.0 + uPanelRadius;
  float outside = length(max(fromCentre, 0.0)) + min(max(fromCentre.x, fromCentre.y), 0.0) - uPanelRadius;
  float v;
  if (outside < 0.0) {
    v = 0.0;
    for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) v += brightness(cell + 3.5 * vec2(a, b));
    v /= 9.0;
  } else {
    v = brightness(cell);
  }

  // Show the source's emission level steadily, without the phase flicker used
  // to reveal traveling wavefronts. The surrounding field still interferes.
  if (uEmitter.z > 0.0) {
    float core = 1.0 - smoothstep(0.0, uEmitter.z, distance(cell, uEmitter.xy));
    v = mix(v, ${(BRIGHTNESS * 0.1).toFixed(3)} * uEmitter.w, core);
  }

  vec3 shade = mix(mix(SLATE, GLOW, min(1.0, v / 0.6)), CHALK, max(0.0, (v - 0.6) / 0.4));

  // The wall: a hairline, broken at each slit.
  bool inSlit = (along.y > uSlits.x && along.y < uSlits.y) || (along.y > uSlits.z && along.y < uSlits.w);
  if (abs(along.x - uWallX) < 0.6 && !inSlit) shade = mix(shade, CHALK, 0.28);
  // Nothing is shown in front of the wall, where the light has yet to reach the slits.
  if (along.x < uWallX - 0.6) shade = SLATE;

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

// Starts the animation on `canvas`. `panel` is the title panel element drawn over it.
// Returns a function that stops it. Without WebGL 2 the canvas is simply left dark.
export function startWave(canvas, panel) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl || gl.isContextLost()) return () => {};
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const sim = createDoubleSlit();
  const { nx, ny, wallAt, mid, re, im } = sim;
  const warmUp = settleSteps(sim, 0.55);

  let program;
  try {
    program = compile(gl);
  } catch (error) {
    // A graphics driver that rejects the shader should cost the animation, not the page.
    console.warn("Physlib hero animation unavailable:", error);
    return () => {};
  }
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());
  const uniform = (name) => gl.getUniformLocation(program, name);

  // One single-channel texture each for the real and imaginary parts. The graphics card
  // interpolates the wave itself, which is more faithful than interpolating its brightness.
  const textures = [re, im].map((data, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, nx, ny, 0, gl.RED, gl.FLOAT, data);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
      gl.texParameteri(gl.TEXTURE_2D, key, value);
    }
    return data;
  });
  gl.uniform1i(uniform("uRe"), 0);
  gl.uniform1i(uniform("uIm"), 1);
  gl.uniform2f(uniform("uGrid"), nx, ny);

  // Layout in CSS pixels: the wall sits at the left edge and the grid covers the canvas.
  let scale = 1, left = 0, top = 0, turned = false;
  // A point of the canvas as the simulation's grid has it.
  const toGrid = (x, y) => (turned ? [(y - left) / scale, (x - top) / scale] : [(x - left) / scale, (y - top) / scale]);
  const layout = () => {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    // One device pixel per CSS pixel is plenty for a picture this soft.
    const pixels = Math.min(window.devicePixelRatio || 1, 1);
    canvas.width = Math.round(box.width * pixels);
    canvas.height = Math.round(box.height * pixels);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const firstColumn = wallAt - 1;
    // A screen taller than it is wide (a phone) gets the picture turned a quarter, so
    // the wall runs along the top, just under the navigation bar, and the light spreads
    // down the screen instead of off its side.
    turned = box.height > box.width;
    const length = turned ? box.height : box.width, breadth = turned ? box.width : box.height, under = turned ? 56 : 0;
    scale = Math.max((length - under) / (nx - firstColumn), breadth / ny);
    left = under - firstColumn * scale;
    top = (breadth - ny * scale) / 2;
    gl.uniform1f(uniform("uTurn"), turned ? 1 : 0);
    gl.uniform2f(uniform("uSize"), box.width, box.height);
    gl.uniform1f(uniform("uPixels"), pixels);
    gl.uniform1f(uniform("uScale"), scale);
    gl.uniform2f(uniform("uOrigin"), left, top);
    gl.uniform1f(uniform("uWallX"), left + (wallAt + 1.5) * scale);
    const [a, b] = sim.slitOffsets;
    const edge = (offset, side) => top + (mid + offset + side * (sim.slitHalfWidth + 0.5) + 0.5) * scale;
    gl.uniform4f(uniform("uSlits"), edge(a, -1), edge(a, 1), edge(b, -1), edge(b, 1));
    const card = panel?.getBoundingClientRect();
    if (card) {
      gl.uniform4f(uniform("uPanel"), card.left - box.left, card.top - box.top, card.width, card.height);
      gl.uniform1f(uniform("uPanelRadius"), parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0);
    }
    if (still && sim.steps >= warmUp) draw();
  };

  // Measure the settled slit field once. A held source must not change the
  // exposure of the whole picture as its local amplitude builds up.
  let reference = 0;
  const measure = () => {
    let peak = 0;
    for (let j = 0; j < ny; j++) {
      for (let i = wallAt + 2; i < nx; i++) peak = Math.max(peak, sim.density(i, j));
    }
    peak = Math.sqrt(peak) || 1;
    reference = peak;
  };

  const dot = { x: 0, y: 0, pointerId: null };
  let shown = 0;
  const draw = () => {
    textures.forEach((data, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, nx, ny, gl.RED, gl.FLOAT, data);
    });
    gl.uniform1f(uniform("uReference"), reference || 1);
    gl.uniform4f(uniform("uEmitter"), ...toGrid(dot.x, dot.y),
      dot.pointerId === null ? 0 : 3, sim.emitterLevel);
    gl.uniform1f(uniform("uFade"), still ? 1 : Math.min(1, shown / FADE_IN_FRAMES));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // The canvas sits behind the title, so follow the pointer on the window instead.
  const pointer = { x: 0, y: 0, inside: false };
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
    draw();
  };
  const press = (event) => {
    if (event.button !== 0 || !event.isPrimary || dot.pointerId !== null) return;
    track(event);
    if (!pointer.inside) return;
    dot.x = pointer.x;
    dot.y = pointer.y;
    dot.pointerId = event.pointerId;
    sim.setEmitter(...toGrid(dot.x, dot.y));
    // Reduced motion keeps the field still; a short calculation reveals the source
    // without starting an ongoing animation.
    if (still) for (let i = 0; i < 40; i++) sim.step();
    draw();
  };
  const release = (event) => {
    if (event.pointerId !== dot.pointerId) return;
    sim.setEmitter(null, null);
    dot.pointerId = null;
    draw();
  };
  const move = (event) => {
    if (dot.pointerId !== null && event.pointerId !== dot.pointerId) return;
    track(event);
    if (dot.pointerId === null) return;
    if (!pointer.inside || !(event.buttons & 1)) { cancel(); return; }
    dot.x = pointer.x;
    dot.y = pointer.y;
    sim.setEmitter(...toGrid(dot.x, dot.y));
    if (still) draw();
  };
  const leave = () => cancel();

  let raf = 0, credit = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    // Nothing to do once the first screen has been scrolled away.
    if (window.scrollY >= window.innerHeight) return;
    if (sim.steps < warmUp) {
      const began = performance.now();
      while (sim.steps < warmUp && performance.now() - began < WARM_UP_BUDGET_MS) sim.step();
      if (sim.steps < warmUp) return;
      measure();
    }
    for (credit += STEPS_PER_FRAME; credit >= 1; credit--) sim.step();
    if (pointer.inside && dot.pointerId === null) sim.absorb(...toGrid(pointer.x, pointer.y), POINTER_RADIUS, POINTER_STRENGTH);
    ++shown;
    draw();
    // With reduced motion, show the settled picture once and stop.
    if (still) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  const observer = new ResizeObserver(layout);
  observer.observe(canvas);
  if (panel) observer.observe(panel);
  layout();
  gl.clearColor(11 / 255, 20 / 255, 32 / 255, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  raf = requestAnimationFrame(loop);
  window.addEventListener("pointerdown", press);
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", cancel);
  window.addEventListener("blur", cancel);
  window.addEventListener("scroll", cancel, { passive: true });
  document.documentElement.addEventListener("pointerleave", leave);
  window.addEventListener("pointermove", move);

  return () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
    window.removeEventListener("pointerdown", press);
    window.removeEventListener("pointerup", release);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("blur", cancel);
    window.removeEventListener("scroll", cancel);
    window.removeEventListener("pointermove", move);
    document.documentElement.removeEventListener("pointerleave", leave);
  };
}
