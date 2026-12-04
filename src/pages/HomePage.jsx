import { useEffect, useRef } from "react";
import { followTone } from "../lib/tone.js";
import { stackBands } from "../lib/stackBands.js";
import SiteHeader from "../components/SiteHeader.jsx";
import SiteFooter from "../components/SiteFooter.jsx";
import ButtonIcon from "../components/ButtonIcon.jsx";
import HeroGraphic from "../components/graphics/HeroGraphic.jsx";
import PhyslibLogo from "../components/PhyslibLogo.jsx";
import AreaIcon from "../components/graphics/AreaIcon.jsx";
import UseGraphic from "../components/graphics/UseGraphic.jsx";
import LibrariesDiagram from "../components/graphics/LibrariesDiagram.jsx";
import { name, headline, intro, heroLinks, why, initiatives, arena, contributions, allContributions } from "../lib/content.js";
import allAreas from "../data/Areas.json";

// The areas shown on the home page, in the order a physics course meets them. Each is an
// area of the Globe; the rest of the Globe's areas are one click away.
const featured = ["ClassicalMechanics", "Electromagnetism", "Relativity", "QuantumMechanics", "QFT", "Particles", "StatisticalMechanics", "Thermodynamics", "CondensedMatter", "QuantumInfo", "Cosmology", "ClassicalFieldTheory"];
const areas = featured.map((name) => allAreas.find((area) => area.name === name)).filter(Boolean);

export default function HomePage() {
  // The navigation bar changes its colours to suit the band of the page behind it.
  const nav = useRef(null);
  useEffect(() => followTone(nav.current), []);
  // The bands stack like cards as the page scrolls.
  useEffect(() => stackBands([...document.querySelectorAll(".bb-stack main > .bb-band")]), []);
  // A link such as /#areas from another page arrives before the page is drawn, so go there now.
  useEffect(() => {
    if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);


  return (
    <div className="bb bb-stack bb-stack-full">
      <div className="bb-nav" ref={nav}><SiteHeader /></div>
      <section className="bb-hero theme-dark" data-tone="dark">
        <div className="bb-hero-graphic"><HeroGraphic panelSelector=".bb-hero-card" /></div>
        <div className="bb-hero-text">
          <div className="bb-hero-card">
            <h1>
              <span className="sr-only">{name}</span>
              <PhyslibLogo />
            </h1>
            <p className="bb-tagline">{headline}</p>
            <p className="bb-intro">{intro}</p>
            <div className="bb-cta">
              {heroLinks.map((link) => (
                <a key={link.label} className={`bb-button bb-button-${link.kind}`} href={link.href}>
                  {link.iconBefore && <ButtonIcon name={link.iconBefore} />}
                  {link.label}
                  {link.iconAfter && <ButtonIcon name={link.iconAfter} />}
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      <main>
        <section className="theme-white bb-band" id="why" data-tone="light">
          <div className="wrap">
            <h2>{why.heading}</h2>
            <p className="bb-band-intro">{why.intro}</p>
            <ul className="bb-uses">
              {why.uses.map((use) => (
                <li key={use.title}>
                  <div className="bb-use-picture"><UseGraphic kind={use.kind} /></div>
                  <h3>{use.title}</h3>
                  <p>{use.note}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="theme-light bb-band" id="areas" data-tone="light">
          <div className="wrap">
            <div className="bb-band-head">
              <h2>Find your area of physics</h2>
              <p>Physlib aims to be inclusive of each field and its conventions.</p>
              <a className="bb-more" href="/globe">Open the Physlib Globe</a>
            </div>
            <ul className="bb-areas">
              {areas.map((area) => (
                <li key={area.name}>
                  <span className="bb-area-icon"><AreaIcon name={area.name} /></span>
                  <h3>{area.label}</h3>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="theme-white bb-band" id="initiatives" data-tone="light">
          <div className="wrap">
            <h2>Three libraries</h2>
            <div className="bb-libraries-diagram"><LibrariesDiagram /></div>
            <ul className="bb-libraries">
              {initiatives.map((item) => (
                <li key={item.name}>
                  <h3>{item.name}</h3>
                  <p>{item.body}</p>
                  <p className="bb-library-fact">{item.fact}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="theme-light bb-band bb-band-blue" id="contribute" data-tone="light">
          <div className="wrap">
            <div className="bb-band-head">
              <h2>Contribute</h2>
              <a className="bb-more" href={allContributions}>All the ways to contribute</a>
            </div>
            <ul className="bb-contribute">
              {[arena, ...contributions].map((way) => (
                <li key={way.title} id={way === arena ? "arena" : undefined}>
                  <a href={way.href}>
                    <span>
                      <strong>{way.title}</strong>
                      <span>{way.note}</span>
                    </span>
                    <ButtonIcon name="arrow" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <div className="theme-dark bb-foot" data-tone="dark"><SiteFooter /></div>

    </div>
  );
}
