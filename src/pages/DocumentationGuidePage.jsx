import PageShell from "../components/PageShell.jsx";
import { Prose, Section } from "../components/prose.jsx";
import { site, to } from "../lib/site.js";
import "../styles/pages/documentation-guide.css";

const external = { target: "_blank", rel: "noopener noreferrer" };

export default function DocumentationGuidePage() {
  return (
    <PageShell title="Documentation Guide" intro="Use this guide to add module documentation to a Lean file in Physlib.">
      <p className="back-link">
        <a href={to("/get-involved#steps-to-help-with-documentation")}>
          <span aria-hidden="true">←</span>
          Ways to Contribute
        </a>
      </p>

      <Section id="steps-to-help-with-documentation" title="Steps to Help with Documentation">
        <div className="doc-steps">
          <Prose>
            <p>
              This whole process can be done without downloading Lean, but having
              it installed provides helpful tools.
            </p>

            <h3 id="phase-1-get-the-code">Phase 1: Get the Code</h3>
            <ol>
              <li>
                Fork the <a href={site.github} {...external}>Physlib GitHub repository</a> (copy the master branch only). The <a href={to("/gh-guide")}>GitHub Guide</a> has the commands.
              </li>
              <li>Clone your forked repository to your local machine. (Optional — you can also edit directly on GitHub.)</li>
            </ol>

            <h3 id="phase-2-choose-a-file-to-document">Phase 2: Choose a File to Document</h3>
            <ol>
              <li>
                Choose a file from the <a href={to("/tasks?type=documentation")}>Documentation task list</a>, or select a red node in the <a href={to("/dependencies")}>import graph</a>.
              </li>
              <li>In your local copy of Physlib, open the file <code>./scripts/lint/exemptions/module_doc_no_lint.txt</code>.</li>
              <li>Remove the line corresponding to the file you want to document.</li>
              <li>Navigate to the file you want to document.</li>
            </ol>

            <h3 id="phase-3-write-the-documentation">Phase 3: Write the Documentation</h3>
            <ol>
              <li>Add a title heading at the top of the file, starting with <code># </code>.</li>
              <li>Add a <code>## i. Overview</code> section explaining the physical content.</li>
              <li>Add a <code>## ii. Key results</code> section listing key definitions, theorems, and lemmas.</li>
              <li>Add a <code>## iii. Table of contents</code> section listing the lettered sections of the file, as <code>- A. …</code>.</li>
              <li>Add a <code>## iv. References</code> section for relevant literature.</li>
              <li>Organize the rest of the file with lettered section and subsection headings: <code>## A. …</code>, <code>### A.1. …</code>. No heading may end in a full stop.</li>
              <li>If you have Lean installed, check the layout with <code>lake exe module_doc_lint</code>.</li>
            </ol>

            <h3 id="phase-4-submit-your-changes">Phase 4: Submit Your Changes</h3>
            <ol>
              <li>Commit your changes to your forked repository.</li>
              <li>
                Create a pull request to the main Physlib repository for review, as described in the <a href={to("/gh-guide#make-a-pull-request")}>GitHub Guide</a>.
              </li>
            </ol>
          </Prose>
        </div>
      </Section>

    </PageShell>
  );
}
