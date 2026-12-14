// The site's map: where things are, and what the navigation and footer list.
import pages from "./pages.js";

export const site = {
  name: "Physlib",
  origin: "https://physlib.io",
  github: "https://github.com/leanprover-community/physlib",
  websiteRepo: "https://github.com/Kernel-Science/physlib-website",
  zulip: "https://leanprover.zulipchat.com/#narrow/channel/479953-physlib",
  semanticSearch: "https://physlibsearch.net",
  contributions: "https://contributions.physlib.io",
  docs: "/docs/index.html",
  // The Lab's projects, PhyslibFrontier and the Physlib Arena: their repository, until
  // they have sites of their own (frontier.physlib.io and arena.physlib.io).
  frontier: "https://github.com/physlib-community/PhyslibFrontier-meta",
};

// The pages written here are listed in pages.js. Pages of physlib.io that have not been
// brought over yet still link to physlib.io.
const written = new Set(pages.map((page) => page.address));

// The address to use for a page of the site, given as "/address" (with an optional
// "#part" or "?query"). Use this for every link to a page.
export function to(path) {
  // The start of a new API map is a view of the API Maps page here, not a page of its own.
  if (/^\/api-(maps|tracker)\/new\b/.test(path)) path = path.replace(/^\/api-(maps|tracker)\/new\??/, "/api-maps?new=1&").replace(/&$/, "");
  const address = path.replace(/^\//, "").split(/[#?]/)[0];
  if (!address) return path;
  return written.has(address) ? path : `${site.origin}${path}`;
}

// The attributes of a link that opens in a new tab, to spread onto the <a>.
export const newTab = { target: "_blank", rel: "noopener noreferrer" };

// The menus: physlib.io's own five, with its labels and in its order, and then the Lab.
// A section either lists `items`, or `groups` of items shown under their own headings.
export const navSections = [
  {
    label: "Explore",
    items: [
      { label: "The Physlib Globe", href: to("/globe") },
      { label: "API Maps", href: to("/api-maps") },
      { label: "Documentation", href: site.docs },
      { label: "Dependency Graphs", href: to("/dependencies") },
      { label: "References", href: to("/references") },
    ],
  },
  {
    label: "Learn",
    items: [
      { label: "Ways to Contribute", href: to("/get-involved") },
      { label: "Getting Started", href: to("/getting-started") },
      { label: "GitHub Guide", href: to("/gh-guide") },
      { label: "AI Resources", href: to("/ai-resources") },
    ],
  },
  {
    label: "Contribute",
    items: [
      { label: "Project Ideas", href: to("/project-ideas") },
      { label: "Find a Task", href: to("/tasks") },
      { label: "PR Queue", href: to("/pr-tracker") },
      { label: "Discussion", href: site.zulip, external: true },
    ],
  },
  {
    label: "About",
    items: [
      { label: "Overview", href: to("/about") },
      { label: "Our Team", href: to("/team") },
      { label: "Monthly Updates", href: to("/monthly-updates") },
    ],
  },
  {
    label: "Support",
    items: [
      { label: "Project Priorities", href: to("/priorities") },
      { label: "Sponsors", href: to("/sponsors") },
    ],
  },
  {
    // Experimental community projects, kept apart from the library.
    // They are listed on the Lab page (see site.frontier).
    label: "Lab",
    items: [
      { label: "Overview", href: to("/lab") },
      { label: "Frontier", href: site.frontier, external: true },
    ],
  },
];

// Every item of a section, grouped or not, in the order it is shown.
export const itemsOf = (section) => section.items ?? section.groups.flatMap((group) => group.items);

// Project links beside the name in the footer. PhyslibSearch and Feedback are in the
// menus now, so they are not repeated here.
export const footerLinks = [
  { label: "GitHub", href: site.github, external: true },
  { label: "Website Source", href: site.websiteRepo, external: true },
];
