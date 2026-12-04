import PageShell from "../components/PageShell.jsx";
import { Section, ButtonLink } from "../components/prose.jsx";
import { to } from "../lib/site.js";
import sponsors from "../data/Sponsors.json";
import "../styles/pages/sponsor.css";

export default function SponsorsPage() {
  return (
    <PageShell title="Sponsors" intro="Physlib is grateful to the organisations and people who support it.">
      <Section id="current-sponsors" title="Current sponsors">
        <ul className="sponsor-list">
          {sponsors.map((sponsor) => (
            <li key={sponsor.name}>
              <a href={sponsor.url} target="_blank" rel="noopener noreferrer">
                {/* A sponsor's logo is shown in place of its name when it has one (public/images). */}
                {sponsor.logo ? <img src={sponsor.logo} alt={sponsor.name} width={sponsor.logoWidth} height={sponsor.logoHeight} /> : sponsor.name}
              </a>
              <p>{sponsor.support}</p>
            </li>
          ))}
        </ul>
      </Section>

      <div className="sponsors-next">
        <p>Explore the research and infrastructure projects the community would like to take on.</p>
        <ButtonLink href={to("/priorities")}>Project Priorities</ButtonLink>
      </div>
    </PageShell>
  );
}
