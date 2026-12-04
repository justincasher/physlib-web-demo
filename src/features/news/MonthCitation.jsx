// "Cite this month" on a monthly update: a button that opens a panel with a reference
// to the report, ready to copy, and a BibTeX record to download. `data` is the
// month's report from src/data/monthly-updates.
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { site } from "../../site/site.js";

// A citation gives the report's lasting address on physlib.io.
const citationUrl = (slug) => `${site.origin}/monthly-updates/${slug}`;

// The contributor's profile name, or failing that their GitHub login.
const displayName = (contributor) => contributor.name?.trim() || contributor.login?.trim() || "Unknown Contributor";

// "Alex Zughaid" sorts under "Zughaid"; a one-word login sorts under itself.
function surnameOf(fullName) {
  const parts = fullName.trim().split(/\s+/);
  return parts[parts.length - 1] ?? fullName;
}

// "Alex Zughaid" becomes "Zughaid, A."; a one-word login is left as it is.
function invertedName(fullName) {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length < 2) return fullName;
  const initials = parts.slice(0, -1).map((part) => `${part[0]?.toUpperCase() ?? ""}.`).join("");
  return `${parts[parts.length - 1]}, ${initials}`;
}

// Harvard (Bath) joins authors with commas, and "and" before the last.
function joinAuthors(names) {
  if (names.length < 2) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// The month's contributors, by surname, as an academic byline lists them.
const authorsOf = (data) => [...data.contributors].sort((a, b) => surnameOf(displayName(a)).localeCompare(surnameOf(displayName(b)), "en"));

// "June 2026", where the report's own label is "Jun 2026".
const longPeriod = (data) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(data.year, data.month - 1, 1)));

function harvardBathReference(data, accessed) {
  const accessedOn = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(accessed);
  const authors = joinAuthors(authorsOf(data).map((contributor) => invertedName(displayName(contributor))));
  const doi = data.zenodoDoi ? ` doi: ${data.zenodoDoi}.` : "";
  return `${authors} (${data.year}) Physlib: ${longPeriod(data)} [PDF]. Available from: ${citationUrl(data.slug)} [Accessed ${accessedOn}].${doi}`;
}

const BIBTEX_MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

// BibTeX separates authors with " and ", each written "Surname, Given names".
function bibTexAuthors(data) {
  return authorsOf(data).map((contributor) => {
    const full = displayName(contributor);
    const parts = full.trim().split(/\s+/);
    if (parts.length < 2) return `{${full}}`;
    return `${parts[parts.length - 1]}, ${parts.slice(0, -1).join(" ")}`;
  }).join(" and ");
}

function bibTexRecord(data, accessed) {
  const urldate = accessed.toISOString().slice(0, 10);
  const lines = [
    `@techreport{physlib-${data.slug},`,
    `  author       = {${bibTexAuthors(data)}},`,
    `  title        = {Physlib: ${longPeriod(data)}},`,
    `  year         = {${data.year}},`,
    `  month        = ${BIBTEX_MONTHS[data.month - 1] ?? "jan"},`,
    // The day the report was generated.
    `  date         = {${data.generatedAt.slice(0, 10)}},`,
    `  url          = {${citationUrl(data.slug)}},`,
    `  urldate      = {${urldate}},`,
  ];
  if (data.zenodoDoi) lines.push(`  doi          = {${data.zenodoDoi}},`);
  lines.push(`  note         = {Accessed ${urldate}.},`, "}");
  return lines.join("\n");
}

function Icon({ children, ...props }) {
  return <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>{children}</svg>;
}

export default function MonthCitation({ data }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  // The day of access is fixed when the panel opens, so the reference and the
  // BibTeX file agree.
  const [accessed, setAccessed] = useState(() => new Date());
  const root = useRef(null);
  const button = useRef(null);
  const panelId = useId();

  const close = useCallback(() => {
    setOpen(false);
    setCopied(false);
    button.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    setAccessed(new Date());
    const onKey = (event) => event.key === "Escape" && close();
    const onPointer = (event) => !root.current?.contains(event.target) && close();
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open, close]);

  const reference = harvardBathReference(data, accessed);
  const bibTex = bibTexRecord(data, accessed);

  // Copying can be refused by the browser; the reference can still be selected by hand.
  const copy = () => navigator.clipboard.writeText(reference).then(() => {
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }).catch(() => {});

  return (
    <div className="cite" ref={root}>
      <button ref={button} type="button" className="mu-action" onClick={() => setOpen((value) => !value)} aria-haspopup="dialog" aria-expanded={open} aria-controls={panelId}>
        <Icon fill="currentColor" stroke="none"><path d="M7.17 6C4.87 7.13 3 9.5 3 12.5V18h6v-6H6c0-2.03 1.4-3.66 3.17-4.4L7.17 6Zm10 0c-2.3 1.13-4.17 3.5-4.17 6.5V18h6v-6h-3c0-2.03 1.4-3.66 3.17-4.4L17.17 6Z" /></Icon>
        Cite this month
      </button>

      {open && (
        <div id={panelId} role="dialog" aria-label="Cite this month" className="cite-panel">
          <div className="cite-row">
            <h3>Cite this month</h3>
            <button type="button" onClick={close} aria-label="Close"><Icon><path d="M6 6l12 12M18 6L6 18" /></Icon></button>
          </div>
          <div className="cite-row">
            <span className="cite-style">Harvard (Bath)</span>
            <button type="button" onClick={copy}>
              {copied
                ? <><Icon><path d="m5 12 5 5L20 7" /></Icon>Copied</>
                : <><Icon strokeWidth="1.6"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></Icon>Copy</>}
            </button>
          </div>
          <p className="cite-reference">{reference}</p>
          <a className="cite-download" href={`data:application/x-bibtex;charset=utf-8,${encodeURIComponent(bibTex)}`} download={`physlib-${data.slug}.bib`}>
            Download BibTeX
            <Icon width="12" height="12"><path d="M12 4v12m0 0-4-4m4 4 4-4M4 20h16" /></Icon>
          </a>
        </div>
      )}
    </div>
  );
}
