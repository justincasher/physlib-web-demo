import Wordmark from "./Wordmark.jsx";
import { navSections, footerLinks, site } from "../lib/site.js";

const link = (item) => (
  <li key={item.label}>
    <a href={item.href} {...(item.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{item.label}</a>
  </li>
);

// The footer: the name and a few project links, then every page of the site by section,
// keeping the groups a section is written in.
export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-map">
        <div>
          <a className="wordmark" href="/"><Wordmark /></a>
          <p>The library for formalized physics in Lean 4.</p>
          <ul>{footerLinks.map(link)}</ul>
        </div>
        {navSections.map((section) => (
          <div key={section.label}>
            <h2>{section.label}</h2>
            {section.groups ? (
              section.groups.map((group) => (
                <div key={group.label} className="site-footer-group">
                  <h3>{group.label}</h3>
                  <ul>{group.items.map(link)}</ul>
                </div>
              ))
            ) : (
              <ul>{section.items.map(link)}</ul>
            )}
          </div>
        ))}
      </div>
      <p className="site-footer-note">
        Maintained by the <a href={site.github}>Lean prover community</a>. Open source under Apache 2.0.
      </p>
    </footer>
  );
}
