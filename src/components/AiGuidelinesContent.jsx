import { Prose } from "./prose.jsx";
import { site, to } from "../lib/site.js";
import "../styles/pages/ai-resources.css";

const external = { target: "_blank", rel: "noopener noreferrer" };

export const aiGuidelinesIntro = "Guidance on using AI tools responsibly when contributing to Physlib.";

// The AI guidelines. They are a page of their own and a part of the AI Resources page:
// `embedded` is for the second, where the headings sit one level down and the opening
// sentence is part of the text.
export default function AiGuidelinesContent({ embedded = false }) {
  const Heading = embedded ? "h3" : "h2";
  return (
    <Prose>
      {embedded && <p>{aiGuidelinesIntro}</p>}

      <Heading id="where-ai-code-is-allowed">Where AI-Generated Code Is Allowed</Heading>
      <p>
        Physlib is split into two areas with different tolerances for AI-generated proofs, reflecting how much scrutiny each area&apos;s code receives before it&apos;s relied on.
      </p>
      <dl className="ai-pair">
        <div>
          <dt><code>/Physlib</code></dt>
          <dd>
            <p>
              AI assistance is permitted when preparing pull requests for this area, but stricter code quality requirements apply. A human must do the bulk of the work and make the decisions.
            </p>
          </dd>
        </div>
        <div>
          <dt><code>/PhyslibAlpha</code></dt>
          <dd>
            <p>
              This is a downstream staging ground for formalizations. AI-generated code is allowed here so the review process is less strict. First drafts of theorems can go in here and then a human can use them as inspiration to produce higher quality code in{" "}<code>/Physlib</code>.
            </p>
          </dd>
        </div>
      </dl>

      <Heading id="stricter-requirements-for-physlib">Stricter Requirements for /Physlib Pull Requests</Heading>
      <p>
        If you use AI tools to help write a pull request targeting <code>/Physlib</code>, you are responsible for the result. In particular:
      </p>
      <ul>
        <li>You must understand every definition and proof you submit well enough to explain and defend it during review.</li>
        <li>
          The code must follow the same style, naming, and structure conventions described in the{" "}
          <a href={to("/writing-results")}>Getting Started</a> guide. You must make sure your code is in the correct sub-folder of Physlib and does not duplicate existing code.
        </li>
        <li>Do not submit unreviewed AI output.</li>
        <li>Check every bibliographic reference yourself, and do not use an AI agent to talk to reviewers.</li>
      </ul>
      <p>
        See the repository&apos;s{" "}
        <a href={`${site.github}/blob/master/AI-POLICY.md`} {...external}>AI policy</a>{" "}
        for the full rules on AI-assisted pull requests, and{" "}
        <a href={`${site.github}/blob/master/AGENTS.md`} {...external}>AGENTS.md</a>{" "}
        for the instructions your agent should follow.
      </p>

      <Heading id="questions">Questions</Heading>
      <p>
        If you&apos;re unsure whether your use of AI tools fits these guidelines, or which of <code>/Physlib</code> or <code>/PhyslibAlpha</code> your contribution belongs in, ask in the{" "}
        <a href={site.zulip} {...external}>Physlib Zulip</a>.
      </p>
    </Prose>
  );
}
