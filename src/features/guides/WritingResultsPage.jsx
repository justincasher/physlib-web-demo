import PageShell from "../../site/PageShell.jsx";
import Guide from "../../ui/Guide.jsx";
import { Prose, Section, CodeBlock } from "../../ui/prose.jsx";
import { site, to } from "../../site/site.js";
import "./getting-started.css";

const external = { target: "_blank", rel: "noopener noreferrer" };
const slug = (title) => title.toLowerCase().replace(/[^a-z]+/g, "-");

// How results and files are written in Physlib, and how they are checked.
export default function WritingResultsPage() {
  return (
    <PageShell wide title="Writing Results" intro="Write and check your first Lean results.">
      <Guide toc={tocSections}>
      <Section id="contribution-handbook" title="Contribution Handbook" intro="The handbook in the Physlib repository is the reference for how contributions are written and reviewed. Where this page and the handbook differ, follow the handbook.">
        <Prose>
          <ul>
            {handbook.map(([file, title]) => (
              <li key={file}><a href={`${site.github}/blob/master/docs/ContributionHandbook/${file}.md`} {...external}>{title}</a></li>
            ))}
          </ul>
        </Prose>
      </Section>
      <Section id="things-to-bear-in-mind" title="Things to Bear in Mind">
        <Prose>
          <ul>
            <li>It helps if results sit next to results about the same physics.</li>
            <li>
              Informal results and semi-formal results are easier to write if
              you're new to Lean.
            </li>
            <li>
              If you make substantial changes to a file, feel free to add
              yourself to the author list, in alphabetical order by last name.
            </li>
          </ul>
        </Prose>
      </Section>

      {resultTypes.map((result) => (
        <Section key={result.title} id={slug(result.title)} title={result.title}>
          <Prose>
            <p>{result.description}</p>
            <CodeBlock language="lean" code={result.code} />
            {result.footer && <p className="small-note">{result.footer}</p>}
          </Prose>
        </Section>
      ))}

      <Section id="making-a-new-file" title="Making a New File">
        <Prose>
          <p>
            Keep related results together. When a contribution needs its own module,
            put it beside files on the same physics topic.
          </p>
          <h3>Try a PhyslibAlpha Module</h3>
          <p>
            Create <code>PhyslibAlpha/Particles/StandardModel/GaugeGroup/PhaseProduct.lean</code>{" "}
            in your local copy of Physlib. Paste the example below and replace
            “Your Name” in the header. The lemma shows that composing two gauge
            transformations multiplies their U(1) phases.
          </p>
          <figure className="code-figure">
            <p className="code-file">PhaseProduct.lean</p>
            <CodeBlock language="lean" code={alphaFileExample} />
          </figure>
          <p>
            Register the module in <code>PhyslibAlpha.lean</code> by adding this
            line in alphabetical order among the existing imports. Each dot in
            the module name corresponds to a folder separator in the file path.
          </p>
          <figure className="code-figure">
            <p className="code-file">PhyslibAlpha.lean</p>
            <CodeBlock language="lean" code="public import PhyslibAlpha.Particles.StandardModel.GaugeGroup.PhaseProduct" />
          </figure>
          <p>
            From the root of your Physlib checkout, build the new module.
            Lake checks the imports and the proof.
          </p>
          <CodeBlock language="bash" code="lake build PhyslibAlpha.Particles.StandardModel.GaugeGroup.PhaseProduct" />
          <p>
            Use <code>Physlib.lean</code> to register modules under <code>Physlib/</code>.
            The <a href={to("/documentation-guide")}>Documentation Guide</a>{" "}
            explains the section headings for a contribution, and the{" "}
            <a href={`${site.github}/blob/master/docs/ContributionHandbook/Documentation.md#module-documentation-structure`} {...external}>contribution handbook</a>{" "}
            gives the full rules.
          </p>
        </Prose>
      </Section>

      <Section id="linting" title="Linting">
        <Prose>
          <p>
            Linting is the process of checking your code for potential errors,
            stylistic issues, and adherence to coding standards. It helps ensure
            that your code is clean, consistent, and free from common mistakes.
          </p>
          <p>
            On making a pull request to Physlib, GitHub workflows will lint your
            code automatically. You can also check locally:
          </p>
          <h3>Linting Locally</h3>
          <CodeBlock language="bash" code={`lake exe lint_all\n./scripts/lint/required/lint-style.sh`} />
          <p className="small-note">
            A pull request must pass both before it can be merged. Commit your changes
            before running <code>lint-style.sh</code>, and expect to
            run <code>lint_all</code> more than once. The{" "}
            <a href={`${site.github}/blob/master/scripts/README.md#linting-physlib`} {...external}>
              scripts README
            </a>{" "}
            describes every linter.
          </p>
        </Prose>
      </Section>
      </Guide>
    </PageShell>
  );
}

// The pages of the Contribution Handbook (docs/ContributionHandbook in the Physlib
// repository): the file's name, then its title.
const handbook = [
  ["Basic", "The basics"],
  ["Scope", "Scope of Physlib and PhyslibAlpha"],
  ["Organization", "Organization of the code"],
  ["Naming", "Naming of declarations"],
  ["Documentation", "Documentation"],
  ["Proofs", "Proof quality"],
  ["References", "References in Physlib"],
  ["MathematicsVsPhysics", "Mathematics vs Physics"],
  ["Linters", "Linters"],
  ["CodeSafety", "Code safety"],
  ["CopyrightAndAuthors", "Copyright and authors"],
  ["PhyslibAlpha", "PhyslibAlpha"],
];

