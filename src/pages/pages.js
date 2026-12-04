// Every page of the site: its address, the title on its browser tab, and what draws it.
// To add a page, write its component in this folder and add a line here.
//   address  where it is served: "about" is /about (and "index" is the home page)
//   title    the whole title of the tab
//   page     the component in this folder that draws it
//   entry    for the two pages that start themselves, the file in src/entries instead
//   serif    false for a page that has no serif type on it, so the font is not fetched
// The HTML file each page needs is written from this list when the site is built or
// served (see pageShells in vite.config.js); none is kept in the repository.
export default [
  { address: "index", title: "Physlib: digitalizing physics in Lean 4", entry: "home" },
  { address: "about", title: "About · Physlib", page: "AboutPage" },
  { address: "ai-guidelines", title: "AI Guidelines · Physlib", page: "AiGuidelinesPage" },
  { address: "ai-resources", title: "AI Resources · Physlib", page: "AiResourcesPage" },
  { address: "api-maps", title: "API Maps · Physlib", page: "ApiMapsPage" },
  { address: "api-tracker", title: "The Physlib Globe · Physlib", page: "ApiTrackerPage" },
  { address: "arena-about", title: "Arena About · Physlib", page: "ArenaAboutPage" },
  { address: "arena-goals", title: "Arena Goals · Physlib", page: "ArenaGoalsPage" },
  { address: "dependencies", title: "Dependency Graphs · Physlib", page: "DependenciesPage" },
  { address: "docs-header", title: "Physlib navigation", page: "DocsHeaderPage" },
  { address: "documentation-guide", title: "Documentation Guide · Physlib", page: "DocumentationGuidePage" },
  { address: "documentation-tracker", title: "Documentation Tracker · Physlib", page: "DocumentationTrackerPage" },
  { address: "faq", title: "Contributor FAQ · Physlib", page: "FaqPage" },
  { address: "feedback", title: "Feedback · Physlib", page: "FeedbackPage" },
  { address: "get-involved", title: "Ways to Contribute · Physlib", page: "GetInvolvedPage" },
  { address: "getting-started", title: "Getting Started · Physlib", page: "GettingStartedPage" },
  { address: "gh-guide", title: "GitHub Guide · Physlib", page: "GhGuidePage" },
  { address: "globe", title: "The Physlib Globe", entry: "globe" },
  { address: "maintainers", title: "Maintainers · Physlib", page: "MaintainersPage" },
  { address: "monthly-updates", title: "Monthly Updates · Physlib", page: "MonthlyUpdatesPage" },
  { address: "news", title: "News · Physlib", page: "NewsPage" },
  { address: "physlib-ai-tools", title: "Physlib AI Tools · Physlib", page: "PhyslibAiToolsPage" },
  { address: "pr-tracker", title: "PR Queue · Physlib", page: "PrTrackerPage" },
  { address: "priorities", title: "Project Priorities · Physlib", page: "PrioritiesPage" },
  { address: "project-ideas", title: "Project Ideas · Physlib", page: "ProjectIdeasPage" },
  { address: "prompts", title: "Useful Prompts · Physlib", page: "PromptsPage" },
  { address: "references", title: "References · Physlib", page: "ReferencesPage" },
  { address: "search", title: "Search · Physlib", page: "SearchPage" },
  { address: "sponsors", title: "Sponsors · Physlib", page: "SponsorsPage" },
  { address: "tasks", title: "Find a Task · Physlib", page: "TasksPage" },
  { address: "team", title: "Team · Physlib", page: "TeamPage" },
  { address: "todo", title: "TODO List · Physlib", page: "TodoPage" },
  { address: "useful-resources", title: "Useful Resources · Physlib", page: "UsefulResourcesPage" },
  { address: "writing-results", title: "Writing Results · Physlib", page: "WritingResultsPage" },
  { address: "404", title: "Page not found · Physlib web demo", page: "NotFoundPage", serif: false },
];
