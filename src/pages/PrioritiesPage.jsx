import { marked } from "marked";
import DOMPurify from "dompurify";
import PageShell from "../components/PageShell.jsx";
import Guide from "../components/Guide.jsx";
import { Note } from "../components/prose.jsx";
import GrowthCharts from "../components/GrowthCharts.jsx";
import DownstreamProjects from "../components/DownstreamProjects.jsx";
import { site, to } from "../lib/site.js";
import { parseSponsorPitch, splitBlocks, localiseLinks } from "../lib/sponsorPitch.js";
import text from "../data/Sponsor.md?raw";
import growth from "../data/Growth.json";
import downstream from "../data/Downstream.json";
import "../styles/pages/sponsor.css";

const external = { target: "_blank", rel: "noopener noreferrer" };
const pitch = parseSponsorPitch(text);

// The blocks a `<!-- name -->` marker in Sponsor.md can ask for.
const blocks = {
  "growth-charts": <GrowthCharts growth={growth} />,
  "downstream-cards": <DownstreamProjects groups={downstream} />,
};

// Ids a section's heading used to have, kept as anchors so old links still land on it.
const previousHeadingIds = {
  "funding-priorities-and-estimated-costs": ["what-funding-would-make-possible", "projects-and-estimated-costs", "what-we-could-do-with-your-support"],
  // "Community and review" was removed; its links now land on the section that covers the community.
  "where-physlib-is-today": ["community-and-review", "who-you-would-be-supporting"],
};

// The section the intro's "Our funding priorities" link (#priorities) points to.
const PRIORITIES_SECTION = "funding-priorities-and-estimated-costs";

// Markdown from Sponsor.md as HTML: cleaned, with its links to other pages of the site
// sent through `to` and its links to other sites opening in a new tab. Sponsor.md also
// holds a little HTML of its own (an anchor, and the footnote numbers put in by
// parseSponsorPitch), which is kept.
const html = (markdown, inline) => localiseLinks(DOMPurify.sanitize(inline ? marked.parseInline(markdown) : marked.parse(markdown)), to);

// The page's parts, for the list beside the text: one for each `##` section of Sponsor.md.
const contents = [{ title: "On this page", links: pitch.sections.map((section) => ({ label: section.heading, href: `#${section.id}` })) }];

function Pitch({ children }) {
  return <div className="prose" dangerouslySetInnerHTML={{ __html: html(children) }} />;
}

export default function PrioritiesPage() {
  return (
    <PageShell wide title={pitch.title} intro={<span className="sponsor-intro" dangerouslySetInnerHTML={{ __html: html(pitch.intro, true) }} />}>
      <Guide toc={contents}>
      <div className="sponsor-help" id="contribute">
        <Note title="Ways to help">
          <p>
            If you come across a grant call that fits one of Physlib&apos;s funding priorities, share the link in the{" "}
            <a href={site.zulip} {...external}>Physlib channel on Lean Zulip</a> or{" "}
            <a href="mailto:js4814@bath.ac.uk">email Joseph Tooby-Smith</a>. Include the deadline if there is one. To discuss a specific funding
            opportunity, contact Joseph Tooby-Smith directly.
          </p>
        </Note>
      </div>

      {/* One block per `##` section of Sponsor.md. */}
      {pitch.sections.map((section) => (
        <section key={section.id} id={previousHeadingIds[section.id]?.[0]} className="pitch-section">
          {previousHeadingIds[section.id]?.slice(1).map((oldId) => <span key={oldId} id={oldId} className="pitch-anchor" aria-hidden="true" />)}
          <div id={section.id === PRIORITIES_SECTION ? "priorities" : undefined} className="pitch-heading">
            <h2 id={section.id}>{section.heading}</h2>
          </div>
          <div className="sponsor-pitch">
            {splitBlocks(section.body).map((part, j) => (part.block ? <div key={j}>{blocks[part.block] ?? null}</div> : <Pitch key={j}>{part.text}</Pitch>))}
          </div>
        </section>
      ))}

      <p id="sponsors" className="sponsor-closing">
        See who already supports Physlib on the <a href={to("/sponsors")}>sponsors page</a>.
      </p>

      {pitch.footnotes.length > 0 && (
        <section aria-label="Footnotes" className="sponsor-footnotes">
          <ol>
            {pitch.footnotes.map((note) => (
              <li key={note.label} id={`footnote-${note.label}`}>
                <span>{note.number}.</span>
                <span dangerouslySetInnerHTML={{ __html: html(note.text, true) }} />
              </li>
            ))}
          </ol>
        </section>
      )}
      </Guide>
    </PageShell>
  );
}
