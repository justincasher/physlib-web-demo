import { useEffect, useRef, useState } from "react";
import SiteHeader from "../components/SiteHeader.jsx";
import SiteFooter from "../components/SiteFooter.jsx";
import ButtonIcon from "../components/ButtonIcon.jsx";
import { followTone } from "../lib/tone.js";
import { site, to } from "../lib/site.js";
import { feedbackModes, modeFromQuery, googleFormFields } from "../lib/feedback.js";
import { ATTACHMENT_ACCEPT, attachmentsError, uploadFeedbackAttachment } from "../lib/feedback-upload.js";
import "../styles/home.css";
import "../styles/pages/feedback.css";

// The Google Form that collects feedback: the address it is submitted to, and the name
// the form gives each of its questions. These are the same form and names physlib.io
// submits to (there, through its own server).
const GOOGLE_FORM = {
  action: "https://docs.google.com/forms/d/e/1FAIpQLSes5FBhowyFhR1krJr3F6Q9sbvjlyJw8N6akQ789ydUWbBvQg/formResponse?embedded=true",
  entries: {
    mode: "entry.2115964153",
    details: "entry.18172721",
    link: "entry.1795863455",
    name: "entry.858958384",
    affiliation: "entry.2115084402",
    permissions: "entry.1939108036",
  },
};

const UPLOAD_ENDPOINT = import.meta.env.VITE_FEEDBACK_UPLOAD_URL || "";

const UNCONFIRMED = "We couldn’t confirm your submission. Your draft is still here.";

function FeedbackLayout({ sent, children }) {
  const nav = useRef(null);
  useEffect(() => followTone(nav.current), []);

  return (
    <div className="bb feedback">
      <div className="bb-nav" ref={nav}><SiteHeader /></div>
      <main>
        <section className="theme-light feedback-opening" data-tone="light">
          <div className="wrap">
            <h1>{sent ? "Thank you" : "Feedback"}</h1>
            <p className="feedback-opening-intro">
              {sent ? "We received your feedback." : "Share how you use Physlib, or help us improve it."}
            </p>
          </div>
        </section>
        {!sent && (
          <section className="theme-light feedback-band" data-tone="light" aria-label="Send feedback">
            <div className="wrap">{children}</div>
          </section>
        )}
      </main>
      <div className="theme-dark bb-foot" data-tone="dark"><SiteFooter /></div>
    </div>
  );
}

