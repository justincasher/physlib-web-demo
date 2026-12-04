// The still line drawing beside each section of the About page, in the fine-line
// manner of the home page's pictures. Each takes its section's heading in the
// sense a physicist would also read it:
//   mission        a space mission: a rocket, and nothing else
//   values         measured values: points lying on one bell curve among the many
//                  they might have followed
//   beneficiaries  those who receive: two planets orbiting a star, one for each
//                  of the section's two audiences
//   impact         a collision inside a collider: two beams meeting, and the
//                  curved tracks of what flies out

import { useEffect, useRef } from "react";
import { startUse } from "../../lib/sketches/uses.js";

// All four are drawn on a canvas from many fine lines, as the home page's pictures are
// (lib/sketches/uses.js).
const canvases = { mission: "rocket", values: "measured", beneficiaries: "system", impact: "impact" };

function Canvas({ look }) {
  const ref = useRef(null);
  useEffect(() => startUse(ref.current, null, look), [look]);
  return <canvas ref={ref} className="about-canvas" aria-hidden="true" />;
}

export default function AboutGraphic({ kind }) {
  return canvases[kind] ? <Canvas look={canvases[kind]} /> : null;
}
