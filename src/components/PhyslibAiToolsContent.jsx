import { Prose, ButtonLink } from "./prose.jsx";
import { site, to } from "../lib/site.js";
import "../styles/pages/ai-resources.css";

const physlibAiToolsRepo = "https://github.com/jstoobysmith/PhyslibAITools";
const external = { target: "_blank", rel: "noopener noreferrer" };

export const physlibAiToolsIntro = (
  <>
    A companion project of AI-assisted tooling for Physlib, maintained by{" "}
    <a href="https://github.com/jstoobysmith" {...external}>jstoobysmith</a>{" "}
    in its own repository.
  </>
);

// Physlib AI Tools. It is a page of its own and a part of the AI Resources page:
// `embedded` is for the second, where the headings sit one level down, the opening
// sentence is part of the text, and the AI guidelines are further up the same page.
export default function PhyslibAiToolsContent({ embedded = false }) {
  const Heading = embedded ? "h3" : "h2";
  const guidelinesHref = embedded ? "#ai-guidelines" : to("/ai-guidelines");
  return (
    <Prose>
      {embedded && <p>{physlibAiToolsIntro}</p>}

      <Heading id="what-it-does">What It Does</Heading>
      <p>PhyslibAITools uses an AI agent to complete automated tasks on the Physlib codebase.</p>

      <Heading id="two-ways-to-run-it">Two Ways to Run It</Heading>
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

      <Heading id="requirements">Requirements</Heading>
      <ul>
        <li>A paid Claude plan, or an Anthropic API account with credits. The free tier can&apos;t run Claude Code.</li>
        <li>A GitHub account, used to fork Physlib and open the PRs.</li>
      </ul>
      <p>
        See the <a href={guidelinesHref}>AI Guidelines</a> for our policy on AI-generated contributions.
      </p>

      <Heading id="learn-more">Learn More</Heading>
      <p>
        Full setup details live in the{" "}
        <a href={physlibAiToolsRepo} {...external}>PhyslibAITools repository</a>, along with the open-source code. If you have questions, ask in the{" "}
        <a href={site.zulip} {...external}>Physlib Zulip</a>.
      </p>
    </Prose>
  );
}
