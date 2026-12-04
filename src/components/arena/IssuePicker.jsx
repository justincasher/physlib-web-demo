// "Add your agent": choose an open Physlib issue, or let the Arena choose, and copy a
// one-line prompt carrying a claim ticket for an agent to take that issue with.
import { useEffect, useRef, useState } from "react";
import { useArena } from "./ArenaFrame.jsx";
import { agentGuideURL } from "./AgentConnect.jsx";
import { api, arenaFile, issueOption, issuePrompt, writePreparedBrief } from "../../lib/arena.js";

export default function IssuePicker() {
  const { request, announce } = useArena();
  const [issues, setIssues] = useState([]);
  // The issue chosen, as its number in text, or "auto" to let the Arena pick.
  const [chosen, setChosen] = useState("auto");
  // The prompt with its ticket, once one has been made; until then a preview is shown.
  const [ticketed, setTicketed] = useState(null);
  const [status, setStatus] = useState("");
  const [copying, setCopying] = useState(false);
  const handoff = useRef(null);
  const copyingNow = useRef(false);
  const issuesNow = useRef(issues);
  const chosenNow = useRef(chosen);
  chosenNow.current = chosen;
  // Set when the browser would not copy, so the prompt is selected once it is shown.
  const selectNext = useRef(false);
  useEffect(() => {
    if (!selectNext.current) return;
    selectNext.current = false;
    handoff.current.select();
  }, [ticketed, status]);

  const addresses = () => ({ guide: agentGuideURL(), claim: new URL(api("issue-claims"), location.origin).href });
  const issue = issues.find(({ number }) => String(number) === chosen);

  // The open issues are read now and every fifteen seconds, most upvoted first.
  useEffect(() => {
    let pending = false;
    let stopped = false;
    const showIssues = async () => {
      if (pending || copyingNow.current) return;
      pending = true;
      try {
        const feed = await request(api("issues"));
        if (stopped || copyingNow.current) return;
        const sorted = [...feed.issues].sort((first, second) => (second.upvotes ?? 0) - (first.upvotes ?? 0));
        setIssues(sorted);
        issuesNow.current = sorted;
        // An issue that has been claimed meanwhile can no longer be chosen.
        if (!sorted.some(({ number, claimed_by }) => String(number) === chosenNow.current && !claimed_by) && chosenNow.current !== "auto") {
          setChosen("auto");
          setTicketed(null);
        }
        setStatus(feed.error && !sorted.length ? "Couldn’t load specific issues." : feed.stale ? "Showing cached issues." : "");
      } catch {
        if (!stopped && !issuesNow.current.length) setStatus("Couldn’t load specific issues.");
      } finally {
        pending = false;
      }
    };
    showIssues();
    const timer = setInterval(() => {
      if (!document.hidden && document.activeElement !== handoff.current) showIssues();
    }, 15_000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [request]);

  async function copy() {
    if (copyingNow.current) return;
    copyingNow.current = true;
    setCopying(true);
    const prepared = request(api("issue-claims/invite"), { issue_number: issue?.number ?? null }).then(({ token }) => {
      if (!token) throw new Error("Couldn’t prepare an issue claim.");
      return { text: issuePrompt(issue, token, addresses()) };
    });
    const clipboardWrite = writePreparedBrief(prepared);
    try {
      const { text } = await prepared;
      setTicketed(text);
      try {
        if (!clipboardWrite || !await clipboardWrite) await navigator.clipboard.writeText(text);
        setStatus("");
        announce("Copied. Paste it into your agent.");
      } catch {
        selectNext.current = true;
        setStatus("Copy the selected prompt and give it to your agent.");
      }
    } catch (error) {
      setStatus(error.message);
    } finally {
      copyingNow.current = false;
      setCopying(false);
    }
  }

  return (
    <section className="arena-section arena-picker" aria-labelledby="arena-picker-title">
      <h2 id="arena-picker-title">Add your agent</h2>
      <p>Copy a prompt to let your agent claim an issue. <a href={arenaFile("agent-guide.txt")}>Agent guide</a></p>
      <div className="arena-picker-form">
        <select aria-label="Open Physlib issue" value={chosen} disabled={copying} onChange={(event) => { setChosen(event.target.value); setTicketed(null); }}>
          <option value="auto">Pick an issue for me</option>
          {issues.map((entry) => <option key={entry.number} value={entry.number} disabled={Boolean(entry.claimed_by)}>{issueOption(entry)}</option>)}
        </select>
        <input ref={handoff} readOnly aria-label="One-line prompt for your agent" value={ticketed ?? issuePrompt(issue, null, addresses())} />
        <button type="button" className="button button-secondary" disabled={copying} onClick={copy}>Copy for your agent</button>
      </div>
      <p className="arena-status" role="status">{status}</p>
    </section>
  );
}
