import PageShell from "../components/PageShell.jsx";
import Guide from "../components/Guide.jsx";
import { InstallChoice, InstallSteps } from "../components/InstallSteps.jsx";
import { useEffect } from "react";
import { Prose, Section, ButtonLink, Buttons, CodeBlock } from "../components/prose.jsx";
import { site, to } from "../lib/site.js";
import "../styles/pages/getting-started.css";

const external = { target: "_blank", rel: "noopener noreferrer" };

export default function GettingStartedPage() {
  useEffect(() => {
    if (moved[location.hash]) location.replace(to(moved[location.hash]));
  }, []);
  return (
    <PageShell
      wide
      title="Getting Started"
      intro={
        <>
          Set up Lean and Physlib, then write and check your first Lean results. Start here if
          you’re new to Lean or to the project. If you’re still deciding how to help, see{" "}
          <a href={to("/get-involved")}>Ways to Contribute</a>.
        </>
      }
    >
      <Guide toc={tocSections}>
      <Section id="about-lean" title="About Lean">
        <Prose>
          <h3>A theorem prover that guarantees correctness.</h3>
          <p>
            Lean is an interactive theorem prover where you write mathematical
            definitions, theorems, and proofs — and the system verifies
            correctness using type theory, with no gaps or hand-waving.
          </p>
          <p>
            Increasingly used by AI labs and mathematicians, Lean is now
            making its way into physics through Physlib.
          </p>
        </Prose>
        <figure className="code-figure">
          <p className="code-file">WicksTheorem.lean</p>
          <CodeBlock language="lean" code={wicksTheoremExample} />
          <figcaption>Wick's theorem — formally verified in Physlib.</figcaption>
        </figure>
      </Section>

      <Section
        id="installing"
        title="Install Physlib"
        intro="Physlib is written in Lean. The easiest way to use it is through VS Code and the official Lean 4 extension."
      >
        <InstallSteps steps={installSteps} />
        <Prose>
          <details>
            <summary>Something went wrong?</summary>
            <p>
              Sometimes things go wrong due to no fault of your own. Physlib or
              one of its dependencies may have been updated to a new version of
              Lean. In these cases, run the following in the top-level Physlib
              directory:
            </p>
            <CodeBlock language="bash" code={`rm -rf .lake\nlake update\nlake exe get_cache\nlake build`} />
            <p>Or as a single command:</p>
            <CodeBlock language="bash" code={`rm -rf .lake; lake update; lake exe get_cache; lake build`} />
          </details>
        </Prose>
      </Section>

      <Section id="first-contribution" title="Make Your First Contribution">
        <Prose>
          <p>
            If you know the physics and are new to Lean, you can write an API map
            explaining a topic and linking to its Lean declarations. The{" "}
            <a href={`${site.github}/blob/master/docs/GettingStarted/FirstAPIMap.md`} {...external}>
              API map walkthrough
            </a>{" "}
            shows how to draft and check one.
          </p>
        </Prose>
        <Buttons>
          <ButtonLink href={to("/api-maps/new")}>Write your first API map</ButtonLink>
          <ButtonLink href={to("/gh-guide")} kind="secondary">GitHub Guide</ButtonLink>
          <ButtonLink href={to("/faq")} kind="secondary">Contributor FAQ</ButtonLink>
        </Buttons>
      </Section>

      <Section id="next" title="Next">
        <Prose>
          <ul>
            <li>
              <a href={to("/writing-results")}>Writing Results</a>: definitions, lemmas, theorems,
              informal results, making a new file, and linting.
            </li>
            <li>
              <a href={to("/useful-resources")}>Useful Resources</a>: courses and talks for
              learning Lean.
            </li>
          </ul>
        </Prose>
      </Section>
      </Guide>
    </PageShell>
  );
}

// The page's parts, in the order they are read.
const tocSections = [
  {
    title: "Getting Started",
    links: [
      { label: "About Lean", href: "#about-lean" },
      { label: "Install Physlib", href: "#installing" },
      { label: "Make Your First Contribution", href: "#first-contribution" },
      { label: "Next", href: "#next" },
    ],
  },
];

// Parts of this page that now have pages of their own: old links still arrive.
const moved = { "#useful-resources": "/useful-resources", "#writing-results": "/writing-results", "#making-a-new-file": "/writing-results#making-a-new-file", "#linting": "/writing-results#linting" };

