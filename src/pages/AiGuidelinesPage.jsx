import PageShell from "../components/PageShell.jsx";
import AiGuidelinesContent, { aiGuidelinesIntro } from "../components/AiGuidelinesContent.jsx";
import { to } from "../lib/site.js";

export default function AiGuidelinesPage() {
  return (
    <PageShell title="AI Guidelines" intro={aiGuidelinesIntro}>
      <p className="ai-back"><a href={to("/ai-resources#ai-guidelines")}><span aria-hidden="true">←</span> AI Resources</a></p>
      <AiGuidelinesContent />
    </PageShell>
  );
}
