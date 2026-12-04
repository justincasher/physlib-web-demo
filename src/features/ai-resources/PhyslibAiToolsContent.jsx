import { Prose, ButtonLink } from "../../ui/prose.jsx";
import { site, to } from "../../site/site.js";
import "./ai-resources.css";

export const physlibAiToolsRepo = "https://github.com/jstoobysmith/PhyslibAITools";
const external = { target: "_blank", rel: "noopener noreferrer" };

export const physlibAiToolsIntro = (
  <>
    A companion project of AI-assisted tooling for Physlib, maintained by{" "}
    <a href="https://github.com/jstoobysmith" {...external}>jstoobysmith</a>{" "}
    in its own repository.
  </>
);

// Physlib AI Tools, the text of its page under the title.
export default function PhyslibAiToolsContent() {
  return (
    <Prose>
      <h2 id="what-it-does">What It Does</h2>
      <p>PhyslibAITools uses an AI agent to complete automated tasks on the Physlib codebase.</p>

      <h2 id="two-ways-to-run-it">Two Ways to Run It</h2>
      <dl className="ai-pair">
        <div>
          <dt>Desktop app (GUI)</dt>
          <dd>
            <p>
              Sign in to Claude Code and GitHub, then choose from a list of tasks to get your agent working on. Choose APIMap to work on an API map. Other tasks include Golf, Rename, DocFixer, ImportMinimizer, LintQI and TODO. Your agent will automatically make a PR for completed tasks. Installers are available for Windows and macOS.
            </p>
            <ButtonLink href={`${physlibAiToolsRepo}/releases`} external>Download Releases</ButtonLink>
          </dd>
        </div>
        <div>
          <dt>Command Line</dt>
          <dd>
            <p>
              A script, <code>Scripts/physlib-auto-task.sh</code>, which runs the same tasks from a terminal with Claude Code, and a CLI which can perform documentation checking using a local LLM of your choice.
            </p>
          </dd>
        </div>
      </dl>

      <h2 id="requirements">Requirements</h2>
      <ul>
        <li>A paid Claude plan, or an Anthropic API account with credits. The free tier can&apos;t run Claude Code.</li>
        <li>A GitHub account, used to fork Physlib and open the PRs.</li>
      </ul>
      <p>
        See the <a href={to("/ai-guidelines")}>AI Guidelines</a> for our policy on AI-generated contributions.
      </p>

      <h2 id="learn-more">Learn More</h2>
      <p>
        Full setup details live in the{" "}
        <a href={physlibAiToolsRepo} {...external}>PhyslibAITools repository</a>, along with the open-source code. If you have questions, ask in the{" "}
        <a href={site.zulip} {...external}>Physlib Zulip</a>.
      </p>
    </Prose>
  );
}
