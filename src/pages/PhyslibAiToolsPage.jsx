import PageShell from "../components/PageShell.jsx";
import PhyslibAiToolsContent, { physlibAiToolsIntro } from "../components/PhyslibAiToolsContent.jsx";
import { to } from "../lib/site.js";

export default function PhyslibAiToolsPage() {
  return (
    <PageShell title="Physlib AI Tools" intro={physlibAiToolsIntro}>
      <p className="ai-back"><a href={to("/ai-resources#physlib-ai-tools")}><span aria-hidden="true">←</span> AI Resources</a></p>
      <PhyslibAiToolsContent />
    </PageShell>
  );
}