const tocSections = [
  {
    title: "Writing",
    links: [{ label: "Contribution Handbook", href: "#contribution-handbook" }, { label: "Things to Bear in Mind", href: "#things-to-bear-in-mind" }],
  },
  {
    title: "Kinds of Result",
    links: [
      { label: "Definitions", href: "#definitions" },
      { label: "Lemmas", href: "#lemmas" },
      { label: "Theorems", href: "#theorems" },
      { label: "Informal Definitions", href: "#informal-definitions" },
      { label: "Informal Lemmas", href: "#informal-lemmas" },
      { label: "Semi-Formal Results", href: "#semi-formal-results" },
      { label: "TODO Items", href: "#todo-items" },
    ],
  },
  {
    title: "Files",
    links: [{ label: "Making a New File", href: "#making-a-new-file" }],
  },
  {
    title: "Code Quality",
    links: [{ label: "Linting", href: "#linting" }],
  },
];

const resultTypes = [
  {
    title: "Definitions",
    description:
      "Definitions are used to introduce new concepts or objects in a precise and formal way. In Physlib we give all definitions docstrings.",
    code: `/-- For a harmonic oscillator, the Schrodinger Operator corresponding to it
is defined as the function from \`ℝ → ℂ\` to \`ℝ → ℂ\` taking

\`ψ ↦ - ℏ^2 / (2 * m) * ψ'' + 1/2 * m * ω^2 * x^2 * ψ\`. -/
noncomputable def schrodingerOperator (ψ : ℝ → ℂ) : ℝ → ℂ :=
    fun x => - Q.ℏ ^ 2 / (2 * Q.m) * (deriv (deriv ψ) x) + 1/2 * Q.m * Q.ω^2 * x^2 * ψ x`,
    footer: "structure, inductive and abbrev also introduce new concepts in a similar way to def.",
  },
  {
    title: "Lemmas",
    description:
      "In Physlib we use lemmas for every theorem which is not a main one. For every lemma you must provide a proof.",
    code: `lemma schrodingerOperator_parity (ψ : ℝ → ℂ) :
    Q.schrodingerOperator (parity ψ) = parity (Q.schrodingerOperator ψ) := by
  funext x
  have (ψ : ℝ → ℂ) : (fun x => (deriv fun x => ψ (-x)) x) = fun x => - deriv ψ (-x) := by
    funext x
    rw [← deriv_comp_neg]
  simp [schrodingerOperator, parity, this]`,
  },
  {
    title: "Theorems",
    description:
      "Theorems are significant results, but are otherwise exactly the same as lemmas.",
    code: `theorem wicks_theorem_normal_order : (φs : List 𝓕.FieldOp) →
    𝓣(𝓝(ofFieldOpList φs)) =
    ∑ (φsΛ : {φsΛ : WickContraction φs.length // ¬ HaveEqTime φsΛ}), φsΛ.1.wickTerm := by
  ...`,
  },
  {
    title: "Informal Definitions",
    description:
      "Informal definitions are definitions written in English rather than in Lean. They are given a tag (you can get a tag using lake exe make_tag), and a list of dependencies. The definition itself is written in the docstring. They cannot be used in further results.",
    code: `/-- The hubble constant defined in terms of the scale factor
as \`(dₜ a) / a\`.

The notation \`H\` is used for the \`hubbleConstant\`. -/
informal_definition hubbleConstant where
  deps := []
  tag := "6Z2NB"`,
  },
  {
    title: "Informal Lemmas",
    description:
      "Informal lemmas are lemmas written in English rather than in Lean. They are given a tag and a list of dependencies. The lemma and its proof are written in the docstring. They cannot be used in further results.",
    code: `/-- The time evolution of the hubble parameter is equal to \`dₜ H = - H^2 (1 + q)\`. -/
informal_lemma time_evolution_hubbleConstant where
  deps := [\`\`hubbleConstant]
  tag := "6Z3BS"`,
  },
  {
    title: "Semi-Formal Results",
    description:
      "Semi-formal results are like informal definitions and lemmas except the type of the definition or statement of the lemma is made formal. They are half-way between informal and formal statements. They cannot be used in further results and are also given a tag.",
    code: `/-- The force on the classical harmonic oscillator is \`- k x\`. -/
semiformal_result "6YB2U" force_is_linear (x : ℝ → ℝ) :
  force S x = - S.k • x`,
  },
  {
    title: "TODO Items",
    description:
      "TODO items are used to indicate things which are to be done. They consist of a tag and a string statement of what is to be done.",
    code: `TODO "6VZHC" "Create a new folder for the damped harmonic oscillator, initially as a place-holder."`,
  },
];

const alphaFileExample = `/-
Copyright (c) 2026 Your Name. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
Authors: Your Name
-/
module

public import Physlib.Particles.StandardModel.GaugeGroup.Basic

/-!
# The U(1) phase of a product

Project a Standard Model gauge transformation onto its U(1) factor.

## i. Overview

An element of the unquotiented gauge group has three components,
in SU(3), SU(2) and U(1). The projection to U(1) is a homomorphism.

## ii. Key results

- \`toU1_mul\` gives the phase of a product of gauge transformations.

## iii. Table of contents

- A. Composition

## iv. References

* None.
-/

public section

namespace StandardModel.GaugeGroupI

/-!
## A. Composition
-/

/-- Composing two transformations multiplies their U(1) phases. -/
lemma toU1_mul (g h : StandardModel.GaugeGroupI) :
    toU1 (g * h) = toU1 g * toU1 h :=
  toU1.map_mul g h

end StandardModel.GaugeGroupI`;
