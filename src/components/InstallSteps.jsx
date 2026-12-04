// Numbered installation steps, and a choice between alternative instructions inside a
// step. Styled by src/styles/pages/getting-started.css.
import { useState } from "react";

// A choice between alternative instructions, e.g. forking versus cloning directly.
// `options` is [{ label, content }].
export function InstallChoice({ options }) {
  const [selected, setSelected] = useState(0);
  return (
    <div className="install-choice">
      <div role="tablist" className="install-choice-tabs">
        {options.map((option, i) => (
          <button key={option.label} type="button" role="tab" aria-selected={selected === i} onClick={() => setSelected(i)}>
            {option.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="install-choice-panel">
        {options[selected].content}
      </div>
    </div>
  );
}

// `steps` is [{ id, title, body }].
export function InstallSteps({ steps }) {
  return (
    <ol className="install-step-list">
      {steps.map((step, i) => (
        <li key={step.id} className="install-step">
          <span className="install-number" aria-hidden="true">{i + 1}</span>
          <div className="install-step-main">
            <h3>{step.title}</h3>
            <div className="prose install-step-body">{step.body}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
