import PageShell from "../components/PageShell.jsx";
import Guide from "../components/Guide.jsx";
import { Prose, Section, ButtonLink, Buttons, CodeBlock } from "../components/prose.jsx";
import { site, to } from "../lib/site.js";
import "../styles/pages/gh-guide.css";

const external = { target: "_blank", rel: "noopener noreferrer" };

// The steps of a contribution, in order: the list kept in view beside the text.
const contents = [{
  title: "Steps",
  links: [
    { label: "Choose a Task", href: "#deciding-a-problem" },
    { label: "Create a Branch", href: "#work-on-the-problem" },
    { label: "Open a Pull Request", href: "#make-a-pull-request" },
    { label: "Managing the PR", href: "#managing-the-pr" },
    { label: "Merging the PR", href: "#merging-the-pr" },
  ],
}];

export default function GhGuidePage() {
  return (
    <PageShell
      wide
      title="GitHub Guide"
      intro="Use this guide to create a branch, open a pull request, and work through review on GitHub."
    >
      <Guide toc={contents}>
      <Section id="deciding-a-problem" title="Choose a Task">
        <Prose>
          <p>
            Start with{" "}
            <a href={to("/tasks")}>Find a Task</a>
            {" "}to see what is already open.
          </p>
        </Prose>
        <div className="gh-options">
          <div>
            <Prose>
              <h3>Creating a GitHub Issue</h3>
              <p>Open an issue to describe a problem or feature and let maintainers know what you plan to work on.</p>
              <ul>
                {issueChecklist.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </Prose>
            <Buttons>
              <ButtonLink href={`${site.github}/issues/new`} external>Open an Issue</ButtonLink>
            </Buttons>
          </div>
          <div>
            <Prose>
              <h3>Asking the Community</h3>
              <p>Ask in the Physlib Zulip channel if you want to discuss an idea or get help choosing a task before opening an issue.</p>
            </Prose>
            <Buttons>
              <ButtonLink href={site.zulip} external>Visit the Physlib Zulip</ButtonLink>
            </Buttons>
          </div>
        </div>
      </Section>

      <Section id="work-on-the-problem" title="Create a Branch">
        <Prose>
          <p>
            Follow the “I want to contribute” instructions in{" "}
            <a href={to("/getting-started#installing")}>
              Getting Started
            </a>{" "}
            to fork Physlib and clone it. In that checkout, <code>origin</code> points to your fork
            and <code>upstream</code> points to <code>leanprover-community/physlib</code>.
            Create a branch for your changes from the current upstream <code>master</code>.
          </p>
          <CodeBlock language="bash" code={`git fetch upstream
git switch --no-track -c my-change upstream/master`} />
        </Prose>
      </Section>

      <Section id="make-a-pull-request" title="Open a Pull Request">
        <Prose>
          <p>
            Keep each pull request focused on one change. After editing, building, and{" "}
            <a href={to("/writing-results#linting")}>linting</a>, run
            these commands from your checkout. Replace <code>path/to/file</code> with your
            changed file paths and write a commit message describing your change.
          </p>
          <CodeBlock language="bash" code={`git status --short
git add -- path/to/file
git diff --cached
git commit -m "Describe your change"
git push -u origin my-change`} />
          <p>
            GitHub usually shows a banner offering to open the PR for you right
            after you push. If you don't see it, go to{" "}
            <a href="https://github.com/leanprover-community/physlib/compare" {...external}>
              the compare page
            </a>{" "}
            and click "compare across forks". Set the base repository to{" "}
            <code>leanprover-community/physlib</code> and the base branch to <code>master</code>.
            Select your fork as the head repository and <code>my-change</code> as the compare
            branch. Describe your change and how you checked it in your own words.
          </p>

          <h3 id="adding-labels">Adding Labels</h3>
          <p>
            If your PR needs a subject label, comment with its name on a line by itself.
            For example, <code>t-relativity</code> marks a contribution to relativity. See the{" "}
            <a href="https://github.com/leanprover-community/physlib/labels" {...external}>
              available labels
            </a>.
          </p>

          <h3 id="lifecycle-of-a-pr">Lifecycle of a PR</h3>
          <p>
            A reviewer can add <LabelPill name="awaiting-author" /> when you need to respond.
            After addressing the feedback, comment <code>-awaiting-author</code>{" "}
            on a line by itself to return your PR to the review queue. Once
            they're happy, they'll mark it{" "}
            <LabelPill name="reviewer-approved" />. Then a maintainer can look at the PR and add the{" "}
            <LabelPill name="ready-to-merge" /> label to add your change to the merge queue, where the final quality checks are run.
          </p>

          <h3 id="other-common-labels">Other Common Labels</h3>
          <ul className="gh-labels">
            <li>
              <LabelPill name="WIP" /> — the PR still needs foundational work
              (e.g. it contains <code>sorry</code>) before it's ready for review. Use it to
              signal you're working on something you expect to finish soon.
            </li>
            <li>
              <LabelPill name="help-wanted" /> — directly soliciting contributions
              on an issue or PR.
            </li>
            <li>
              <LabelPill name="easy" /> — a trivial change (a single lemma, a typo
              fix, a diff under ~25 lines, no new definitions) that maintainers
              prioritize reviewing first to keep the queue moving. If you're
              unsure whether your PR qualifies, don't add it.
            </li>
            <li>
              <LabelPill name="blocked-by-PR" /> /{" "}
              <LabelPill name="blocked-by-mathlib-PR" /> — this PR depends on
              another PR being merged first. Include the blocking PR's number
              in the title or a comment so reviewers know what to check first.
            </li>
            <li>
              <LabelPill name="merge-conflict" /> — your branch has diverged from{" "}
              <code>master</code> in a way Git
              can't resolve automatically. See GitHub's{" "}
              <a
                href="https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-on-github"
                {...external}
              >
                guide to resolving merge conflicts
              </a>{" "}
              for how to fix it.
            </li>
          </ul>
        </Prose>
      </Section>

      <Section id="managing-the-pr" title="Managing the PR">
        <Prose>
          <p>
            After opening a PR, automated checks will run and a reviewer will provide feedback, following the{" "}
            <a href={`${site.github}/blob/master/docs/ReviewGuidelines.md`} {...external}>
              review guidelines
            </a>. The first review can take several days, and if you have never had a PR merged
            a reviewer may need to start the checks for you. Feel free to begin work on a separate
            PR in the meantime but be prepared to make changes to this one if required.
          </p>
          <p>
            If you want a reviewer to be able to push fixes directly to your branch, you can grant them
            collaborator access via your fork's Settings → Collaborators. Once they accept, they
            can push to your PR branch directly.
          </p>
          <p>
            If you get stuck at any point, the{" "}
            <a href={site.zulip} {...external}>
              Physlib Zulip
            </a>{" "}
            is full of people who are happy to give advice.
          </p>
        </Prose>
      </Section>

      <Section id="merging-the-pr" title="Merging the PR">
        <Prose>
          <p>
            Approved changes merge into <code>master</code>. Physlib uses a{" "}
            <a href="https://github.com/leanprover-community/physlib/queue/master" {...external}>
              merge queue
            </a>{" "}
            to ensure that consecutive changes do not produce unexpected errors. This may result in your PR being rejected with errors you have not seen before.
          </p>
        </Prose>
      </Section>

      <Section id="additional-guidance" title="Additional Guidance">
        <Prose>
          <p>
            If you used AI to prepare a change, check the{" "}
            <a href={to("/ai-resources#ai-guidelines")}>
              AI contribution guidelines
            </a>
            {" "}before submitting it.
          </p>
          <p>
            Please use your real name in your GitHub account settings and commit author. Physlib uses
            GitHub account names in its automated documentation generation, so using your real name
            makes it easier for people to recognize your work.
          </p>
          <p>
            If you are contributing to PhyslibAlpha, which sits downstream of Physlib,
            Lean code quality guidelines are less strict. However, please still follow this GitHub Guide.
          </p>
        </Prose>
      </Section>
      </Guide>
    </PageShell>
  );
}

const issueChecklist = [
  "A clear title summarizing the problem or feature.",
  "Explain the motivation for the feature.",
  "Any relevant links.",
  "A summary of the incorrect code (for bugs).",
];


// The tone for a GitHub label, from what the label says.
function labelTone(name) {
  if (/^t-/.test(name)) return "accent"; // a physics topic
  if (/^(awaiting|blocked|wip$|rfc$)/i.test(name)) return "warning"; // held up
  if (/^(ready|reviewer-approved$)/i.test(name)) return "success"; // cleared to merge
  return "neutral";
}

function LabelPill({ name }) {
  return <span className={`gh-label gh-label-${labelTone(name)}`}>{name}</span>;
}
