import PageShell from "../components/PageShell.jsx";
import { Prose } from "../components/prose.jsx";
import { site, to } from "../lib/site.js";

const repository = site.github;
const external = { target: "_blank", rel: "noopener noreferrer" };

export default function FaqPage() {
  return (
    <PageShell title="Contributor FAQ" intro="Common questions about making your first contribution to Physlib.">
      <div className="faq">
      <Prose>
        <h2 id="first-task">Can I contribute before learning Lean?</h2>
        <p>
          Yes. An API map explains the physics in Markdown and links to existing Lean declarations. Look for a topic you know in the{" "}
          <a href={to("/api-maps")}>API Maps</a> and use the{" "}
          <a href={`${repository}/blob/master/docs/API_MAP_GUIDE.md`} {...external}>API map writing guide</a> to get started.
        </p>

        <h2 id="github-account">When do I need a GitHub account?</h2>
        <p>
          You can read the repository, clone it, and draft locally without signing in. You need an account to create a fork and open a pull request. Follow the{" "}
          <a href={to("/gh-guide")}>GitHub guide</a> when you are ready to submit.
        </p>

        <h2 id="push-permissions">Why does GitHub reject my push?</h2>
        <p>
          Run <code>git remote -v</code> to see where Git sends your changes. Push to the fork under your GitHub username and verify that Git is using the account that owns the fork. See the{" "}
          <a href={`${repository}/blob/master/CONTRIBUTING.md`} {...external}>contribution guide</a> for the local editing and submission workflow.
        </p>

        <h2 id="checks">What should I check before submitting?</h2>
        <p>
          For an API map, use the lint command in the writing guide and check the rendered Markdown and declaration links. For Lean changes, see{" "}
          <a href={to("/writing-results#linting")}>Linting</a> for the local commands used to check the code.
        </p>

        <h2 id="help">Where can I ask for help?</h2>
        <p>
          Ask in the <a href={site.zulip} {...external}>Physlib channel on Lean Zulip</a>. Include the topic or command you were working on and any relevant error output.
        </p>
      </Prose>
      </div>
    </PageShell>
  );
}
