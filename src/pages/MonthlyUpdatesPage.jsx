import { monthlyLibraryStats } from "../lib/monthly-library-stats.js";
import { useEffect, useState } from "react";
import { Markdown } from "../components/prose.jsx";
import news from "../data/News.json";
import PageShell from "../components/PageShell.jsx";
import MonthCitation from "../components/MonthCitation.jsx";
import ButtonIcon from "../components/ButtonIcon.jsx";
import { site, to } from "../lib/site.js";
import "../styles/pages/monthly-updates.css";

const external = { target: "_blank", rel: "noopener noreferrer" };

// One report per month, in src/data/monthly-updates/<YYYY-MM>.json. A report is large
// (it lists every new declaration), so only the month being shown is loaded.
const reports = Object.fromEntries(
  Object.entries(import.meta.glob("../data/monthly-updates/*.json")).map(([path, load]) => [path.slice(-12, -5), load]),
);

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_NAMES_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// Every month from `first` up to but not including `until` (or including `last`), newest first.
function monthsBetween(first, { last, until }) {
  const months = [];
  let [year, month] = first.split("-").map(Number);
  for (;;) {
    const slug = `${year}-${String(month).padStart(2, "0")}`;
    if (until ? slug >= until : slug > last) break;
    months.push({ slug, label: `${MONTH_NAMES[month - 1]} ${year}`, monthName: MONTH_NAMES_FULL[month - 1], year, month });
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months.reverse();
}

// The months the archive covers. A month in the range without a report is listed too,
// and says its report has not been generated yet.
const slugs = Object.keys(reports).filter((slug) => /^\d{4}-(0[1-9]|1[0-2])$/.test(slug)).sort();
const notesByMonth = Object.groupBy(news, (item) => {
  const [, month, year] = item.date.split("/");
  return `20${year}-${month}`;
});
const allSlugs = [...new Set([...slugs, ...Object.keys(notesByMonth)])].sort();
const months = allSlugs.length ? monthsBetween(allSlugs[0], { last: allSlugs[allSlugs.length - 1] }) : [];
const years = [...new Set(months.map((month) => month.year))];
// Reports from before the archive's first month exist only as PDFs, starting with May 2024.
const earlier = slugs.length ? monthsBetween("2024-05", { until: allSlugs[0] }) : [];

const addressOf = (slug) => to(`/monthly-updates?month=${slug}`);

// The month the address asks for (?month=2026-11), or the latest.
function monthInAddress() {
  const asked = new URLSearchParams(location.search).get("month");
  return months.some((month) => month.slug === asked) ? asked : months[0]?.slug;
}

const formatNumber = (n) => new Intl.NumberFormat("en-US").format(n);

// A GitHub picture at the size it is shown.
const small = (avatarUrl) => `${avatarUrl}${avatarUrl.includes("?") ? "&" : "?"}s=48`;

const KIND_LABELS = {
  def: "Definitions",
  lemma: "Lemmas",
  theorem: "Theorems",
  instance: "Instances",
  abbrev: "Abbreviations",
  inductive: "Inductive types",
  class: "Classes",
  opaque: "Opaque definitions",
  axiom: "Axioms",
  structure: "Structures",
  informal_definition: "Informal definitions",
  informal_lemma: "Informal lemmas",
};

// The report PDFs are kept on physlib.io, which does not let other sites show them
// inside a page. If this site has its own copies (in public/monthly-updates), they are
// used and the report is shown in the page; otherwise the links lead to physlib.io.
function usePdfHost(slug) {
  const [localSlug, setLocalSlug] = useState(null);
  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    fetch(`/monthly-updates/${slug}.pdf`, { method: "HEAD", signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) {
          setLocalSlug(response.ok && response.headers.get("content-type")?.includes("application/pdf") ? slug : null);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [slug]);
  return localSlug === slug ? { origin: "", local: true } : { origin: site.origin, local: false };
}

// The archive: a link for each month, by year, then the earlier reports.
function ReportLinks({ current, onChoose }) {
  return (
    <>
      {years.map((year) => (
        <div key={year} className="mu-year">
          <p>{year}</p>
          <ul>
            {months.filter((month) => month.year === year).map((month) => (
              <li key={month.slug}>
                <a href={addressOf(month.slug)} aria-current={month.slug === current ? "page" : undefined} onClick={(event) => onChoose(event, month.slug)}>
                  {month.monthName}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {earlier.length > 0 && (
        <details className="mu-earlier">
          <summary>Earlier reports (PDF)</summary>
          <ul>
            {earlier.map((month) => (
              <li key={month.slug}>
                <a href={`${site.origin}/monthly-updates/${month.slug}.pdf`} {...external}>{month.label}</a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function PdfLink({ href }) {
  if (!href) {
    return <span className="mu-action" aria-disabled="true" title="Not generated yet">Read PDF<ButtonIcon name="external" /></span>;
  }
  return <a className="mu-action mu-action-primary" href={href} {...external}>Read PDF<ButtonIcon name="external" /></a>;
}

function NotGenerated() {
  return (
    <p className="mu-empty">
      This report hasn&apos;t been generated yet. It will appear here once
      it&apos;s published.
    </p>
  );
}

function StatsSection({ title, children, className = "" }) {
  return (
    <section className={className}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function StatRow({ label, value, sub }) {
  return (
    <div className="mu-row">
      <span>{label}</span>
      <span><strong>{value}</strong>{sub && <small>{sub}</small>}</span>
    </div>
  );
}

// A contributor or reviewer: picture, name, and a note beside it.
function Person({ label, avatarUrl, href, children }) {
  const who = <>{avatarUrl && <img src={small(avatarUrl)} alt="" width="20" height="20" />}{label}</>;
  return (
    <li className="mu-person">
      {href ? <a href={href} {...external}>{who}</a> : <span>{who}</span>}
      {children}
    </li>
  );
}

function MonthDetail({ data, pdfs }) {
  const kindEntries = Object.entries(data.kindTotals).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1]);
  const totalDeclarations = kindEntries.reduce((sum, [, count]) => sum + count, 0);
  const libraryGroups = monthlyLibraryStats(data.files);
  const charts = ["Physlib", "PhyslibAlpha", "PhysLean"].map((name) => libraryGroups.find((group) => group.name === name)).filter(Boolean);
  const otherGroups = libraryGroups.filter((group) => !charts.includes(group));
  const chartAreas = [...new Set(charts.flatMap((group) => group.areas.map(([area]) => area)))].map((area) => ({
    name: area,
    counts: charts.map((group) => ({ library: group.name, count: group.areas.find(([name]) => name === area)?.[1] ?? 0 })),
  })).sort((a, b) => b.counts.reduce((sum, entry) => sum + entry.count, 0) - a.counts.reduce((sum, entry) => sum + entry.count, 0));
  const chartMax = Math.max(1, ...charts.flatMap((group) => group.areas.map(([, count]) => count)));
  const chartKinds = [...new Set(charts.flatMap((group) => group.kinds.map(([kind]) => kind)))].map((kind) => ({
    name: kind,
    counts: charts.map((group) => ({ library: group.name, count: group.kinds.find(([name]) => name === kind)?.[1] ?? 0 })),
  })).sort((a, b) => b.counts.reduce((sum, entry) => sum + entry.count, 0) - a.counts.reduce((sum, entry) => sum + entry.count, 0));
  const kindMax = Math.max(1, ...chartKinds.flatMap((kind) => kind.counts.map(({ count }) => count)));
  const firstTime = data.contributors.filter((contributor) => contributor.firstTime).length;
  const pdfUrl = data.pdfUrl && `${pdfs.origin}${data.pdfUrl}`;
  const showPdf = pdfUrl && pdfs.local;

  return (
    <article className="mu-detail">
      <header className="mu-head">
        <div>
          <p className="mu-eyebrow">Monthly report</p>
          <h2>{MONTH_NAMES_FULL[data.month - 1]} {data.year}</h2>
          <p><a href={`https://github.com/${data.repo}`} {...external}>{data.repo}</a></p>
        </div>
        <div className="mu-actions"><PdfLink href={pdfUrl} /><MonthCitation data={data} /></div>
      </header>
      <div className="mu-stats">
        <StatsSection title="At a glance" className="mu-overview">
          <div className="mu-metrics">
          <StatRow label="Lines changed" value={formatNumber(data.linesChanged)} sub={`+${formatNumber(data.totalAdditions)} −${formatNumber(data.totalDeletions)}`} />
          <StatRow label="Commits" value={formatNumber(data.totalCommits)} />
          <StatRow label="Contributors" value={formatNumber(data.contributors.length)} sub={firstTime ? `${firstTime} first-time` : undefined} />
          <StatRow label="New declarations" value={formatNumber(totalDeclarations)} sub={`${formatNumber(data.files.length)} files`} />
          {data.totalFilesChanged !== undefined && (
            <StatRow
              label="Files touched"
              value={formatNumber(data.totalFilesChanged)}
              sub={data.filesAdded || data.filesRemoved ? `+${formatNumber(data.filesAdded ?? 0)} −${formatNumber(data.filesRemoved ?? 0)}` : undefined}
            />
          )}
          </div>
        </StatsSection>

        <section className="mu-library-charts" aria-label="New declarations by library">
          <h3>By physics area</h3>
          <ul className="mu-chart-legend" aria-label="Chart legend">
            {charts.map((group) => <li key={group.name}><span className="mu-library-swatch" data-library={group.name} aria-hidden="true" />{group.name}<span className="mu-legend-total">{formatNumber(group.total)} total</span></li>)}
          </ul>
          <ul className="mu-paired-chart">
            {chartAreas.map((area) => <li className="mu-paired-area" key={area.name}>
              <span className="mu-area-label">{area.name.replace(/([a-z])([A-Z])/g, "$1 $2")}</span>
              <div className="mu-bar-pairs">
                {area.counts.map(({ library, count }) => <div className="mu-paired-bar" key={library} aria-label={`${library}: ${formatNumber(count)} new declarations`}>
                  <span className="mu-pair-name">{library}</span>
                  <div className="mu-pair-track"><span className="mu-pair-fill" data-library={library} style={{ width: `${count / chartMax * 100}%` }} /><span className="mu-pair-count">{formatNumber(count)}</span></div>
                </div>)}
              </div>
            </li>)}
          </ul>
          <h3>By Lean declaration type</h3>
          <p className="mu-breakdown-note">The same declarations, grouped by their role in Lean instead of physics area—not additional declarations.</p>
          <ul className="mu-paired-chart">
            {chartKinds.map((kind) => <li className="mu-paired-area" key={kind.name}>
              <span className="mu-area-label">{KIND_LABELS[kind.name] ?? kind.name}</span>
              <div className="mu-bar-pairs">
                {kind.counts.map(({ library, count }) => <div className="mu-paired-bar" key={library} aria-label={`${library}: ${formatNumber(count)} new declarations`}>
                  <span className="mu-pair-name">{library}</span>
                  <div className="mu-pair-track"><span className="mu-pair-fill" data-library={library} style={{ width: `${count / kindMax * 100}%` }} /><span className="mu-pair-count">{formatNumber(count)}</span></div>
                </div>)}
              </div>
            </li>)}
          </ul>
          {otherGroups.length > 0 && <p className="mu-breakdown-note">
            Not shown in these charts: {otherGroups.map((group) => `${formatNumber(group.total)} declarations in ${group.name}`).join("; ")}.
          </p>}

        </section>

        <StatsSection title="Contributors" className="mu-contributors">
          <p>Lines changed by each contributor.</p>
          {data.contributors.length === 0 ? (
            <p>No commits recorded this month.</p>
          ) : (
            <ul>
              {data.contributors.map((contributor, i) => (
                <Person key={contributor.login ?? contributor.name ?? `anon-${i}`} label={contributor.login ?? contributor.name ?? "unknown"} avatarUrl={contributor.avatar_url} href={contributor.html_url}>
                  <small>{formatNumber(contributor.linesChanged)}</small>
                  {contributor.firstTime && <em>new</em>}
                </Person>
              ))}
            </ul>
          )}
        </StatsSection>

        {data.reviewers?.length > 0 && (
          <StatsSection title="Reviewers" className="mu-reviewers">
            <ul>
              {data.reviewers.map((reviewer) => (
                <Person key={reviewer.login} label={reviewer.name ?? reviewer.login} avatarUrl={reviewer.avatar_url} href={reviewer.html_url}>
                  <small>{reviewer.reviews} review{reviewer.reviews === 1 ? "" : "s"}</small>
                </Person>
              ))}
            </ul>
          </StatsSection>
        )}

        {(data.zenodoDoi || data.zenodoUrl) && (
          <StatsSection title="Permanent archive" className="mu-citation">
            <p>Archived on Zenodo with a permanent DOI for citation.</p>
            <p>
              <a className="mu-doi" href={data.zenodoUrl ?? `https://doi.org/${data.zenodoDoi}`} {...external}>
                {data.zenodoDoi ? `doi.org/${data.zenodoDoi}` : data.zenodoUrl}
              </a>
            </p>
          </StatsSection>
        )}

        <p className="mu-more">
          <a href={data.compareUrl} {...external}>View full diff on GitHub</a>
          <a href={data.commitsUrl} {...external}>View commits</a>
        </p>
      </div>
      <ProjectNotes slug={data.slug} />
      <section className="mu-full-report">
        <h3>Full monthly report</h3>
        {pdfUrl ? <div className="mu-report-content">
          <p>The complete report includes every new declaration and the detailed changes for this month.</p>
          <PdfLink href={pdfUrl} />
          {showPdf && <iframe loading="lazy" className="mu-pdf" src={`${pdfUrl}#view=FitH&navpanes=0`} title={`${data.label} report PDF`} />}
        </div> : <NotGenerated />}
      </section>
    </article>
  );
}

function ProjectNotes({ slug }) {
  const notes = notesByMonth[slug];
  if (!notes?.length) return null;
  return <section className="mu-notes" id="project-notes">
    <h3>Project notes</h3>
    <p>Updates from when the project was called PhysLean.</p>
    <ol>{notes.map((item, i) => {
      const [day, month, year] = item.date.split("/");
      return <li key={i}><time dateTime={`20${year}-${month}-${day}`}>{Number(day)} {MONTH_NAMES[Number(month) - 1]}</time><Markdown text={item.content} /></li>;
    })}</ol>
  </section>;
}

function NotesMonth({ month, pdfs }) {
  return <article className="mu-detail">
    <header className="mu-head"><div><p className="mu-eyebrow">From the archive</p><h2>{month.monthName} {month.year}</h2></div>
      <PdfLink href={`${pdfs.origin}/monthly-updates/${month.slug}.pdf`} />
    </header>
    <ProjectNotes slug={month.slug} />
  </article>;
}

// A month whose report is not there (yet), or is still being fetched.
function MonthPending({ label, loading }) {
  return (
    <div className="mu-detail" aria-busy={loading}>
      <div className="mu-report">
        <header className="mu-head">
          <h2>{label}</h2>
          {!loading && <PdfLink />}
        </header>
        {!loading && <NotGenerated />}
      </div>
    </div>
  );
}

export default function MonthlyUpdatesPage() {
  const [slug, setSlug] = useState(monthInAddress);
  // The loaded report, kept with its month so a slow one never shows under another month.
  const [loaded, setLoaded] = useState(null);
  const pdfs = usePdfHost(slug);
  const month = months.find((entry) => entry.slug === slug);

  useEffect(() => {
    const onPop = () => setSlug(monthInAddress());
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (!month) return;
    document.title = `${month.label} Update · ${site.name}`;
    let current = true;
    reports[slug]?.().then((report) => current && setLoaded({ slug, data: report.default })).catch(() => current && setLoaded({ slug, data: null }));
    return () => { current = false; };
  }, [slug, month]);

  // Choosing a month changes the address and the report, without loading the page again.
  const choose = (event, chosen) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (chosen !== slug) history.pushState(null, "", addressOf(chosen));
    setSlug(chosen);
  };

  const data = loaded?.slug === slug ? loaded.data : null;
  useEffect(() => {
    if (location.hash === "#project-notes") {
      document.getElementById("project-notes")?.scrollIntoView();
    }
  }, [slug, data]);

  const links = <ReportLinks current={slug} onChoose={choose} />;

  return (
    <PageShell
      title="Monthly Updates"
      wide
      intro={<>
        Follow the progress of Physlib, month by month. Explore reports, contributions,
        and project notes from the archive.
      </>}
    >
      {month ? (
        <div className="mu">
          <details key={slug} className="mu-browse">
            <summary>{month.monthName} {month.year} · Browse updates</summary>
            <nav aria-label="Monthly report archive">{links}</nav>
          </details>
          <nav className="mu-archive" aria-label="Monthly report archive">{links}</nav>
          {data ? <MonthDetail key={slug} data={data} pdfs={pdfs} /> : notesByMonth[slug] && !(slug in reports) ? <NotesMonth key={slug} month={month} pdfs={pdfs} /> : <MonthPending label={month.label} loading={slug in reports && loaded?.slug !== slug} />}
        </div>
      ) : (
        <p className="mu-none">No monthly reports have been published yet.</p>
      )}
      <p className="mu-feedback">Reports are generated on the 1st of each month. This feature is in draft; <a href={site.zulip} {...external}>share feedback on Lean Zulip</a>.</p>
    </PageShell>
  );
}
