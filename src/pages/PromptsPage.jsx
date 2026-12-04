import PageShell from "../components/PageShell.jsx";
import PromptsContent, { promptsIntro, promptsSecondIntro } from "../components/PromptsContent.jsx";
import { to } from "../lib/site.js";
import "../styles/pages/ai-resources.css";

export default function PromptsPage() {
  return (
    <PageShell wide title="Useful Prompts" intro={promptsIntro}>
      <p className="page-intro ai-second-intro">{promptsSecondIntro}</p>
      <p className="ai-back"><a href={to("/ai-resources#useful-prompts")}><span aria-hidden="true">←</span> AI Resources</a></p>
      <PromptsContent />
    </PageShell>
  );
}
