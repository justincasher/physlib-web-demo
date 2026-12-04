// The numbers behind the growth charts on the Project Priorities page. The charts are
// drawn in a box WIDTH by HEIGHT that is then stretched to the width of its tile.

export const WIDTH = 300;
export const HEIGHT = 88;
const PAD_TOP = 6;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2026-03" -> "Mar 2026"
export function monthLabel(month) {
  const [year, number] = month.split("-").map(Number);
  return `${MONTHS[number - 1]} ${year}`;
}

export const formatCount = (n) => n.toLocaleString("en-US");

const xAt = (i, n) => (n <= 1 ? 0 : (i / (n - 1)) * WIDTH);
const yAt = (value, max) => PAD_TOP + (1 - value / max) * (HEIGHT - PAD_TOP);

// The line through the values and the filled area under it, as SVG paths.
export function linePaths(values) {
  const max = Math.max(...values, 1);
  const line = `M${values.map((v, i) => `${xAt(i, values.length).toFixed(1)},${yAt(v, max).toFixed(1)}`).join("L")}`;
  return { line, area: `${line}L${WIDTH},${HEIGHT}L0,${HEIGHT}Z` };
}

// How far down the box the last point of a line sits, as a percentage.
export function endPercent(values) {
  const max = Math.max(...values, 1);
  return (yAt(values[values.length - 1], max) / HEIGHT) * 100;
}

// One bar per value. The last month is still in progress, so it is marked `partial`.
export function bars(values) {
  const max = Math.max(...values, 1);
  const slot = WIDTH / values.length;
  return values.map((v, i) => {
    const height = (v / max) * (HEIGHT - PAD_TOP);
    return { x: i * slot + slot * 0.15, y: HEIGHT - height, width: slot * 0.7, height, partial: i === values.length - 1 };
  });
}

// What one tile shows. `tile` is { value(month), headline?(series), kind: "line" | "bars" }:
// `value` is what is plotted for each month, and `headline` gives the big number when it
// is not simply the last plotted value.
export function tileSummary(series, tile) {
  const values = series.map(tile.value);
  const yearAgo = series[Math.max(0, series.length - 13)];
  return {
    values,
    now: tile.headline ? tile.headline(series) : values.at(-1),
    before: tile.headline ? tile.headline(series.slice(0, series.length - 12)) : tile.value(yearAgo),
    yearAgo,
    // Where each January falls along the time axis, as a percentage of its width.
    years: series
      .map((month, i) => ({ month, i }))
      .filter(({ month }) => month.month.endsWith("-01"))
      .map(({ month, i }) => ({
        label: month.month.slice(0, 4),
        percent: tile.kind === "bars" ? ((i + 0.5) / series.length) * 100 : (xAt(i, series.length) / WIDTH) * 100,
      })),
  };
}
