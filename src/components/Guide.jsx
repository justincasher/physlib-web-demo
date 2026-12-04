import { useEffect, useState } from "react";

// The layout for a page that explains how to do something: a guide, as against a page
// that presents the project. It is one calm surface with no bands. A list of the page's
// parts stays in view on the left, with the part being read picked out, and the text runs
// down a single readable column beside it. Use it inside PageShell with `wide`.
//   toc  the page's parts, in groups: [{ title, links: [{ label, href: "#id" }] }]
export default function Guide({ toc, children }) {
  const [current, setCurrent] = useState(toc[0]?.links[0]?.href);

  // The part being read is the last one whose heading has passed the top of the screen.
  useEffect(() => {
    const parts = toc.flatMap((group) => group.links).map((link) => document.getElementById(link.href.slice(1))).filter(Boolean);
    let frame = 0;
    const find = () => {
      frame = 0;
      const reached = parts.filter((part) => part.getBoundingClientRect().top < 140);
      setCurrent(`#${(reached[reached.length - 1] || parts[0])?.id}`);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(find);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    find();
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [toc]);

  return (
    <div className="guide">
      <nav className="guide-toc" aria-label="On this page">
        {toc.map((group) => (
          <div key={group.title}>
            <p>{group.title}</p>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <a href={link.href} aria-current={current === link.href ? "true" : undefined}>{link.label}</a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="guide-body">{children}</div>
    </div>
  );
}
