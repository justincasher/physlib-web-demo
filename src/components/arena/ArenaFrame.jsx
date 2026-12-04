// The frame of an Arena page: the site's page frame, the row of links between the
// Arena's three pages, signing in with GitHub, and the short messages that confirm an
// action. The parts of a page reach all of that through useArena().
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import PageShell from "../PageShell.jsx";
import Guide from "../Guide.jsx";
import { api, arenaFile, arenaRequest, githubAvatarURL, githubProfileURL } from "../../lib/arena.js";
import "../../styles/pages/arena.css";

const ArenaContext = createContext(null);

// What a part of an Arena page can use:
//   access         the answer of api/access, or a guess at it until that arrives
//   request        reads from the Arena's server, or sends to it; asks for sign-in when the server wants it
//   announce       shows a short message for a few seconds
//   canWrite       true if the visitor may make changes; otherwise asks them to sign in
//   askForAccess   opens the sign-in dialog
//   session        counts sign-ins and sign-outs, so a page can read its data again
export const useArena = () => useContext(ArenaContext);

// A person on GitHub: their picture and name, linked to their profile. With `avatarOnly`
// only the picture is shown, and the name is its label.
export function GithubProfile({ login, avatarOnly = false }) {
  return (
    <a className={avatarOnly ? "arena-avatar" : "arena-profile"} href={githubProfileURL(login)} aria-label={avatarOnly ? login : undefined} title={avatarOnly ? login : undefined}>
      <img src={githubAvatarURL(login)} loading="lazy" alt="" />
      {!avatarOnly && login}
    </a>
  );
}

// A plain dialog with a heading and a close button. Its content is drawn afresh each
// time it opens, so a form in it starts empty.
export function ArenaDialog({ open, onClose, heading, closeLabel, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal();
    if (!open && dialog.current.open) dialog.current.close();
  }, [open]);
  return (
    <dialog ref={dialog} className="arena-dialog" onClose={onClose} onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
      {open && (
        <>
          <div className="arena-dialog-head">
            <h2>{heading}</h2>
            <button type="button" onClick={onClose} aria-label={closeLabel}>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <div className="arena-dialog-body">{children}</div>
        </>
      )}
    </dialog>
  );
}

// Where the server sends the visitor back to after signing in. It accepts only these.
function returnHash() {
  if (/^#goal-[a-zA-Z0-9_-]{1,128}$/.test(location.hash)) return location.hash;
  return "#goals";
}

//   view      "goals" or "about": the page this is
//   title     the page's heading
//   intro     the sentence under the row of links (optional)
//   toc       the page's parts, to lay it out as a guide (optional; see Guide.jsx)
export default function ArenaFrame({ view, title, intro, toc, children }) {
  // Until the server answers, assume what it says when nothing is configured.
  const [access, setAccess] = useState({ required: false, allowed: false, user: null });
  const [session, setSession] = useState(0);
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState("");
  const accessNow = useRef(access);
  accessNow.current = access;
  const ready = useRef(null);
  const messageTimer = useRef(0);

  const announce = useCallback((text) => {
    clearTimeout(messageTimer.current);
    setMessage(text);
    messageTimer.current = setTimeout(() => setMessage(""), 3800);
  }, []);
  useEffect(() => () => clearTimeout(messageTimer.current), []);

  const askForAccess = useCallback(() => setAsking(true), []);

  const request = useCallback(async (url, payload) => {
    try {
      return await arenaRequest(url, payload);
    } catch (error) {
      if (error.signIn) {
        // The sign-in has run out. Whatever dialog is open gives way to the sign-in one.
        setAccess((current) => ({ ...current, required: true, allowed: false, user: null }));
        document.querySelector("dialog[open]")?.close();
        setAsking(true);
      }
      throw error;
    }
  }, []);

  useEffect(() => {
    ready.current = request(api("access")).then(setAccess).catch(() => {});
  }, [request]);

  const canWrite = useCallback(() => {
    if (accessNow.current.allowed) return true;
    setAsking(true);
    return false;
  }, []);

  async function signIn() {
    await ready.current;
    if (!accessNow.current.user) setAsking(true);
  }

  async function signOut() {
    try {
      await request(arenaFile(access.sign_out ?? "auth/github/logout"), {});
      setAccess(await request(api("access")));
      setSession((count) => count + 1);
    } catch (error) {
      announce(error.message);
    }
  }

  const arena = useMemo(() => ({ access, request, announce, canWrite, askForAccess, session }), [access, request, announce, canWrite, askForAccess, session]);

  const configured = access.required && Boolean(access.sign_in);
  let signInAddress;
  if (asking && configured) {
    const url = new URL(arenaFile(access.sign_in), location.origin);
    url.searchParams.set("return", returnHash());
    signInAddress = url.href;
  }

  const lead = (
    <>
      <div className="arena-nav">
        {intro ? <p className="page-intro arena-intro">{intro}</p> : <span />}
        <div className="arena-account">
          {access.user ? (
            <>
              <GithubProfile login={access.user.login} />
              <button type="button" className="arena-link" onClick={signOut}>Sign out</button>
            </>
          ) : (
            <button type="button" className="arena-link" onClick={signIn}>Sign in</button>
          )}
        </div>
      </div>
    </>
  );

  return (
    <ArenaContext.Provider value={arena}>
      <PageShell wide title={title}>
        {/* On a guide the row and the sentence head the text column, under the title. */}
        {toc ? <Guide toc={toc}>{lead}{children}</Guide> : <>{lead}{children}</>}

        <ArenaDialog open={asking} onClose={() => setAsking(false)} heading="Sign in with GitHub" closeLabel="Close sign-in">
          <p>{configured ? "Use your GitHub account to vote, comment, edit a prompt, or connect an agent." : "GitHub sign-in is unavailable in this preview."}</p>
          {configured && <div className="arena-dialog-actions"><a className="button button-primary" href={signInAddress}>Continue to GitHub</a></div>}
        </ArenaDialog>
        <div className="arena-toast" role="status" aria-atomic="true">{message}</div>
      </PageShell>
    </ArenaContext.Provider>
  );
}
