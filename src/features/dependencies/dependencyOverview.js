// The name of a precomputed overview drawing in public/graph-assets: a hash of the exact
// DOT the page draws (labels and styles included), so a stale drawing is never found.
// This non-cryptographic cache key also works on plain HTTP development servers.
/** @param {string} dot */
export function overviewFilename(dot) {
  let hash = 2166136261;
  for (let i = 0; i < dot.length; i++) {
    hash = Math.imul(hash ^ dot.charCodeAt(i), 16777619);
  }
  return `overview-dag-${dot.length.toString(36)}-${(hash >>> 0).toString(16)}.svg`;
}
