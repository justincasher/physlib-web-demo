// The rules of the Feedback page that do not need a browser.

export const feedbackModes = [
  { mode: "experience", label: "Share an experience" },
  { mode: "suggestion", label: "General feedback" },
];

// Which form /feedback?type=... asks for; "Share an experience" unless it says otherwise.
export function modeFromQuery(query) {
  return new URLSearchParams(query).get("type") === "suggestion" ? "suggestion" : "experience";
}

// The fields to send to the Google Form for one piece of feedback.
//   feedback  { mode, details, link, name, affiliation, quoteProposals, quoteWebsite }
//   entries   the Google Form's name for each field: { mode, details, link, name, affiliation, permissions }
// Empty fields are left out, and "General feedback" never sends a name, an affiliation
// or permission to quote.
export function googleFormFields(feedback, entries) {
  const experience = feedback.mode === "experience";
  const text = (value) => String(value ?? "").trim();
  const body = new URLSearchParams();
  body.set(entries.mode, experience ? "Share an experience" : "General feedback");
  body.set(entries.details, text(feedback.details));
  if (text(feedback.link)) body.set(entries.link, text(feedback.link));
  if (experience) {
    if (text(feedback.name)) body.set(entries.name, text(feedback.name));
    if (text(feedback.affiliation)) body.set(entries.affiliation, text(feedback.affiliation));
    if (feedback.quoteProposals) body.append(entries.permissions, "In grant proposals");
    if (feedback.quoteWebsite) body.append(entries.permissions, "On the Physlib website");
  }
  return body;
}
