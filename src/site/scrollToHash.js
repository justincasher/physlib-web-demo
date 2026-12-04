// A link to part of a page, such as /faq#licence, arrives before the page is drawn, so
// the browser has nothing to scroll to. This goes there once it is drawn; call it as
// useEffect(scrollToHash, []).
export function scrollToHash() {
  if (location.hash.length < 2) return;
  let id = location.hash.slice(1);
  // A hash that is not valid percent-encoding is looked up as it is written.
  try { id = decodeURIComponent(id); } catch {}
  document.getElementById(id)?.scrollIntoView();
}
