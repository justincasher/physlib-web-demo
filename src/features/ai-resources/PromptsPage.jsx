import PageShell from "../../site/PageShell.jsx";
import PromptsContent, { promptsIntro, promptsSecondIntro } from "./PromptsContent.jsx";
import { to } from "../../site/site.js";
import "./ai-resources.css";

export default function PromptsPage() {
  return (
    <PageShell wide title="Useful Prompts" intro={promptsIntro}>
      <p className="page-intro ai-second-intro">{promptsSecondIntro}</p>
      <p className="ai-back"><a href={to("/ai-resources#useful-prompts")}><span aria-hidden="true">←</span> AI Resources</a></p>
      <PromptsContent />
    </PageShell>
  );
}
