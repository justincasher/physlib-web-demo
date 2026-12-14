// Keeps `element`'s data-tone attribute ("dark" or "light"), and data-band, in step with whatever part
// of the page is behind it, found by looking for the nearest [data-tone] ancestor of
// the content under its centre. Returns a function that stops watching.
export function followTone(element) {
  let queued = false;
  const update = () => {
    queued = false;
    const box = element.getBoundingClientRect();
    const under = document.elementsFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    const behind = under.find((el) => !element.contains(el) && el.closest("[data-tone]"));
    const band = behind?.closest("[data-tone]");
    element.dataset.tone = band?.dataset.tone || "dark";
    // A band may also name its own colour (data-band), for the bar to take.
    element.dataset.band = band?.dataset.band || "";
  };
  const schedule = () => {
    if (!queued) requestAnimationFrame(update);
    queued = true;
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  update();
  return () => {
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
  };
}
