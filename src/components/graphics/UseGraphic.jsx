import { useEffect, useRef } from "react";
import { startUse } from "../../lib/sketches/uses.js";

// The moving picture beside each use of Physlib in the opening band of the home page.
// `kind` is "test", "compress" or "verify" and `look` picks one of its drawings, which
// are in ../../lib/sketches/uses.js.
export default function UseGraphic({ kind, look }) {
  const ref = useRef(null);
  useEffect(() => startUse(ref.current, kind, look), [kind, look]);
  return <canvas ref={ref} className="use-graphic" aria-hidden="true" />;
}
