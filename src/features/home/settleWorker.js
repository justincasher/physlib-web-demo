import { createDoubleSlit, settleSteps } from "./schrodinger.js";

// Runs the double-slit simulation until the wave has settled, away from the page's own
// thread, and hands the settled wave back. Settling is the one heavy part of the hero
// animation (a few tenths of a second of computing, seconds on a slow machine); done
// here it cannot hold up the page while it loads. wave.js starts this and takes the
// result with the simulation's restore().
self.onmessage = ({ data: wavenumber }) => {
  const sim = createDoubleSlit({ wavenumber });
  for (let left = settleSteps(sim, wavenumber); left > 0; left--) sim.step();
  self.postMessage({ re: sim.re, im: sim.im, steps: sim.steps }, [sim.re.buffer, sim.im.buffer]);
};
