import { useState } from "react";
import PageShell from "../components/PageShell.jsx";
import Guide from "../components/Guide.jsx";
import { InstallSteps } from "../components/InstallSteps.jsx";
import { Prose, Section, ButtonLink, Buttons } from "../components/prose.jsx";
import PromptsContent, { PreambleSection } from "../components/PromptsContent.jsx";
import { site, to } from "../lib/site.js";
import "../styles/pages/ai-resources.css";
import "../styles/pages/getting-started.css";

const external = { target: "_blank", rel: "noopener noreferrer" };
const toolsRepo = "https://github.com/jstoobysmith/PhyslibAITools";
const toc = [{ title: "AI Resources", links: [
  { href: "#task-discovery", label: "Connect an Assistant" },
  { href: "#ai-guidelines", label: "AI Submission Guidelines" },
  { href: "#about-the-preamble", label: "Preamble" },
  { href: "#useful-prompts", label: "Sample Prompts" },
  { href: "#physlib-ai-tools", label: "AI Coding Tools" },
  { href: "#first-contribution", label: "Make Your First Contribution" },
] }];

export default function AiResourcesPage() {
  const [copyStatus, setCopyStatus] = useState("");
  const endpoint = `${site.origin}/api/mcp`;
  async function copyEndpoint() {
    try {
      await navigator.clipboard.writeText(endpoint);
      setCopyStatus("Server address copied.");
    } catch {
      setCopyStatus("Select the server address to copy it manually.");
    }
  }

  return (
    <PageShell wide title="AI Resources" intro="Tools, prompts, and guidance for contributing to Physlib with AI.">
      <Guide toc={toc}>
        <Section id="task-discovery" title="Connect an Assistant">
          <Prose>
            <p>Connect your AI assistant to Physlib to discover tasks and read the contribution guides.</p>
            <p>Add a remote server in your MCP client. Choose <strong>Streamable HTTP</strong> as the transport.</p>
          </Prose>
          <div className="ai-server">
            <label htmlFor="ai-server-address">MCP server address</label>
            <div className="ai-server-field">
              <input id="ai-server-address" value={endpoint} readOnly onFocus={(event) => event.target.select()} />
              <button type="button" onClick={copyEndpoint}>Copy</button>
            </div>
            <p className="ai-copy-status" role="status">{copyStatus}</p>
          </div>
          <Prose>
            <p>Try asking your assistant:</p>
            <blockquote>“Find a documentation task and show me how to contribute.”</blockquote>
            <p>You can also <a href={to("/tasks")}>browse tasks</a> or fetch the <a href={to("/api/tasks")}>task list as JSON</a>.</p>
            <h3>Local preview and guide access</h3>
            <p>For a local preview, use its address with the same <code>/api/mcp</code> path. Contribution guides are available as MCP resources or through <code>get_contribution_guide</code>.</p>
          </Prose>
        </Section>

        <Section id="ai-guidelines" title="AI Submission Guidelines" intro="Use AI thoughtfully. You are responsible for the contributions you submit.">
          <Prose>
            <h3>Where AI-generated code is allowed</h3>
              <p><strong><code>/Physlib</code></strong> is the main library. AI can assist, but a human must do the bulk of the work and make the decisions. Strict code quality standards apply.</p>
            <p><strong><code>/PhyslibAlpha</code></strong> is a staging ground where AI-generated first drafts are allowed. These formalizations can inspire higher quality, human-refined contributions to the main library.</p>
            <h3>Before you submit</h3>
              <ul>
              <li>Understand every definition and proof.</li>
              <li>Follow conventions and check for existing code.</li>
              <li>Review AI output and verify every reference.</li>
              <li>Communicate with reviewers yourself.</li>
            </ul>
            <p>Read the <a href={to("/ai-guidelines")}>full guidelines</a>, the repository’s <a href={`${site.github}/blob/master/AI-POLICY.md`} {...external}>AI policy</a>, and the <a href={`${site.github}/blob/master/AGENTS.md`} {...external}>agent instructions</a>.</p>
          </Prose>
        </Section>

        <Section id="about-the-preamble" title="Preamble">
          <Prose>
            <p>Copy these setup instructions before your task prompt, or choose “Copy with preamble” in Sample Prompts below. They guide your agent through installing Physlib and making a GitHub pull request.</p>
          </Prose>
          <PreambleSection />
        </Section>

        <Section id="useful-prompts" title="Sample Prompts" intro="Choose a working folder, add any source material, and copy a prompt into your assistant.">
          <PromptsContent embedded compact showPreamble={false} />
        </Section>

        <Section id="physlib-ai-tools" title="AI Coding Tools" intro="Use your preferred coding assistant to work on Physlib, with shared prompts and submission guidelines.">
          <InstallSteps steps={[
            { id: "own-assistant", title: "Work with your own assistant", body: (<>
              <p>Set up a local Physlib checkout using <a href={to("/getting-started#installing")}>Getting Started</a>, then open it in your coding assistant. Ask the assistant to read the repository’s <code>AGENTS.md</code> and <code>AI-POLICY.md</code> before making changes.</p>
            <ul>
              <li><strong>Claude Code:</strong> start a session in your Physlib checkout and use one of the <a href="#useful-prompts">sample prompts</a>.</li>
              <li><strong>OpenAI Codex:</strong> select your Physlib checkout as the project and use the same task prompts. See the <a href="https://developers.openai.com/codex/quickstart" {...external}>Codex setup guide</a>.</li>
              <li><strong>Google Antigravity (AGY):</strong> open your Physlib checkout as a project and give the agent a task prompt. See the <a href="https://antigravity.google/docs" {...external}>Antigravity documentation</a> and <a href="https://antigravity.google/docs/mcp" {...external}>MCP setup guide</a>.</li>
            </ul>
            <p>Review the changes, check that the Lean code builds, and follow the <a href="#ai-guidelines">AI Submission Guidelines</a> before opening a pull request. Account and usage requirements depend on the assistant you choose.</p>
            </>) },
            { id: "desktop-app", title: "PhyslibAITools desktop app (Claude Code)", body: (<>
              <p>Sign in to Claude Code and GitHub, then choose a task such as APIMap, Golf, Rename, or DocFixer. The agent opens a pull request when the task is complete. Installers are available for macOS and Windows.</p>
            </>) },
            // CAN WE ADD SUPPORT FOR THE OTHER CLI AI TOOLS
            { id: "command-line", title: "PhyslibAITools command line", body: (<>
              <p>Run the same tasks with Claude Code using <code>Scripts/physlib-auto-task.sh</code>, or use the documentation-checking CLI with a local LLM of your choice.</p>
            </>) },
            { id: "tool-requirements", title: "PhyslibAITools requirements", body: (<>
              <p>The desktop app and automated task script use Claude Code; they do not currently offer Codex or Antigravity as agent options. These Claude Code tasks require a paid Claude plan or Anthropic API credits, plus a GitHub account. See the <a href={toolsRepo} {...external}>repository</a> for the source code, or ask for help on <a href={site.zulip} {...external}>Zulip</a>.</p>
            </>) },
          ]} />
          <Buttons>
            <ButtonLink href={`${toolsRepo}/releases`} external>Download releases</ButtonLink>
            <ButtonLink href={to("/physlib-ai-tools")} kind="secondary">Setup and requirements</ButtonLink>
          </Buttons>
        </Section>

        <Section id="first-contribution" title="Make Your First Contribution">
          <Prose>
            <p>If you know the physics and are new to Lean, you can write an API map explaining a topic and linking to its Lean declarations. The <a href={`${site.github}/blob/master/docs/GettingStarted/FirstAPIMap.md`} {...external}>API map walkthrough</a> shows how to draft and check one.</p>
          </Prose>
          <Buttons>
            <ButtonLink href={to("/api-maps/new")}>Write your first API map</ButtonLink>
            <ButtonLink href={to("/gh-guide")} kind="secondary">GitHub Guide</ButtonLink>
            <ButtonLink href={to("/faq")} kind="secondary">Contributor FAQ</ButtonLink>
          </Buttons>
        </Section>
      </Guide>
    </PageShell>
  );
}