function FeedbackForm({ mode, onSent }) {
  const experience = mode === "experience";
  const submitting = useRef(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [previews, setPreviews] = useState([]);
  const uploadIds = useRef(new WeakMap());

  useEffect(() => {
    const urls = attachments.map(file => file.type.startsWith("image/") ? URL.createObjectURL(file) : "");
    setPreviews(urls);
    return () => urls.forEach(url => { if (url) URL.revokeObjectURL(url); });
  }, [attachments]);

  function selectAttachments(event) {
    const selected = [...attachments];
    for (const file of event.target.files || []) {
      if (!selected.some(existing => existing.name === file.name && existing.size === file.size && existing.lastModified === file.lastModified)) {
        selected.push(file);
      }
    }
    const invalid = attachmentsError(selected);
    setError(invalid);
    if (!invalid) setAttachments(selected);
    event.target.value = "";
  }

  async function sendFeedback(event) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const message = String(data.get("details") ?? "").trim();
    if (!message) {
      const field = form.elements.namedItem("details");
      field.setCustomValidity("Please write a message first.");
      field.reportValidity();
      return;
    }

    submitting.current = true;
    setSending(true);
    setError("");
    try {
      let details = message;
      if (!experience && attachments.length) {
        const urls = [];
        for (const file of attachments) {
          if (!uploadIds.current.has(file)) uploadIds.current.set(file, crypto.randomUUID());
          urls.push(await uploadFeedbackAttachment(UPLOAD_ENDPOINT, file, message, data.get("link"), uploadIds.current.get(file)));
        }
        details += `\n\nAttachments:\n${urls.join("\n")}`;
      }
      const fields = googleFormFields(
        {
          mode,
          details,
          link: data.get("link"),
          name: data.get("name"),
          affiliation: data.get("affiliation"),
          quoteProposals: data.has("quoteProposals"),
          quoteWebsite: data.has("quoteWebsite"),
        },
        GOOGLE_FORM.entries,
      );
      // This site has no server, so the browser sends the feedback straight to the Google
      // Form. Google does not allow other sites to read its reply, so the request has to
      // be "no-cors", and the reply to such a request is hidden from the page: there is no
      // status and no body. THE SUBMISSION THEREFORE CANNOT BE CONFIRMED. The thank-you
      // message below is shown once the request has been sent, not once Google has
      // accepted it. Only a failure to send at all (no connection, a blocked request)
      // is caught and reported. physlib.io, which sends through its own server, checks
      // Google's reply for its receipt before thanking the visitor.
      await fetch(GOOGLE_FORM.action, { method: "POST", mode: "no-cors", body: fields });
      onSent();
      return;
    } catch (failure) {
      setError(attachments.length ? `${failure.message || "Upload failed."} Your draft is still here.` : UNCONFIRMED);
    }
    submitting.current = false;
    setSending(false);
  }

  return (
    <form className="feedback-form" onSubmit={sendFeedback}>
      <p className="feedback-lead">
        {experience
          ? "You might share a calculation you checked, a project you built, or a class where you used Physlib."
          : "Suggest a topic for Physlib, tell us where you got stuck, or point us to a project we should know about."}
      </p>
      <fieldset disabled={sending} className="feedback-fields">
        <label>
          {experience ? "How have you used Physlib?" : "Your feedback"}
          <textarea name="details" required rows={6} maxLength={6000} onChange={(event) => event.target.setCustomValidity("")} />
        </label>
        {experience && (
          <>
            <label>
              Name <span>(optional)</span>
              <input name="name" autoComplete="name" maxLength={120} />
            </label>
            <label>
              Affiliation <span>(optional)</span>
              <input name="affiliation" autoComplete="organization" maxLength={200} />
            </label>
          </>
        )}
        <label>
          {experience ? "Project or paper link" : "Link to the issue or example"} <span>(optional)</span>
          <input name="link" type="url" pattern="https?://.+" title="Use an http or https link." maxLength={2048} placeholder="https://" />
        </label>
        {!experience && (
          <div className="feedback-attachment">
            {!UPLOAD_ENDPOINT && (
              <div className="feedback-upload-warning" role="note">
                <strong>WARNING — File upload backend is not connected</strong>
                <p>IT admin: deploy the Google Drive upload handler, set <code>VITE_FEEDBACK_UPLOAD_URL</code> to its deployment URL, and rebuild the site to enable file uploads.</p>
              </div>
            )}
            <label htmlFor="feedback-attachment">Screenshots or files <span>(optional)</span></label>
            <p id="feedback-attachment-help" className="feedback-file-help">
              PNG, JPG, WebP, PDF, or text. Up to 5 files, 5 MB each, 20 MB total.
              {!UPLOAD_ENDPOINT && " File uploads are not available yet; you can share a link above."}
            </p>
            <input id="feedback-attachment" type="file" multiple accept={ATTACHMENT_ACCEPT}
              disabled={!UPLOAD_ENDPOINT} aria-describedby="feedback-attachment-help" onChange={selectAttachments} />
            {attachments.map((file, index) => (
              <div className="feedback-file-selected" key={`${file.name}-${file.size}-${file.lastModified}`}>
                {previews[index] && <img src={previews[index]} alt={`Preview of ${file.name}`} />}
                <p>{file.name} <span>({(file.size / 1024).toFixed(0)} KB)</span></p>
                <button type="button" aria-label={`Remove ${file.name}`} onClick={() => {
                  setAttachments(current => current.filter(item => item !== file)); setError("");
                }}>Remove file</button>
              </div>
            ))}
          </div>
        )}
        {experience && (
          <fieldset className="feedback-quote">
            <legend>Physlib may quote my words <span>(optional)</span></legend>
            <label>
              <input type="checkbox" name="quoteProposals" />
              In grant proposals as an example of how Physlib is used
            </label>
            <label>
              <input type="checkbox" name="quoteWebsite" />
              On the Physlib website
            </label>
          </fieldset>
        )}
        {error && <p role="alert" className="feedback-error">{error}</p>}
        <button type="submit" className="bb-more feedback-submit">{sending ? "Sending…" : "Send feedback"} <ButtonIcon name="arrow" /></button>
      </fieldset>
    </form>
  );
}

export default function FeedbackPage() {
  // Which form is showing. It is kept in the address as /feedback?type=..., so either can be linked to.
  const [active, setActive] = useState(() => modeFromQuery(window.location.search));
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const onBack = () => setActive(modeFromQuery(window.location.search));
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);

  // Shown once the feedback has been sent. See the note in sendFeedback: the page cannot
  // tell whether Google received it.
  if (sent) return <FeedbackLayout sent />;

  const choose = (event, mode) => {
    event.preventDefault();
    if (mode !== active) history.pushState(null, "", `?type=${mode}`);
    setActive(mode);
  };

  return (
    <FeedbackLayout>
      <nav aria-label="Feedback type" className="feedback-tabs">
        {feedbackModes.map(({ mode, label }) => (
          <a key={mode} href={to(`/feedback?type=${mode}`)} aria-current={active === mode ? "page" : undefined} onClick={(event) => choose(event, mode)}>
            {label}
          </a>
        ))}
      </nav>
      {/* Both forms stay on the page, one on top of the other, so a draft in one survives a look at the other. */}
      <div className="feedback-panels">
        {feedbackModes.map(({ mode }) => (
          <div key={mode} inert={active !== mode} aria-hidden={active !== mode} className={active !== mode ? "is-hidden" : undefined}>
            <FeedbackForm mode={mode} onSent={() => { setSent(true); window.scrollTo(0, 0); }} />
            <p className="feedback-reviewer">
              Want to review pull requests?{" "}
              <a href={`${site.github}/issues/new?template=ReviewWillingness.yml`} target="_blank" rel="noopener noreferrer">Sign up as a reviewer on GitHub</a>.
            </p>
          </div>
        ))}
      </div>
    </FeedbackLayout>
  );
}
