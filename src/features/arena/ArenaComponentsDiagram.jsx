// The Arena's components on its About page: the Goals API in the middle, what it talks
// to around it, and under that what crosses each handoff and the tests the first real
// Goal has to pass. The flow is drawn twice, once for the width of the text column and
// once for a phone, and the stylesheet shows whichever fits. The two lists under it are
// ordinary page text, and a list for screen readers gives the flow in words.
import { Arrow, Card } from "./diagramParts.jsx";

const RECORD = "The record shown on the Goal page";

const handoffs = [
  ["Approved TaskScope", ["issue_key · task_id · roadmap_revision", "brief · target_declaration", "base_commit · toolchain", "Goals API derives scope_sha256."]],
  ["VerificationJob", ["job_id · scope_sha256 · candidate_commit", "artifact_ref · target_declaration", "base_commit · toolchain"]],
  ["BuildReceipt", ["job_id · scope_sha256 · candidate_commit", "target_declaration · base_commit · toolchain", "outcome · log_url"]],
];

const tests = [
  ["A prompt edit invalidates an old ticket", "Edit the issue directly. The old ticket creates no lease. A fresh approval hands off its exact brief."],
  ["Concurrent claims yield one lease", "Redeem through both current entry points. The same issue has at most one active lease."],
  ["Receipt and decision agree on the revision", "Reject a mismatched receipt. A passing check shows its log and awaits physicist approval."],
];

function Label({ x, y, kind = "", anchor = "start", children }) {
  return <text className={`dg-label dg-strong ${kind}`} x={x} y={y} textAnchor={anchor}>{children}</text>;
}

// At the width of the text column the Goals API runs across the middle, so that every
// connection to it is one straight line up or down.
function Wide() {
  return (
    <svg className="wide" viewBox="0 0 704 598" aria-hidden="true">
      <Card x={1} y={1} w={220} title="Arena frontend" lines={["Sabrina’s splash, Goals and", "Activity. One Goal link for", "roadmap, scope, attempts", "and results."]} />
      <Arrow kind="human" points={[[60, 117], [60, 173]]} />
      <Label x={68} y={149} kind="human">Goal actions</Label>

      <Card x={241} y={1} w={222} kind="agent" title="External writer" lines={["A volunteer agent or a human.", "Work from the approved", "brief. Return an exact", "candidate and evidence."]} />
      <Arrow kind="agent" points={[[330, 173], [330, 117]]} />
      <Label x={322} y={149} kind="agent" anchor="end">Approved TaskScope</Label>
      <Arrow kind="agent dashed" points={[[374, 117], [374, 173]]} />
      <Label x={382} y={149} kind="agent">Candidate + evidence</Label>

      <Card x={1} y={173} w={702} title="Goals API" lines={["Resolve the linked issue and exact task scope. Record approval before dispatch.", "Redeem one lease, issue a verification job and attach results."]} />

      <Arrow points={[[60, 253], [60, 309]]} />
      <Label x={68} y={285}>Atomic lease</Label>
      <Card x={1} y={309} w={220} title="One Arena SQLite database" lines={["Approval fingerprint and", "lease. Attempts, receipts and", "decisions. The linked issue", "owns discussion."]} />

      <Arrow kind="agent" points={[[330, 253], [330, 309]]} />
      <Label x={322} y={285} kind="agent" anchor="end">VerificationJob</Label>
      <Arrow kind="agent" points={[[374, 309], [374, 253]]} />
      <Label x={382} y={285} kind="agent">BuildReceipt</Label>
      <Card x={241} y={309} w={222} kind="agent" title="Independent Lean verifier" lines={["Build the specified candidate", "and target. Use pinned base", "and toolchain in isolation.", "Return a receipt and the", "build log."]} />

      <Arrow kind="human" points={[[543, 253], [543, 309]]} />
      <Label x={551} y={285} kind="human">Evidence + log</Label>
      <Card x={483} y={309} w={220} kind="human" title="Physicist decision" lines={["Check claim and assumptions", "against the source. Accept or", "request changes. Send signed", "verdict to Goals API."]} />
      <Arrow kind="human" points={[[543, 425], [543, 499]]} />
      <Label x={551} y={468} kind="human">Accepted revision</Label>
      <Card x={483} y={499} w={220} kind="human" title="Frontier Git promotion" lines={["Land the accepted, verified", "revision. Use Frontier’s", "protected review path."]} />

      <Card x={1} y={481} w={462} title={RECORD} lines={["Goal → approved scope → lease → candidate commit", "→ build receipt → physicist decision", "The frontier code host stores the candidate. The verifier", "returns a receipt. Arena records the decision."]} />
    </svg>
  );
}

