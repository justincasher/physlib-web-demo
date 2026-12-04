// Maths, drawn by KaTeX. KaTeX is not a dependency of this site yet, so it is fetched
// from a public CDN the first time a formula is shown. Until it arrives, and if it never
// does, the formula is shown as the LaTeX it was written in.
import { useEffect, useMemo, useState } from "react";
import DOMPurify from "dompurify";

const KATEX_SCRIPT = "https://cdn.jsdelivr.net/npm/katex@0.16.47/dist/katex.min.js";
const KATEX_STYLES = "https://cdn.jsdelivr.net/npm/katex@0.16.47/dist/katex.min.css";
const KATEX_TIMEOUT = 15000;

let loading;

// Resolves with KaTeX once its script has run; rejects if it cannot be fetched in time.
export function loadKatex() {
  if (typeof window === "undefined") return Promise.reject(new Error("KaTeX needs a browser"));
  if (window.katex) return Promise.resolve(window.katex);
  loading ??= new Promise((resolve, reject) => {
    const styles = document.createElement("link");
    styles.rel = "stylesheet";
    styles.href = KATEX_STYLES;
    styles.crossOrigin = "anonymous";
    document.head.append(styles);

    const script = document.createElement("script");
    script.src = KATEX_SCRIPT;
    script.async = true;
    script.crossOrigin = "anonymous";
    const timer = setTimeout(() => reject(new Error("KaTeX took too long to load")), KATEX_TIMEOUT);
    script.onload = () => {
      clearTimeout(timer);
      if (window.katex) resolve(window.katex);
      else reject(new Error("KaTeX did not load"));
    };
    script.onerror = () => {
      clearTimeout(timer);
      reject(new Error("KaTeX could not be fetched"));
    };
    document.head.append(script);
  });
  return loading;
}

function useKatex() {
  const [katex, setKatex] = useState(() => (typeof window !== "undefined" && window.katex) || null);
  useEffect(() => {
    if (katex) return undefined;
    let current = true;
    loadKatex().then((loaded) => { if (current) setKatex(() => loaded); }).catch(() => {});
    return () => { current = false; };
  }, [katex]);
  return katex;
}

// One formula. `display` sets it on its own line, as $$…$$ does.
export function Tex({ tex, display = false }) {
  const katex = useKatex();
  const html = useMemo(() => {
    if (!katex) return null;
    try {
      return DOMPurify.sanitize(katex.renderToString(tex, { displayMode: display, throwOnError: false, output: "html" }));
    } catch {
      return null;
    }
  }, [katex, tex, display]);
  if (!html) return <code className="apimap-tex-source">{display ? `$$${tex}$$` : `$${tex}$`}</code>;
  return <span className={display ? "apimap-tex apimap-tex-display" : "apimap-tex"} role="math" aria-label={tex} dangerouslySetInnerHTML={{ __html: html }} />;
}
