import PageShell from "../../site/PageShell.jsx";
import AiGuidelinesContent, { aiGuidelinesIntro } from "./AiGuidelinesContent.jsx";
import { to } from "../../site/site.js";

export default function AiGuidelinesPage() {
  return (
    <PageShell title="AI Guidelines" intro={aiGuidelinesIntro}>
      <p className="ai-back"><a href={to("/ai-resources#ai-guidelines")}><span aria-hidden="true">←</span> AI Resources</a></p>
      <AiGuidelinesContent />
    </PageShell>
  );
}