// On a narrow screen the Goals API comes first and a line runs down from it. Everything
// it talks to hangs off that line, one under the other.
function Narrow() {
  const x = 44;
  const w = 327;
  return (
    <svg className="narrow" viewBox="0 0 372 1140" aria-hidden="true">
      <Card x={1} y={1} w={370} title="Arena frontend" lines={["Sabrina’s splash, Goals and Activity. One Goal link", "for roadmap, scope, attempts and results."]} />
      <Arrow kind="human" points={[[40, 81], [40, 129]]} />
      <Label x={48} y={110} kind="human">Goal actions</Label>
      <Card x={1} y={129} w={370} title="Goals API" lines={["Resolve the linked issue and exact task scope.", "Record approval before dispatch. Redeem one lease,", "issue a verification job and attach results."]} />
      <path className="dg-line rail" d="M14 227V749" />

      <Arrow points={[[14, 255], [90, 255], [90, 283]]} />
      <Label x={98} y={274}>Atomic lease</Label>
      <Card x={x} y={283} w={w} title="One Arena SQLite database" lines={["Approval fingerprint and lease.", "Attempts, receipts and decisions.", "The linked issue owns discussion."]} />

      <Arrow kind="agent" points={[[14, 405], [230, 405], [230, 453]]} />
      <Label x={238} y={424} kind="agent">Approved TaskScope</Label>
      <Arrow kind="agent dashed" points={[[70, 453], [70, 429], [14, 429]]} />
      <Label x={78} y={445} kind="agent">Candidate + evidence</Label>
      <Card x={x} y={453} w={w} kind="agent" title="External writer" lines={["A volunteer agent or a human.", "Work from the approved brief.", "Return an exact candidate and evidence."]} />

      <Arrow kind="agent" points={[[14, 575], [230, 575], [230, 623]]} />
      <Label x={238} y={594} kind="agent">VerificationJob</Label>
      <Arrow kind="agent" points={[[70, 623], [70, 599], [14, 599]]} />
      <Label x={78} y={615} kind="agent">BuildReceipt</Label>
      <Card x={x} y={623} w={w} kind="agent" title="Independent Lean verifier" lines={["Build the specified candidate and target.", "Use pinned base and toolchain in isolation.", "Return a receipt and the build log."]} />

      <Arrow kind="human" points={[[14, 749], [90, 749], [90, 777]]} />
      <Label x={98} y={768} kind="human">Evidence + log</Label>
      <Card x={x} y={777} w={w} kind="human" title="Physicist decision" lines={["Check claim and assumptions against the", "source. Accept or request changes.", "Send signed verdict to Goals API."]} />
      <Arrow kind="human" points={[[90, 875], [90, 923]]} />
      <Label x={98} y={904} kind="human">Accepted revision</Label>
      <Card x={x} y={923} w={w} kind="human" title="Frontier Git promotion" lines={["Land the accepted, verified revision.", "Use Frontier’s protected review path."]} />

      <Card x={1} y={1023} w={370} title={RECORD} lines={["Goal → approved scope → lease → candidate commit", "→ build receipt → physicist decision", "The frontier code host stores the candidate. The", "verifier returns a receipt. Arena records the decision."]} />
    </svg>
  );
}

export default function ArenaComponentsDiagram() {
  return (
    <div className="arena-diagram">
      <Wide />
      <Narrow />
      <ol className="sr-only">
        <li>Arena frontend: Sabrina’s splash, Goals and Activity. One Goal link for roadmap, scope, attempts and results. It sends Goal actions to the Goals API.</li>
        <li>Goals API: Resolve the linked issue and exact task scope. Record approval before dispatch. Redeem one lease, issue a verification job and attach results.</li>
        <li>The Goals API takes an Atomic lease in the One Arena SQLite database: Approval fingerprint and lease. Attempts, receipts and decisions. The linked issue owns discussion.</li>
        <li>The Goals API sends an Approved TaskScope to the External writer: A volunteer agent or a human. Work from the approved brief. Return an exact candidate and evidence. The External writer returns Candidate + evidence to the Goals API.</li>
        <li>The Goals API sends a VerificationJob to the Independent Lean verifier: Build the specified candidate and target. Use pinned base and toolchain in isolation. Return a receipt and the build log. The verifier returns a BuildReceipt to the Goals API.</li>
        <li>The Goals API sends Evidence + log to the Physicist decision: Check claim and assumptions against the source. Accept or request changes. Send signed verdict to Goals API.</li>
        <li>The Physicist decision passes the Accepted revision to Frontier Git promotion: Land the accepted, verified revision. Use Frontier’s protected review path.</li>
        <li>{RECORD}: Goal, then approved scope, then lease, then candidate commit, then build receipt, then physicist decision. The frontier code host stores the candidate. The verifier returns a receipt. Arena records the decision.</li>
      </ol>

      <h4 className="arena-diagram-heading">What crosses each handoff</h4>
      <div className="arena-diagram-cards">
        {handoffs.map(([title, lines]) => (
          <div className="arena-diagram-card" key={title}>
            <h5>{title}</h5>
            <p>{lines.join(" · ").replace(". ·", ".")}</p>
          </div>
        ))}
      </div>

      <h4 className="arena-diagram-heading">Acceptance tests for the first real Goal</h4>
      <div className="arena-diagram-cards">
        {tests.map(([title, text]) => (
          <div className="arena-diagram-card" key={title}>
            <h5>{title}</h5>
            <p>{text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
