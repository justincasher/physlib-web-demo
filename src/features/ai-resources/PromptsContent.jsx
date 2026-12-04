import { useEffect, useState } from "react";
import { Prose } from "../../ui/prose.jsx";
import { SuggestNewPromptDialog, SuggestPromptEditDialog } from "./SuggestPromptDialog.jsx";
import { PREAMBLE, PROMPTS, deriveFolders } from "./prompts.js";
import { site } from "../../site/site.js";
import "./prompts.css";

const FOLDER_STORAGE_KEY = "physlib-prompts-folder";
const SOURCE_STORAGE_KEY = "physlib-prompts-source";

// The library's import graph. The folders to choose from are worked out from the
// module names in it.
const graphUrl = `${site.origin}/my_graph.dot`;

export const promptsIntro = "Here is a list of prompts ready for you to copy-paste into your agent, giving you a head-start when it comes to understanding the specific area of Physlib you are interested in. Choose a working folder, then enter one of these into your chat window to get started.";
export const promptsSecondIntro = "These prompts have all been added from the personal experiences of Physlib contributors. If you have any suggestions feel free to propose them on GitHub. This page has shortcuts for you to modify the source code directly.";

// A button that copies some text and says so for a moment.
function CopyButton({ text, children }) {
  const [copied, setCopied] = useState(false);
  async function onCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // The clipboard can be refused; the text is still shown and can be selected.
    }
  }
  return <button type="button" className="prompt-action" onClick={onCopy}>{copied ? "Copied" : children}</button>;
}

function Prompt({ prompt, folder, source, number }) {
  const text = prompt.template(folder, source);
  return (
    <li>
      {number && <span className="install-number" aria-hidden="true">{number}</span>}
      <div className="prompt-about">
        <p className="prompt-category">{prompt.category}</p>
        <h3>{prompt.title}</h3>
        <p>{prompt.summary}</p>
      </div>
      <div className="prompt-copy">
        <p className="prompt-text">{text}</p>
        <div className="prompt-actions">
          <CopyButton text={text}>Copy prompt</CopyButton>
          <CopyButton text={PREAMBLE + text}>Copy with preamble</CopyButton>
          <SuggestPromptEditDialog promptId={prompt.id} promptTitle={prompt.title} currentText={text} />
        </div>
      </div>
    </li>
  );
}

function PromptLibrary({ numbered = false }) {
  const List = numbered ? "ol" : "ul";
  const [folders, setFolders] = useState(["Physlib"]);
  const [folder, setFolder] = useState("Physlib");
  const [source, setSource] = useState("");
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const storedSource = window.localStorage.getItem(SOURCE_STORAGE_KEY);
    if (storedSource) setSource(storedSource);

    fetch(graphUrl)
      .then((response) => {
        if (!response.ok) throw new Error(response.statusText);
        return response.text();
      })
      .then((text) => {
        const derived = deriveFolders(text);
        setFolders(derived);
        const stored = window.localStorage.getItem(FOLDER_STORAGE_KEY);
        if (stored && derived.includes(stored)) setFolder(stored);
        setReady(true);
      })
      .catch(() => {
        setFailed(true);
        setReady(true);
      });
  }, []);

  function handleFolderChange(next) {
    setFolder(next);
    window.localStorage.setItem(FOLDER_STORAGE_KEY, next);
  }

  function handleSourceChange(next) {
    setSource(next);
    window.localStorage.setItem(SOURCE_STORAGE_KEY, next);
  }

  return (
    <div className="prompts">
      <div className="prompts-suggest">
        <SuggestNewPromptDialog />
      </div>

      <div className="prompts-settings">
        <div>
          <label htmlFor="prompts-folder">Working folder</label>
          <select id="prompts-folder" value={folder} disabled={!ready} onChange={(event) => handleFolderChange(event.target.value)}>
            {folders.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <p>Choose a folder to autofill the prompts below.</p>
          {failed && (
            <p role="status">
              The list of folders could not be loaded, so the prompts use the whole of Physlib. The folders are those of the{" "}
              <a href={`${site.github}/tree/master/Physlib`} target="_blank" rel="noopener noreferrer">library on GitHub</a>.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="prompts-source">Research source material (optional)</label>
          <input
            id="prompts-source"
            type="text"
            value={source}
            onChange={(event) => handleSourceChange(event.target.value)}
            placeholder="URL or file path, e.g. a textbook chapter or paper"
          />
          <p>Used when additional context can help the agent complete the task.</p>
        </div>
      </div>

      <List className={`prompts-list${numbered ? " prompts-numbered" : ""}`}>
        {PROMPTS.map((prompt, index) => <Prompt key={prompt.id} prompt={prompt} folder={folder} source={source} number={numbered ? index + 1 : undefined} />)}
      </List>
    </div>
  );
}

export function PreambleSection() {
  return (
    <div className="preamble">
      <div className="preamble-bar">
        <CopyButton text={PREAMBLE}>Copy preamble</CopyButton>
      </div>
      <p className="prompt-text preamble-text">{PREAMBLE.trim()}</p>
    </div>
  );
}

// The prompt library. It is a page of its own and a part of the AI Resources page:
// `compact` is for the second, where the prompts are numbered and the page gives the
// section heading and the preamble itself.
export default function PromptsContent({ compact = false }) {
  return (
    <div className="prompts-content">
      {!compact && <Prose><h2 id="prompt-library">Prompt Library</h2></Prose>}
      <PromptLibrary numbered={compact} />
      {!compact && <>
        <Prose>
          <h2 id="about-the-preamble">Preamble</h2>
          <p>
            The preamble is a fixed block of setup instructions. This lets your agent know how to install Physlib on your device and make a GitHub pull request.
          </p>
        </Prose>
        <PreambleSection />
      </>}
    </div>
  );
}
