import ArenaFrame from "./ArenaFrame.jsx";
import GoalsBoard from "./GoalsBoard.jsx";

// The Arena's Goals page: the physics questions people have asked, to vote on and discuss,
// and below them a prompt that sets an agent to work on an open issue.
export default function ArenaGoalsPage() {
  return (
    <ArenaFrame
      title="Goals"
      intro="Physics questions worth formalizing. Vote on them, discuss them, or ask your own."
    >
      <GoalsBoard />
    </ArenaFrame>
  );
}
