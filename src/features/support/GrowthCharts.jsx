// The growth charts of the Project Priorities page: four small charts sharing one time
// axis, each with the current value, the value a year earlier, and a link to where the
// number can be checked. `growth` is src/data/Growth.json. Styled by sponsor.css.
import { site } from "../../site/site.js";
import { WIDTH, HEIGHT, monthLabel, formatCount, linePaths, endPercent, bars, tileSummary } from "./growth.js";

const external = { target: "_blank", rel: "noopener noreferrer" };

function GrowthTile({ tile, series }) {
  const { values, now, before, yearAgo, years } = tileSummary(series, tile);
  const paths = tile.kind === "line" ? linePaths(values) : null;
  return (
    <figure className="growth-tile">
      <figcaption>{tile.label}</figcaption>
      <p className="growth-now">{formatCount(now)}</p>
      <p className="growth-before">from {formatCount(before)} in {monthLabel(yearAgo.month)}</p>

      <div className="growth-chart">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`${tile.label}: ${formatCount(values[0])} in ${monthLabel(series[0].month)}, ${formatCount(values.at(-1))} in ${monthLabel(series.at(-1).month)}`}
        >
          {years.map((year) => (
            <line key={year.label} className="growth-rule" x1={(year.percent / 100) * WIDTH} x2={(year.percent / 100) * WIDTH} y1={0} y2={HEIGHT} vectorEffect="non-scaling-stroke" />
          ))}
          <line className="growth-rule" x1={0} x2={WIDTH} y1={HEIGHT} y2={HEIGHT} vectorEffect="non-scaling-stroke" />
          {paths ? (
            <>
              <path d={paths.area} fill="currentColor" opacity={0.1} />
              <path d={paths.line} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </>
          ) : (
            bars(values).map((bar, i) => (
              <rect key={i} x={bar.x} y={bar.y} width={bar.width} height={bar.height} fill="currentColor" opacity={bar.partial ? 0.35 : 0.85} />
            ))
          )}
        </svg>
        {/* Drawn in HTML so it stays round: the SVG is stretched to the tile's width. */}
        {paths && <span className="growth-dot" aria-hidden="true" style={{ top: `${endPercent(values)}%` }} />}
      </div>
      <div className="growth-years" aria-hidden="true">
        {years.map((year) => <span key={year.label} style={{ left: `${year.percent}%` }}>{year.label}</span>)}
      </div>

      <p className="growth-source">
        <span>{tile.note}</span>
        <a href={tile.sourceUrl} {...external}>{tile.sourceLabel}</a>
      </p>
    </figure>
  );
}

export default function GrowthCharts({ growth }) {
  const { series, repo, headSha } = growth;
  const base = `https://github.com/${repo}`;
  const tiles = [
    {
      label: "Lines of reviewed Lean",
      value: (m) => m.lines,
      kind: "line",
      sourceUrl: `${base}/tree/${headSha}`,
      sourceLabel: "Source code",
      note: "The step in March 2026 is QuantumInfo joining.",
    },
    {
      label: "Contributors",
      value: (m) => m.contributors,
      kind: "line",
      sourceUrl: `${base}/graphs/contributors`,
      sourceLabel: "GitHub",
      note: "People with an accepted pull request.",
    },
    {
      label: "Pull requests proposed",
      value: (m) => m.pullRequests,
      headline: (s) => s.at(-1)?.pullRequestsTotal ?? 0,
      kind: "bars",
      sourceUrl: `${base}/pulls?q=is%3Apr`,
      sourceLabel: "GitHub",
      note: "Bars show each month; this month so far is lighter.",
    },
    {
      label: "GitHub stars",
      value: (m) => m.stars,
      kind: "line",
      sourceUrl: "https://star-history.com/#leanprover-community/physlib&Date",
      sourceLabel: "Star history",
    },
  ];

  return (
    <div className="growth">
      <div className="growth-tiles">
        {tiles.map((tile) => <GrowthTile key={tile.label} tile={tile} series={series} />)}
      </div>
      <p className="growth-caption">
        Monthly from {monthLabel(series[0].month)} to {monthLabel(series.at(-1).month)}. Code is counted in the reviewed libraries,{" "}
        {growth.libraries.join(" and ")}, at the last commit of each month; PhyslibAlpha is not included. Generated from Physlib&apos;s git
        history and the GitHub API by{" "}
        <a href={`${site.websiteRepo}/blob/main/pipeline/scripts/generate-growth.js`} {...external}>this script</a>
        , which records the commit each month was measured at.
      </p>
    </div>
  );
}
