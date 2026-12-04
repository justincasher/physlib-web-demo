// The pages of the site that Search (/search) knows about. Written by hand: add a page
// here when one is added to the site.
//
// Each entry is address: [title, description]. The titles and descriptions are those of
// the Physlib website's search (web2/src/lib/physlib-site-search.ts).
export const pages = {
  "/": ["Physlib", "An open-source community project to digitalize results from physics into Lean 4. Formerly PhysLean & Lean-QuantumInfo."],
  "/about": ["About Physlib", "Project overview, mission, values, impact, and beneficiaries."],
  "/about/mission": ["Mission", "Building a library of physics formalized in Lean."],
  "/about/values": ["Values", "Physlib’s principles for open and accessible collaboration."],
  "/about/beneficiaries": ["Beneficiaries", "Researchers, students, and organizations using formal physics."],
  "/about/impact": ["Impact", "Why formalize physics in Lean?"],
  "/team": ["Team", "Meet the maintainers and contributors who build Physlib."],
  "/getting-started": ["Getting Started", "Install Lean, set up Physlib, and make your first contribution."],
  "/writing-results": ["Writing Results", "Definitions, lemmas, theorems, informal results, making a new file, and linting."],
  "/useful-resources": ["Useful Resources", "Courses and talks for learning Lean."],
  "/gh-guide": ["GitHub Guide", "Fork the repository, create a branch, and open a pull request."],
  "/get-involved": ["Ways to Contribute", "Find TODOs, open issues, and opportunities to work on Physlib."],
  "/feedback": ["Feedback", "Share an experience using Physlib or suggest an improvement to the library."],
  "/faq": ["Contributor FAQ", "Frequently asked questions about making a first contribution."],
  "/project-ideas": ["Project ideas", "Suggested physics formalization projects and reading material."],
  "/dependencies": ["Dependency graphs", "Explore imports and dependencies between Lean modules."],
  "/docs/index.html": ["Lean documentation", "Browse the generated Lean module and declaration documentation."],
  "/globe": ["The Physlib Globe", "Explore formalized physics by subject, read API Maps, and open Lean module documentation."],
  "/api-maps": ["API Maps", "Explore the physics in each folder and follow its claims to the corresponding Lean results."],
  "/api-maps/new": ["Write an API Map", "Document a physics topic and link it to Lean results."],
  "/pr-tracker": ["Pull Request Queue", "Open pull requests and the reviews or actions they need."],
  "/documentation-guide": ["Documentation Guide", "How to document a Lean module and explore the import graph."],
  "/tasks": ["Find a Task", "Search open GitHub issues, Lean TODOs, and documentation tasks."],
  "/references": ["References", "Search publications and citations used in Physlib."],
  "/monthly-updates": ["Monthly updates", "Monthly reports on changes and contributions to Physlib."],
  "/priorities": ["Project Priorities", "Volunteer contributions, research collaborations and estimated project costs for grant planning."],
  "/sponsors": ["Sponsors", "The current sponsors of Physlib."],
  "/lab": ["Physlib Lab", "Experimental projects from the Physlib community."],
  "/ai-resources": ["AI Resources", "AI contribution guidelines, companion tools, and reusable prompts."],
  "/ai-guidelines": ["AI guidelines", "Policy for using AI tools to contribute to Physlib."],
  "/physlib-ai-tools": ["PhyslibAItools", "AI-assisted tools for Lean contributions and maintenance."],
  "/prompts": ["Useful prompts", "Ready-made prompts for common Physlib tasks."],
};

// Other names a page is found by: the names it had before, and its menu and name in the
// site's navigation.
export const pageAliases = {
  "/api-maps": ["Physlib Wiki", "Wiki", "API tracker", "Explore", "API Maps"],
  "/globe": ["Globe", "Atlas", "Roadmap", "Explore", "The Physlib Globe"],
  "/docs/index.html": ["Explore", "Documentation"],
  "/dependencies": ["Explore", "Dependency Graphs"],
  "/references": ["Explore", "References"],
  "/get-involved": ["Learn", "Ways to Contribute"],
  "/getting-started": ["Learn", "Getting Started"],
  "/writing-results": ["Learn", "Writing Results"],
  "/useful-resources": ["Learn", "Useful Resources"],
  "/gh-guide": ["Learn", "GitHub Guide"],
  "/ai-resources": ["Learn", "AI Resources"],
  "/project-ideas": ["Contribute", "Projects"],
  "/tasks": ["Contribute", "Tasks"],
  "/pr-tracker": ["Contribute", "PR Queue"],
  "/about": ["About", "Overview"],
  "/team": ["About", "Team"],
  "/monthly-updates": ["About", "Monthly Updates", "News", "News Archive", "PhysLean updates"],
  "/priorities": ["Support", "Priorities"],
  "/sponsors": ["Support", "Sponsors"],
};

// The section headings of each page as written in its component, so a page is also found by
// what it covers. (The Physlib website's search does not read headings.)
export const pageHeadings = {
  "/": ["Find your area of physics", "Physlib and PhyslibAlpha", "Contribute"],
  "/ai-resources": ["AI Guidelines", "Find a Task with an AI Assistant", "Physlib AI Tools", "Useful Prompts"],
  "/dependencies": ["Dependency Graph", "Subject Dependencies", "Customizer"],
  "/documentation-guide": [
    "Steps to Help with Documentation", "Phase 1: Get the Code", "Phase 2: Choose a File to Document",
    "Phase 3: Write the Documentation", "Phase 4: Submit Your Changes",
  ],
  "/faq": [
    "Can I contribute before learning Lean?", "When do I need a GitHub account?", "Why does GitHub reject my push?",
    "What should I check before submitting?", "Where can I ask for help?",
  ],
  "/get-involved": [
    "Spread the Word", "Join the Discussion", "Write an API Map", "Add Informal Results", "Review a Pull Request",
    "Document or Golf a File", "Pick Up a TODO", "Help with an Issue", "Start a Mini-Project", "Draft in PhyslibAlpha", "Need Help?",
  ],
  "/getting-started": ["About Lean", "Install Physlib", "Make Your First Contribution"],
  "/writing-results": ["Things to Bear in Mind", "Definitions", "Lemmas", "Theorems", "Informal Definitions", "Informal Lemmas", "Semi-Formal Results", "TODO Items", "Making a New File", "Linting"],
  "/gh-guide": [
    "Choose a Task", "Create a Branch", "Open a Pull Request", "Adding Labels", "Lifecycle of a PR", "Other Common Labels",
    "Managing the PR", "Merging the PR", "Additional Guidance",
  ],
  "/project-ideas": ["Labeled issues", "Topics without an API map"],
  "/sponsors": ["Current sponsors"],
  "/team": ["Maintainers", "Contributors", "Get Involved"],
};
