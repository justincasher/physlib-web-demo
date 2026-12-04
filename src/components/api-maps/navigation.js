// Moving about the API Maps page. The part of the address after "#" names the map being
// read, so nothing else on the page may use it: places inside an article are reached by
// scrolling, never by a link to "#id".
import { readNewApiMapQuery } from "../../lib/apiMaps.js";

// Whether the page is showing the reader (and not the "Create an API Map" view), so a
// link to a map can be followed without loading the page again.
export function onReaderView() {
  return !readNewApiMapQuery(window.location.search).isNew;
}

// A plain click, as opposed to one that asks for a new tab or window.
export function isPlainClick(event) {
  return !(event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
}

// To the top of the article: its heading in the edit view, the page's title otherwise.
export function scrollToApiMapArticle() {
  const heading = document.getElementById("api-map-reader-title");
  if (heading) heading.scrollIntoView({ block: "start", inline: "nearest", behavior: "instant" });
  else window.scrollTo({ top: 0, behavior: "instant" });
}

// Shows the map at `path` ("" for the opening view). Selections made in the dependency
// map keep their reading position; links in an article and in the side list move to the
// top of the selected map. Both keep the address's query.
export function selectApiMapEntry(path, { scrollToArticle = false } = {}) {
  const hash = path ? `#${path}` : "";
  if (window.location.hash !== hash) {
    history.pushState(null, "", window.location.pathname + window.location.search + hash);
    window.dispatchEvent(new CustomEvent("hashchange", { detail: { scrollToArticle } }));
  } else if (scrollToArticle) {
    scrollToApiMapArticle();
  }
}

// Scrolls to a part of the article and briefly highlights it, so the reader sees which
// reference a citation pointed at.
export function scrollToArticleId(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.remove("apimap-flash");
  // Restart the animation even when the same target is hit twice.
  void el.offsetWidth;
  el.classList.add("apimap-flash");
}
