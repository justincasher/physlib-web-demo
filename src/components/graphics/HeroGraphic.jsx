import { useEffect, useRef } from "react";
import { startWave } from "../../lib/sketches/wave.js";

// The full-bleed graphic behind the title: a simulated double-slit experiment.
// `panelSelector` finds the title panel within the hero, so the wave can be softened behind it.
export default function HeroGraphic({ panelSelector }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    // On a phone there is no animation: the screen is too narrow for the picture, so the
    // opening is plain (home.css hides the canvas) and the simulation is never started.
    const phone = matchMedia("(max-width: 640px)");
    let stop = () => {};
    const run = () => {
      stop();
      stop = phone.matches ? () => {} : startWave(canvas, canvas.closest("section")?.querySelector(panelSelector));
    };
    run();
    phone.addEventListener("change", run);
    return () => {
      phone.removeEventListener("change", run);
      stop();
    };
  }, [panelSelector]);
  return <canvas ref={ref} className="hero-canvas" aria-hidden="true" />;
}
