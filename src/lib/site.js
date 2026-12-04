// The site's map: where things are, and what the navigation and footer list.

export const site = {
  name: "Physlib",
  origin: "https://physlib.io",
  github: "https://github.com/leanprover-community/physlib",
  websiteRepo: "https://github.com/Kernel-Science/physlib-website",
  zulip: "https://leanprover.zulipchat.com/#narrow/channel/479953-physlib",
  semanticSearch: "https://physlibsearch.net",
  contributions: "https://contributions.physlib.io",
  docs: "/docs/index.html",
  // The Physlib Arena's pages live under /arena/ (see vite.config.js).
  arena: "/arena/",
};

// A page lives at /some-address and is written in src/pages/SomeAddressPage.jsx.
// Pages of physlib.io that have not been brought over yet still link to physlib.io.
const written = import.meta.glob("../pages/*Page.jsx");
const componentFor = (address) => `../pages/${address.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join("")}Page.jsx`;

// The address to use for a page of the site, given as "/address" (with an optional
// "#part" or "?query"). Use this for every link to a page.
export function to(path) {
  // The start of a new API map is a view of the API Maps page here, not a page of its own.
  if (/^\/api-(maps|tracker)\/new\b/.test(path)) path = path.replace(/^\/api-(maps|tracker)\/new\??/, "/api-maps?new=1&").replace(/&$/, "");
  const address = path.replace(/^\//, "").split(/[#?]/)[0];
  if (!address) return path;
  return componentFor(address) in written ? path : `${site.origin}${path}`;
}

// The menus, in the order the audiences arrive: people learning and using the library,
// people working on it, people following it, then the project itself and its funding.
// A section either lists `items`, or `groups` of items shown under their own headings.
export const navSections = [
  {
    label: "Learn and Explore",
    groups: [
      {
        label: "Learn",
        items: [
          { label: "Getting Started", href: to("/getting-started") },
          { label: "Writing Results", href: to("/writing-results") },
          { label: "Resources", href: to("/useful-resources") },
          { label: "FAQ", href: to("/faq") },
        ],
      },
      {
        // Keep the API reference and topic maps together after the whole-library view.
        // The names are short: the menu need not say Physlib each time.
        label: "Explore",
        items: [
          { label: "Search", href: site.semanticSearch, external: true },
          { label: "Globe", href: to("/globe") },
          { label: "API Docs", href: site.docs },
          { label: "API Maps", href: to("/api-maps") },
          { label: "Graphs", href: to("/dependencies") },
          { label: "References", href: to("/references") },
        ],
      },
    ],
  },
  {
    label: "Contribute",
    groups: [
      {
        label: "How to",
        items: [
          { label: "Overview", href: to("/get-involved") },
          { label: "GitHub", href: to("/gh-guide") },
          { label: "Documentation", href: to("/documentation-guide") },
          { label: "AI Resources", href: to("/ai-resources") },
          { label: "Zulip", href: site.zulip, external: true },
        ],
      },
      {
        label: "Open work",
        items: [
          { label: "Tasks", href: to("/tasks") },
          { label: "Projects", href: to("/project-ideas") },
          { label: "PR Queue", href: to("/pr-tracker") },
        ],
      },
    ],
  },
  {
    // The Arena, with its two pages. About comes first: it is where clicking "Arena" goes.
    label: "Arena",
    items: [
      { label: "About", href: `${site.arena}about` },
      { label: "Goals", href: `${site.arena}goals` },
    ],
  },
  {
    // What has happened lately, apart from the pages that describe the project.
    label: "News",
    items: [
      { label: "Monthly", href: to("/monthly-updates") },
    ],
  },
  {
    label: "About",
    items: [
      { label: "Overview", href: to("/about") },
      { label: "Team", href: to("/team") },
      { label: "Feedback", href: to("/feedback") },
    ],
  },
  {
    label: "Support",
    items: [
      { label: "Priorities", href: to("/priorities") },
      { label: "Sponsors", href: to("/sponsors") },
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
