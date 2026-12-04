import PageShell from "../components/PageShell.jsx";
import Guide from "../components/Guide.jsx";
import { Prose, Note } from "../components/prose.jsx";
import { site, to } from "../lib/site.js";
import "../styles/pages/get-involved.css";

// What a share link pre-fills. Each service takes the text and the address in its own
// way, so they are built per link below.
const shareText = "Physlib: an open-source community project to formalize physics in Lean 4";
const shareLinks = [
  { label: "Share on X", href: `https://x.com/intent/post?${new URLSearchParams({ text: shareText, url: site.origin })}` },
  { label: "Share on Bluesky", href: `https://bsky.app/intent/compose?${new URLSearchParams({ text: `${shareText} ${site.origin}` })}` },
  { label: "Share on LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams({ url: site.origin })}` },
];

// Ordered from easiest to most involved, top to bottom, in groups. The ids are link
// targets (#steps-to-help-with-documentation is linked from outside this page), so keep
// them when rewording a title.
const groups = [
  {
    id: "no-setup-needed",
    label: "No setup needed",
    steps: [
      {
        id: "promotion",
        title: "Spread the Word",
        body: "The easiest way to contribute is to promote the project, either by word of mouth or by sharing it on social media.",
        links: shareLinks,
      },
      {
        id: "discuss",
        title: "Join the Discussion",
        body: "There are a number of discussions on the Physlib Zulip, some of which contain questions you may be able to help with.",
        links: [{ label: "See Physlib Zulip", href: site.zulip }],
      },
    ],
  },
  {
    id: "if-you-know-the-physics",
    label: "If you know the physics",
    steps: [
      {
        id: "write-an-api-map",
        title: "Write an API Map",
        body: "API maps are Markdown guides that explain a topic and link to the relevant Lean declarations. If you know the physics and are new to Lean, you can start with one.",
        links: [
          { label: "Browse API Maps", href: to("/api-maps") },
          { label: "Start an API Map", href: to("/api-maps/new") },
        ],
      },
      {
        id: "informal-results",
        title: "Add Informal Results",
        body: "If you have a background in physics and don't have the time or skills to formalize results into Lean, you can contribute by adding informal results — definitions and theorems — written in English, placed within the project.",
        links: [{ label: "How to Write One", href: to("/writing-results") }],
      },
      {
        id: "review-a-pull-request",
        title: "Review a Pull Request",
        body: "Anyone can review a pull request. If you know the physics, read an open one and check that the physics is right.",
        links: [{ label: "See the PR Queue", href: to("/pr-tracker") }],
      },
    ],
  },
  {
    id: "if-you-write-lean",
    label: "If you write Lean",
    steps: [
      {
        id: "steps-to-help-with-documentation",
        title: "Document or Golf a File",
        body: "Golfing is the process of making the code more concise and readable, whilst documentation is the process of adding comments and explanations to the code.",
        links: [
          { label: "Documenting a File", href: to("/documentation-guide") },
          { label: "Files Needing Documentation", href: to("/tasks?type=documentation") },
        ],
      },
      {
        id: "todo-list",
        title: "Pick Up a TODO",
        body: "The TODO list contains unfinished work marked in the Lean files. This includes informal lemmas and definitions waiting to be formalized, and relatively small tasks like renaming lemmas.",
        links: [{ label: "See TODOs", href: to("/tasks?type=todo") }],
      },
      {
        id: "help-with-issues",
        title: "Help with an Issue",
        body: "You can contribute by helping with open issues. These range from suggested formalizations, to infrastructure changes needed, to Lean metaprogramming tasks.",
        links: [{ label: "Browse Open Issues", href: to("/tasks") }],
      },
      {
        id: "start-a-mini-project",
        title: "Start a Mini-Project",
        body: "There is a list of mini-projects on the Project Ideas page. If you want to get your teeth really stuck into formalizing physics, these are a great place for ideas.",
        links: [{ label: "See Project Ideas", href: to("/project-ideas") }],
      },
    ],
  },
  {
    id: "if-you-work-with-ai-tools",
    label: "If you work with AI tools",
    steps: [
      {
        id: "physlib-alpha",
        title: "Draft in PhyslibAlpha",
        body: "PhyslibAlpha is a downstream staging ground for formalizations, where AI-generated code is allowed and the review process is less strict. First drafts of theorems can go there, and a human can then use them as inspiration to produce higher quality code in Physlib.",
        links: [
          { label: "Read the AI Guidelines", href: to("/ai-resources#ai-guidelines") },
          { label: "Useful Prompts", href: to("/ai-resources#useful-prompts") },
          { label: "Try a PhyslibAlpha Module", href: to("/getting-started#first-contribution") },
        ],
      },
    ],
  },
];

// Links that leave the site open in a new tab. Pages that have not been brought over
// yet are still part of the site, so they open in place.
const leavesSite = (href) => /^https?:/.test(href) && !href.startsWith(site.origin);

const contents = [{
  title: "On this page",
  links: [...groups.map((group) => ({ label: group.label, href: `#${group.id}` })), { label: "Need help?", href: "#need-help" }],
}];

export default function GetInvolvedPage() {
  return (
    <PageShell
      wide
      title="Ways to Contribute"
      intro="Choose a way to help that fits your background. You can write Lean code, explain existing results, record physics in plain English, or help the community."
    >
      <Guide toc={contents}>
        <div className="ways-note">
          <Prose>
            <Note>
              <p>
                <strong>New to Lean and Physlib?</strong> Check out our{" "}
                <a href={to("/getting-started")}>Getting Started</a> page, then follow the{" "}
                <a href={to("/gh-guide")}>GitHub Guide</a> when you are ready to submit a change. If you use AI tools, read the{" "}
                <a href={to("/ai-resources")}>AI Resources</a> first.
              </p>
            </Note>
          </Prose>
        </div>

        {groups.map((group) => (
          <section key={group.id} className="ways-group" aria-labelledby={group.id}>
            <h2 id={group.id}>{group.label}</h2>
            <ul>
              {group.steps.map((step) => (
                <li key={step.id} id={step.id}>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                  <p className="ways-links">
                    {step.links.map((link) => (
                      <a key={link.href} href={link.href} {...(leavesSite(link.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{link.label}</a>
                    ))}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section className="ways-group">
          <h2 id="need-help">Need help?</h2>
          <p>
            Join our community discussions or ask on the{" "}
            <a href={site.zulip} target="_blank" rel="noopener noreferrer">Physlib channel</a> within the Lean Zulip.
          </p>
        </section>
      </Guide>
    </PageShell>
  );
}
