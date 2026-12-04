// Connecting a visitor's agent to a goal: the Arena makes a short-lived pairing code,
// and the brief that carries it is copied for the visitor to paste into their agent.
// Where the browser will not copy, the "Connect agent" dialog shows the brief instead.
import { useCallback, useRef, useState } from "react";
import { ArenaDialog, useArena } from "./ArenaFrame.jsx";
import { agentInstructions, api, arenaFile, connectionBrief, formatDate, writePreparedBrief } from "../../lib/arena.js";

// Agents work outside the browser, so the addresses they are given are written in full.
export const agentGuideURL = () => new URL(arenaFile("agent-guide.txt"), location.origin).href;
const full = (path) => new URL(path, location.origin).href;

// Gives:
//   connect            claims a goal for the visitor's agent and copies the brief
//   copyInstructions   copies the agent guide and the goal's brief, without claiming it
//   dialog             the "Connect agent" dialog, to be placed on the page
export function useAgentConnect() {
  const { request, announce } = useArena();
  // The brief being shown for copying by hand: null, or { text, note }.
  const [shown, setShown] = useState(null);
  const connecting = useRef(false);
  const brief = useRef(null);

  const connect = useCallback(async (goal) => {
    if (!goal || connecting.current) return;
    connecting.current = true;
    const prepared = request(api("workers/invite"), { goal_id: goal.id, revision: goal.revision })
      .then((invite) => ({ text: connectionBrief(goal, invite, { guide: agentGuideURL(), endpoint: full(api("workers/report")) }), expiresAt: invite.expires_at }));
    const clipboardWrite = writePreparedBrief(prepared);
    try {
      const { text, expiresAt } = await prepared;
      const copied = clipboardWrite && await clipboardWrite;
      try {
        if (!copied) await navigator.clipboard.writeText(text);
        announce("Copied. Paste it into your agent within 10 minutes.");
      } catch {
        setShown({ text, note: `Copy the selected brief and paste it into your agent before ${formatDate(expiresAt)}.` });
      }
    } catch (error) {
      announce(error.message);
    } finally {
      connecting.current = false;
    }
  }, [request, announce]);

  const copyInstructions = useCallback(async (goal) => {
    // The server writes a goal's brief with its GitHub issue included; the one that came
    // with the board does without if that cannot be read.
    const task = fetch(arenaFile(`briefs/${encodeURIComponent(goal.id)}.txt`))
      .then((response) => (response.ok ? response.text() : goal.brief)).catch(() => goal.brief);
    const prepared = task.then((text) => ({ text: agentInstructions(agentGuideURL(), text) }));
    const clipboardWrite = writePreparedBrief(prepared);
    try {
      const { text } = await prepared;
      if (!clipboardWrite || !await clipboardWrite) await navigator.clipboard.writeText(text);
      announce("Agent instructions copied.");
    } catch {
      announce("Open the Agent guide to copy the instructions.");
    }
  }, [announce]);

  async function copyShown() {
    try {
      await navigator.clipboard.writeText(shown.text);
      announce("Copied. Paste it into your agent.");
      setShown(null);
    } catch {
      brief.current?.select();
      setShown({ ...shown, note: "Copy the selected text and paste it into your agent." });
    }
  }

  const dialog = (
    <ArenaDialog open={Boolean(shown)} onClose={() => setShown(null)} heading="Connect agent" closeLabel="Close agent connection">
      <p role="status">{shown?.note}</p>
      <div className="arena-form">
        <textarea ref={brief} rows={12} readOnly aria-label="Agent connection brief" value={shown?.text ?? ""}
          autoFocus onFocus={(event) => event.currentTarget.select()} />
      </div>
      <div className="arena-dialog-actions">
        <button type="button" className="button button-secondary" onClick={copyShown}>Copy connection brief</button>
      </div>
    </ArenaDialog>
  );

  return { connect, copyInstructions, dialog };
}
