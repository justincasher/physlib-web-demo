// How many of `widths` fit in `rows` rows of width `room` with `gap` between them,
// leaving space for a trailing note of width `note` if not all of them fit.
export function fitPeople(widths, room, gap, note, rows = 2) {
  const pack = (count, extra) => {
    let row = 1, used = 0;
    for (const width of [...widths.slice(0, count), ...(extra ? [extra] : [])]) {
      if (used && used + gap + width > room) {
        row++;
        used = 0;
      }
      used += (used ? gap : 0) + width;
    }
    return row <= rows;
  };
  if (pack(widths.length, 0)) return widths.length;
  let count = widths.length - 1;
  while (count > 0 && !pack(count, note)) count--;
  return count;
}
