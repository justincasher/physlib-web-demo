// Makes the bands of a page stack like cards: each scrolls up until its end is in view,
// then holds still while the next slides over it. The holding itself is CSS
// (`position: sticky`, see .bb-stack in styles/bands.css); this sets the two numbers it needs on
// each band, and keeps them current:
//   --stick  where the band holds: 0 for a band shorter than the screen, and for a taller
//            one, as far up as brings its foot to the bottom of the screen, so that all of
//            it is seen before it is covered
//   --round  the band's distance from the top of the screen. Its top corners are rounded
//            while it rises and flatten as it arrives: held at the top, rounded corners
//            would show the band behind through them
// Returns a function that stops it.
export function stackBands(bands) {
  const place = () => {
    for (const band of bands) band.style.setProperty("--stick", `${Math.min(0, innerHeight - band.offsetHeight)}px`);
  };
  let frame = 0;
  const round = () => {
    frame = 0;
    for (const band of bands) band.style.setProperty("--round", `${Math.max(0, band.getBoundingClientRect().top)}px`);
  };
  const onScroll = () => {
    frame ||= requestAnimationFrame(round);
  };
  const sizes = new ResizeObserver(place);
  bands.forEach((band) => sizes.observe(band));
  window.addEventListener("resize", place);
  window.addEventListener("scroll", onScroll, { passive: true });
  place();
  round();
  return () => {
    sizes.disconnect();
    window.removeEventListener("resize", place);
    window.removeEventListener("scroll", onScroll);
    cancelAnimationFrame(frame);
  };
}
