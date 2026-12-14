import { useEffect } from "react";
import { scrollToHash } from "../../site/scrollToHash.js";
import NavBar from "../../site/NavBar.jsx";
import SiteFooter from "../../site/SiteFooter.jsx";
import ButtonIcon from "../../ui/ButtonIcon.jsx";
import HeroGraphic from "./HeroGraphic.jsx";
import PhyslibLogo from "./PhyslibLogo.jsx";
import AreaIcon from "./AreaIcon.jsx";
import { name, headline, intro, heroLinks, initiatives, contributions, allContributions } from "./content.js";
import allAreas from "../../data/Areas.json";
import "../../styles/bands.css";
import "./home.css";

// The areas shown on the home page, in the order a physics course meets them. Each is an
// area of the Globe and links to it there (/globe#/Relativity); the rest of the Globe's
// areas are one click away.
const featured = ["ClassicalMechanics", "Electromagnetism", "Relativity", "QuantumMechanics", "QFT", "Particles", "StatisticalMechanics", "Thermodynamics", "CondensedMatter", "QuantumInfo", "Cosmology", "ClassicalFieldTheory"];
const areas = featured.map((key) => allAreas.find((area) => area.name === key)).filter(Boolean);

export default function HomePage() {
  // A link such as /#areas from another page.
  useEffect(scrollToHash, []);

  // Each section under the first screen is a card: it fills the screen, stops at the top,
  // and the next card slides up over it (see .bb-home in home.css). A card taller than
  // the screen stops only once its foot has come into view, so none of it is lost.
  useEffect(() => {
    const cards = [...document.querySelectorAll(".bb-home main > .bb-band")];
    const place = () => cards.forEach((card) => card.style.setProperty("--card-top", `${Math.min(0, window.innerHeight - card.offsetHeight)}px`));
    const sizes = new ResizeObserver(place);
    cards.forEach((card) => sizes.observe(card));
    window.addEventListener("resize", place);
    place();
    return () => {
      sizes.disconnect();
      window.removeEventListener("resize", place);
    };
  }, []);

  return (
    <div className="bb bb-home">
      <NavBar />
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
                  <a href={`/globe#/${area.name}`}>
                    <span className="bb-area-icon"><AreaIcon name={area.name} /></span>
                    <h3>{area.label}</h3>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="theme-white bb-band bb-band-flat" id="initiatives" data-tone="light">
          <div className="wrap">
            <h2>Physlib and PhyslibAlpha</h2>
            <ul className="bb-libraries">
              {initiatives.map((item) => (
                <li key={item.name} className={`bb-library bb-library-${item.tone}`}>
                  <h3>{item.name}</h3>
                  <p className="bb-library-count"><strong>{item.count}</strong> declarations</p>
                  <p className="bb-library-goal"><span>Your goal</span>{item.goal}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="theme-light bb-band bb-band-flat bb-band-blue" id="contribute" data-tone="light" data-band="blue">
          <div className="wrap">
            <div className="bb-band-head">
              <h2>Contribute</h2>
              <a className="bb-more" href={allContributions}>All the ways to contribute</a>
            </div>
            <ul className="bb-contribute">
              {contributions.map((way) => (
                <li key={way.title}>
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