const installSteps = [
  {
    id: "vscode",
    title: "Install VS Code",
    body: (
      <p>
        <a href="https://code.visualstudio.com/" {...external}>Install VS Code</a>, a lightweight
        code editor and the recommended way to work with Lean.
      </p>
    ),
  },
  {
    id: "extension",
    title: "Install the Lean 4 extension",
    body: (
      <p>
        {/* A vscode: address hands over to VS Code, so it opens in this tab. */}
        <a href="vscode:extension/leanprover.lean4">Get the official Lean 4 extension</a>, which
        opens directly in VS Code. You can also get it from the{" "}
        <a href="https://marketplace.visualstudio.com/items?itemName=leanprover.lean4" {...external}>
          VS Code Marketplace
        </a>.
      </p>
    ),
  },
  {
    id: "setup",
    title: "Install Lean",
    body: (
      <>
        <p>
          <a href="vscode://leanprover.lean4/setup-guide">Open the extension's setup guide</a>{" "}
          and click its <strong>Install Lean</strong> button. This installs elan, Lean's version
          manager, together with Git (and curl on Linux). You can skip the guide's other steps,
          which are about creating new projects.
        </p>
        <details>
          <summary>If VS Code has not opened automatically</summary>
          <ol>
            <li>Open VS Code.</li>
            <li>
              Create a new empty file with <strong>File › New Text File</strong>{" "}
              (<kbd>Ctrl+N</kbd> / <kbd>Cmd+N</kbd>).
            </li>
            <li>Click the <span className="mono">∀</span> symbol at the top right of the window.</li>
            <li>
              Select <strong>Documentation › Docs: Show Setup Guide…</strong>
            </li>
          </ol>
        </details>
        <p className="small-note">
          You don't need to pick a Lean version. Physlib pins its own, and elan downloads it
          the first time you build.
        </p>
      </>
    ),
  },
  {
    id: "physlib",
    title: "Get a copy of Physlib",
    body: (
      <>
        <InstallChoice
          options={[
            {
              label: "I want to contribute",
              content: (
                <>
                  <p>
                    Contributions reach Physlib through a fork, your own copy of the repository on
                    GitHub. Sign in to GitHub,{" "}
                    <a href={`${site.github}/fork`} {...external}>fork Physlib</a>, then clone your
                    fork. Replace <code>YOUR-USERNAME</code> with your GitHub username.
                  </p>
                  <CodeBlock
                    language="bash"
                    code={`git clone https://github.com/YOUR-USERNAME/physlib.git\ncd physlib\ngit remote add upstream https://github.com/leanprover-community/physlib.git\nlake exe get_cache\nlake build`}
                  />
                  <p className="small-note">
                    The <code>upstream</code> remote lets you pull in the latest
                    changes from Physlib. See the{" "}
                    <a href={to("/gh-guide")}>GitHub Guide</a> for branches and pull
                    requests.
                  </p>
                </>
              ),
            },
            {
              label: "I just want to explore",
              content: (
                <>
                  <p>
                    Clone{" "}
                    <a href={site.github} {...external}>
                      the repository
                    </a>{" "}
                    directly. You can fork later if you decide to contribute.
                  </p>
                  <CodeBlock
                    language="bash"
                    code={`git clone https://github.com/leanprover-community/physlib.git\ncd physlib\nlake exe get_cache\nlake build`}
                  />
                </>
              ),
            },
          ]}
        />
        <p className="small-note">
          Run these in a terminal (VS Code has one under{" "}
          <strong>Terminal › New Terminal</strong>). <code>get_cache</code>{" "}
          downloads pre-built files, so the build takes minutes instead of much longer. If it
          fails, <code>lake build</code> still works, just slowly.
        </p>
        <details>
          <summary>"git: command not found"?</summary>
          <p>
            Git is installed in Step 3, so first restart your terminal and check with{" "}
            <code>git --version</code>. If it is still missing, install it
            from{" "}
            <a href="https://git-scm.com/downloads" {...external}>
              git-scm.com
            </a>
            .
          </p>
        </details>
      </>
    ),
  },
  {
    id: "open",
    title: "Open Physlib in VS Code",
    body: (
      <p>
        Use <strong>File › Open Folder…</strong> and choose the{" "}
        <code>physlib</code> folder. Open the whole folder, not a single file, so
        Lean can find Physlib and Mathlib.
      </p>
    ),
  },
];


const wicksTheoremExample = `theorem wicks_theorem : (φs : List 𝓕.FieldOp) → 𝓣(ofFieldOpList φs) =
  ∑ (φsΛ : WickContraction φs.length), φsΛ.wickTerm
| [] => by
  rw [timeOrder_ofFieldOpList_nil]
  simp only [map_one, List.length_nil, Algebra.smul_mul_assoc]
  rw [sum_WickContraction_nil]
  simp only [wickTerm_empty_nil]
| φ :: φs => by`;
