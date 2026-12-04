// The double-slit experiment as a numerical solution of the time-dependent Schrodinger
// equation in two dimensions, in units where hbar = m = 1 and the grid spacing is 1:
//
//     i dpsi/dt = -1/2 laplacian(psi) + source,   psi = 0 on the wall
//
// A steady plane wave of one energy is emitted towards a hard wall with two slits.
// What is solved is the full wave equation, so the near field behind the slits, the
// spreading of each beam and the far-field fringes all come out of the same calculation.
//
// Choices that matter for accuracy:
// - The Laplacian uses the nine-point isotropic stencil, so waves travel at the same
//   speed in every direction to fourth order in the grid spacing.
// - Time stepping is the Visscher leapfrog scheme (real and imaginary parts half a
//   step apart), which conserves probability. The source frequency is corrected for
//   both discretisations, so the wavelength on the grid is exactly 2 pi / wavenumber.
// - The source is added to the equation rather than imposed, so waves reflected by the
//   wall pass back through it and are absorbed behind it instead of bouncing again.
// - In front of the wall the top and bottom edges are mirrors, which keeps the incoming
//   wave a true plane wave. Behind the wall every edge absorbs, as open space would.
const DT = 0.45, ABSORBER = 30;

export function createDoubleSlit({ nx = 340, ny = 212, wavenumber = 0.55, slitOffsets = [-15, 15], slitHalfWidth = 4, wallAt = 50, sourceAt = 38 } = {}) {
  const re = new Float32Array(nx * ny), im = new Float32Array(nx * ny);
  // `damping` multiplies the wave after every update: 1 in free space, 0 inside the
  // wall (so the wall is perfectly hard and nothing leaks through it), and a little
  // under 1 inside the absorbing layers.
  const damping = new Float32Array(nx * ny).fill(1);
  // The centre line runs between two rows, so the two slits are exact mirror images.
  const mid = (ny - 1) / 2;
  const inSlit = (j) => slitOffsets.some((o) => Math.abs(j - mid - o) <= slitHalfWidth);

  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const n = j * nx + i;
      // Distance into an absorbing layer: behind the source, and around the far side.
      const depth = i < wallAt ? ABSORBER - i : ABSORBER - Math.min(nx - 1 - i, j, ny - 1 - j);
      if (depth > 0) damping[n] = 1 - 0.06 * (depth / ABSORBER) ** 2;
      if (Math.abs(i - wallAt) <= 1 && !inSlit(j)) damping[n] = 0;
    }
  }

  // Energy of a plane wave with this wavenumber on the grid, and the frequency the
  // leapfrog scheme needs to be driven at to produce exactly that energy.
  const energy = 1 - Math.cos(wavenumber);
  const frequency = (2 / DT) * Math.asin((DT * energy) / 2);

  // into += sign * dt * H(from), with H = -1/2 laplacian.
  const kick = (from, into, sign) => {
    for (let j = 1; j < ny - 1; j++) {
      for (let n = j * nx + 1, end = j * nx + nx - 1; n < end; n++) {
        const laplacian = (4 * (from[n - 1] + from[n + 1] + from[n - nx] + from[n + nx]) + from[n - nx - 1] + from[n - nx + 1] + from[n + nx - 1] + from[n + nx + 1] - 20 * from[n]) / 6;
        into[n] = (into[n] - sign * DT * 0.5 * laplacian) * damping[n];
      }
    }
    // Mirror edges in front of the wall.
    const last = (ny - 1) * nx;
    for (let i = 0; i <= wallAt + 1; i++) {
      into[i] = into[i + nx];
      into[last + i] = into[last + i - nx];
    }
  };

  let steps = 0;
  let emitter = [];
  let emitterAge = 0;
  // A held source is kept gentle, so that it adds to the picture without taking it over:
  // this part of the strength that one tenth of the incoming wave's power would give.
  const emitterStrength = 0.15;
  const emitterLevel = () => {
    const t = Math.min(1, emitterAge / 40);
    return t * t * (3 - 2 * t);
  };
  const driveEmitter = (field, value) => {
    // Intensity is proportional to amplitude squared: one tenth of the power.
    const level = emitterLevel() * Math.sqrt(0.1) * emitterStrength;
    for (const [n, weight] of emitter) field[n] += value * weight * level;
  };
  return {
    nx, ny, wallAt, mid, re, im,
    wavelength: (2 * Math.PI) / wavenumber,
    slitOffsets, slitHalfWidth,
    get steps() {
      return steps;
    },
    get emitterLevel() { return emitter.length ? emitterLevel() : 0; },
    // A small source uses the same time-dependent drive as the incoming plane wave.
    // Its Gaussian footprint makes a soft spot instead of a hard-edged marker.
    setEmitter(ci, cj, radius = 3) {
      // Moving an active source preserves its ramp and plateau.
      if (!emitter.length || ci == null || cj == null) emitterAge = 0;
      emitter = [];
      if (ci == null || cj == null) return;
      const reach = Math.ceil(radius * 3);
      for (let j = Math.max(1, Math.floor(cj - reach)); j <= Math.min(ny - 2, cj + reach); j++) {
        for (let i = Math.max(wallAt + 2, Math.floor(ci - reach)); i <= Math.min(nx - 2, ci + reach); i++) {
          emitter.push([j * nx + i, Math.exp(-((i - ci) ** 2 + (j - cj) ** 2) / (2 * radius * radius))]);
        }
      }
    },
    step() {
      if (emitter.length) emitterAge++;
      // psi_t = -i (H psi + A exp(-i w t)) on the source column; the real part lives at
      // whole steps and the imaginary part half a step later.
      const strength = 0.02 * Math.min(1, steps / 200);
      const sine = -strength * DT * Math.sin(frequency * steps * DT);
      const cosine = -strength * DT * Math.cos(frequency * (steps + 0.5) * DT);
      for (let n = sourceAt; n < nx * ny; n += nx) re[n] += sine;
      driveEmitter(re, sine);
      kick(im, re, 1);
      for (let n = sourceAt; n < nx * ny; n += nx) im[n] += cosine;
      driveEmitter(im, cosine);
      kick(re, im, -1);
      steps++;
    },
    // Thins the wave a little inside a soft-edged disc: a small, mostly transparent
    // absorber. `strength` is the fraction removed per step at its centre.
    absorb(ci, cj, radius, strength) {
      const reach = radius + 3;
      for (let j = Math.max(1, Math.floor(cj - reach)); j <= Math.min(ny - 2, cj + reach); j++) {
        for (let i = Math.max(wallAt + 2, Math.floor(ci - reach)); i <= Math.min(nx - 2, ci + reach); i++) {
          const keep = 1 - strength * (1 - Math.min(1, Math.max(0, (Math.hypot(i - ci, j - cj) - radius) / 3)));
          re[j * nx + i] *= keep;
          im[j * nx + i] *= keep;
        }
      }
    },
    density(i, j) {
      const n = j * nx + i;
      return re[n] * re[n] + im[n] * im[n];
    },
  };
}

// Steps needed for the wave to cross the grid and settle into a steady pattern.
export function settleSteps({ nx, ny, wallAt }, wavenumber) {
  const farthest = Math.hypot(nx - wallAt, ny / 2) + wallAt;
  return Math.ceil((farthest / Math.sin(wavenumber) + 250) / DT);
}
