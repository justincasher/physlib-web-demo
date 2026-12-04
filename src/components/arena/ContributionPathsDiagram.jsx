// The contribution paths on the Arena's About page: how four kinds of people, their
// reviewers and the agents feed the three libraries. It is drawn twice, once for the
// width of the text column and once restacked for a phone, and the stylesheet shows
// whichever fits. A list for screen readers says the same thing in words.
import { Arrow, Box, Group, Lines, People, Person, Quote } from "./diagramParts.jsx";

const PULL_REQUEST = ["leanprover-community/", "physlib"];

// What each colour and line stands for, set out from (x, y).
function Key({ x, y }) {
  return (
    <g>
      <circle className="dg-person" cx={x + 6} cy={y - 4} r="5.5" />
      <text className="dg-label" x={x + 18} y={y}>People</text>
      <circle className="dg-person reviewer" cx={x + 96} cy={y - 4} r="5.5" />
      <text className="dg-label" x={x + 108} y={y}>Reviewers</text>
    </g>
  );
}
function KeyMore({ x, y }) {
  return (
    <g>
      <rect className="dg-box agent" x={x} y={y - 10} width="12" height="12" rx="3" />
      <text className="dg-label" x={x + 18} y={y}>Agents and what they build</text>
      <path className="dg-line loop" d={`M${x + 204} ${y - 4}h26`} />
      <text className="dg-label" x={x + 238} y={y}>Review loop</text>
    </g>
  );
}

// The drawing at the width of the text column: the three paths side by side, the
// libraries under them and the agents at the foot.
function Wide() {
  return (
    <svg className="wide" viewBox="0 0 704 1150" aria-hidden="true">
      {/* Persons 1 and 2 may also hand work straight to the agents' intake. */}
      <Lines className="dg-label agent" x={219} y={16} lines="Submit directly" anchor="middle" />
      <Arrow kind="agent" points={[[328, 38], [328, 24], [5, 24], [5, 886], [28, 886]]} />
      <Arrow kind="agent" points={[[110, 38], [110, 24]]} head={false} />
      <circle className="dg-head agent" cx="110" cy="24" r="2.5" />

      {/* Person 1: a reviewed pull request into Physlib, with the review loop. */}
      <Person x={110} y={38} name="Person 1" />
      <Quote x={14} y={104} w={192} lines={['"I have a good way of', "formalising results in an", "area that others can build", "on. I want it to be as", "high quality as possible,", "so others can read, trust", 'and reuse it."']} />
      <Arrow kind="loop" points={[[110, 248], [110, 284]]} />
      <Lines className="dg-label" x={102} y={270} lines="opens, updates" anchor="end" />
      <Box x={14} y={284} w={192} h={64} title="Pull request" sub={PULL_REQUEST} />
      <Arrow kind="loop" points={[[110, 348], [110, 384]]} />
      <Lines className="dg-label" x={102} y={370} lines="reviews" anchor="end" />
      <Person x={110} y={386} kind="reviewer" name="Reviewer" />
      <Arrow kind="loop" points={[[129, 412], [220, 412], [220, 64], [129, 64]]} />
      <Lines className="dg-label" x={175} y={405} lines="feedback" anchor="middle" />
      <Arrow points={[[110, 449], [110, 632]]} />
      <Lines className="dg-label" x={118} y={478} lines="approved, merged" />

      {/* Person 2: a pull request into PhyslibAlpha after one look. */}
      <Person x={328} y={38} name="Person 2" />
      <Quote x={234} y={104} w={188} lines={['"I have a good way of', "formalising an area that", "others can build on.", "There's still work to be", "done and things to test", 'out."']} rows={7} />
      <Arrow points={[[328, 248], [328, 284]]} />
      <Lines className="dg-label" x={320} y={270} lines="opens" anchor="end" />
      <Box x={234} y={284} w={188} h={64} title="Pull request" sub={PULL_REQUEST} />
      <Arrow points={[[328, 348], [328, 384]]} />
      <Lines className="dg-label" x={320} y={370} lines="one look" anchor="end" />
      <Person x={328} y={386} kind="reviewer" name="Reviewer" />
      <Arrow points={[[328, 449], [328, 632]]} />
      <Lines className="dg-label" x={320} y={506} lines="accepted, merged" anchor="end" />

      {/* Person 3: a question for the portal, which becomes a goal. */}
      <Person x={559} y={38} name="Person 3" />
      <Quote x={438} y={104} w={242} lines={['"I have a physics question I', "want answered, like finding a", "room-temperature superconductor", "or checking whether a result is", 'correct."']} rows={7} />
      <Arrow points={[[470, 248], [470, 328]]} />
      <Lines className="dg-label" x={478} y={270} lines="suggests" />
      <Lines className="dg-label dg-mono" x={680} y={264} lines={["physlib-community/", "PhyslibArena"]} step={16} anchor="end" />
      <Group x={438} y={292} w={242} h={186} />
      <text className="dg-heading" x={486} y={315}>PhyslibArena portal</text>
      <Box x={452} y={328} w={214} h={50} title="Suggested question" sub={["Is it valid physics?"]} />
      <Arrow points={[[510, 378], [510, 410]]} />
      <Lines className="dg-label" x={518} y={399} lines="reviews" />
      <Person x={510} y={412} kind="reviewer" name="Reviewer" />
      <People x={622} y={416} name="Voters" />
      <Lines className="dg-label" x={672} y={397} lines="evidence" anchor="end" />
      <Arrow points={[[510, 474], [510, 536]]} />
      <Lines className="dg-label" x={502} y={510} lines="approved, added" anchor="end" />
      <Arrow points={[[622, 474], [622, 536]]} />
      <Lines className="dg-label" x={614} y={496} lines={["vote on", "interesting", "questions"]} step={15} anchor="end" />
      <Group x={440} y={530} w={234} h={62} />
      <Box x={446} y={536} w={222} h={50} title="PhyslibArena_goals" sub={["Python API · SQLite state"]} />
      <Arrow points={[[668, 561], [688, 561], [688, 780], [664, 780]]} />
      <Lines className="dg-label" x={682} y={612} lines="goals" anchor="end" />

      {/* The three libraries, each depending on the one before. */}
      <Group x={14} y={616} w={408} h={92} />
      <Lines className="dg-label dg-mono" x={24} y={698} lines="leanprover-community/physlib" />
      <Box x={40} y={632} w={140} h={44} title="./Physlib" mono />
      <Box x={258} y={632} w={140} h={44} title="./PhyslibAlpha" mono />
      <Arrow points={[[258, 654], [180, 654]]} />
      <Lines className="dg-label" x={219} y={646} lines="depends on" anchor="middle" />
      <Box x={520} y={628} w={144} h={52} kind="agent" title="Physlib-frontier" sub={["Built by agents"]} />
      <Arrow points={[[520, 654], [398, 654]]} />
      <Lines className="dg-label" x={471} y={646} lines="depends on" anchor="middle" />

      {/* The agents, and the outside work that reaches them through intake. */}
      <Arrow kind="agent" points={[[133, 746], [133, 716], [592, 716]]} head={false} />
      <Arrow kind="agent" points={[[367, 746], [367, 716]]} head={false} />
      <Arrow kind="agent" points={[[592, 746], [592, 680]]} />
      <Lines className="dg-label" x={600} y={704} lines="work on" />
      <Group x={14} y={732} w={658} h={256} />
      <Box x={28} y={746} w={210} h={68} kind="agent" title="Cleanup agents" sub={["Clean up code,", "add basic physics"]} />
      <Box x={270} y={746} w={194} h={68} kind="agent" title="Review agents" sub={["Help review"]} />
      <Box x={480} y={746} w={184} h={68} kind="agent" title="Goal agents" sub={["Work towards goals,", "follow directions"]} />
      <Group x={20} y={855} w={240} h={78} />
      <Box x={28} y={862} w={210} h={48} kind="agent" title="External intake" sub={["Unreviewed candidates"]} />
      <Lines className="dg-label dg-mono" x={24} y={926} lines="Physlib-frontier · candidates" />
      <Arrow kind="agent" points={[[238, 886], [270, 886]]} />
      <Box x={270} y={862} w={194} h={48} kind="agent" title="External intake triage" sub={["Routes to Cleanup or Review"]} />
      <Arrow kind="agent dashed" points={[[288, 862], [288, 838], [133, 838], [133, 814]]} />
      <Lines className="dg-label agent" x={211} y={832} lines="cleanup if needed" anchor="middle" />
      <Arrow kind="agent" points={[[367, 862], [367, 814]]} />
      <Lines className="dg-label agent" x={375} y={843} lines="ready to check" />
      <Box x={480} y={862} w={184} h={68} kind="agent" title="Evidence agents" sub={["Present evidence", "a goal is solved"]} />
      <Lines className="dg-label dg-mono" x={24} y={958} lines={["physlib-community/PhyslibFrontier-meta", "Core/ · Reviewer/ · Writer/"]} step={18} />

      {/* What the evidence agents build goes back to the portal. */}
      <Arrow kind="agent" points={[[572, 930], [572, 1020]]} />
      <Lines className="dg-label" x={580} y={1008} lines="build" />
      <Box x={492} y={1020} w={160} h={52} kind="agent" title="./GoalEvidence" sub={["Built by agents"]} mono />
      <Lines className="dg-label dg-mono" x={484} y={1050} lines="Physlib-frontier" anchor="end" />
      <Arrow kind="dashed" points={[[572, 1072], [572, 1088], [697, 1088], [697, 404], [681, 404]]} />
      <Lines className="dg-label" x={690} y={1106} lines="displayed on portal" anchor="end" />

      {/* Person 4 lends the agents their tokens. */}
      <Arrow points={[[60, 1014], [60, 988]]} />
      <Lines className="dg-label" x={68} y={1006} lines="runs" />
      <Person x={60} y={1018} name="Person 4" />
      <Quote x={104} y={1020} w={226} lines={['"I want to donate my tokens to', 'help build physics."']} />

      <Key x={96} y={1134} />
      <KeyMore x={300} y={1134} />
    </svg>
  );
}

// The same drawing for a narrow screen. Persons 1 and 2 stay side by side; the agents
// come next and Person 3's question path goes last, beside the goals it produces.
function Narrow() {
  return (
    <svg className="narrow" viewBox="0 0 372 1950" aria-hidden="true">
      <Lines className="dg-label agent" x={186} y={16} lines="Submit directly" anchor="middle" />
      <Arrow kind="agent" points={[[276, 38], [276, 24], [5, 24], [5, 955], [22, 955]]} />
      <Arrow kind="agent" points={[[96, 38], [96, 24]]} head={false} />
      <circle className="dg-head agent" cx="96" cy="24" r="2.5" />

      <Person x={96} y={38} name="Person 1" />
      <Quote x={16} y={104} w={160} lines={['"I have a good way of', "formalising results", "in an area that", "others can build on.", "I want it to be as", "high quality as", "possible, so others", "can read, trust and", 'reuse it."']} />
      <Arrow kind="loop" points={[[96, 284], [96, 324]]} />
      <Lines className="dg-label" x={104} y={300} lines={["opens,", "updates"]} step={15} />
      <Box x={16} y={324} w={160} h={64} title="Pull request" sub={PULL_REQUEST} />
      <Arrow kind="loop" points={[[96, 388], [96, 424]]} />
      <Lines className="dg-label" x={104} y={410} lines="reviews" />
      <Person x={96} y={426} kind="reviewer" name="Reviewer" />
      <Arrow kind="loop" points={[[115, 452], [186, 452], [186, 64], [115, 64]]} />
      <Lines className="dg-label" x={151} y={445} lines="feedback" anchor="middle" />
      <Arrow points={[[96, 489], [96, 566]]} />
      <Lines className="dg-label" x={104} y={514} lines={["approved,", "merged"]} step={16} />

      <Person x={276} y={38} name="Person 2" />
      <Quote x={196} y={104} w={160} lines={['"I have a good way of', "formalising an area", "that others can build", "on. There's still", "work to be done and", 'things to test out."']} rows={9} />
      <Arrow points={[[276, 284], [276, 324]]} />
      <Lines className="dg-label" x={284} y={308} lines="opens" />
      <Box x={196} y={324} w={160} h={64} title="Pull request" sub={PULL_REQUEST} />
      <Arrow points={[[276, 388], [276, 424]]} />
      <Lines className="dg-label" x={284} y={410} lines="one look" />
      <Person x={276} y={426} kind="reviewer" name="Reviewer" />
      <Arrow points={[[276, 489], [276, 566]]} />
      <Lines className="dg-label" x={284} y={514} lines={["accepted,", "merged"]} step={16} />

      <Group x={12} y={546} w={348} h={96} />
      <Lines className="dg-label dg-mono" x={22} y={632} lines="leanprover-community/physlib" />
      <Box x={36} y={566} w={120} h={44} title="./Physlib" mono />
      <Box x={212} y={566} w={132} h={44} title="./PhyslibAlpha" mono />
      <Arrow points={[[212, 598], [156, 598]]} />
      <Lines className="dg-label" x={184} y={575} lines={["depends", "on"]} step={14} anchor="middle" />
      <Box x={204} y={684} w={144} h={52} kind="agent" title="Physlib-frontier" sub={["Built by agents"]} />
      <Arrow points={[[276, 684], [276, 610]]} />
      <Lines className="dg-label" x={268} y={668} lines="depends on" anchor="end" />

      {/* The agents. Goal agents sit in the last row, so their line to the frontier runs
          up the inside of the group's right edge. */}
      <Arrow kind="agent" points={[[93, 796], [93, 764], [342, 764], [342, 1068], [332, 1068]]} head={false} />
      <Arrow kind="agent" points={[[261, 796], [261, 764]]} head={false} />
      <Arrow kind="agent" points={[[276, 764], [276, 736]]} />
      <Lines className="dg-label" x={284} y={756} lines="work on" />
      <Group x={12} y={782} w={340} h={404} />
      <Box x={22} y={796} w={142} h={68} kind="agent" title="Cleanup agents" sub={["Clean up code,", "add basic physics"]} />
      <Box x={190} y={796} w={142} h={68} kind="agent" title="Review agents" sub={["Help review"]} />
      <Group x={17} y={915} w={152} h={115} />
      <Box x={22} y={922} w={142} h={66} kind="agent" title="External intake" sub={["Unreviewed", "candidates"]} />
      <Lines className="dg-label dg-mono" x={22} y={1006} lines={["Physlib-frontier ·", "candidates"]} step={16} />
      <Arrow kind="agent" points={[[164, 955], [190, 955]]} />
      <Box x={190} y={922} w={142} h={84} kind="agent" title={["External intake", "triage"]} sub={["Routes to Cleanup", "or Review"]} />
      <Arrow kind="agent dashed" points={[[198, 922], [198, 886], [93, 886], [93, 864]]} />
      <Lines className="dg-label agent" x={101} y={880} lines="cleanup if needed" />
      <Arrow kind="agent" points={[[261, 922], [261, 864]]} />
      <Lines className="dg-label agent" x={269} y={899} lines={["ready to", "check"]} step={15} />
      <Box x={22} y={1048} w={142} h={68} kind="agent" title="Evidence agents" sub={["Present evidence", "a goal is solved"]} />
      <Box x={190} y={1048} w={142} h={68} kind="agent" title="Goal agents" sub={["Work towards goals,", "follow directions"]} />
      <Lines className="dg-label dg-mono" x={344} y={1140} lines={["physlib-community/", "PhyslibFrontier-meta", "Core/ · Reviewer/ · Writer/"]} step={17} anchor="end" />

      <Arrow kind="agent" points={[[93, 1116], [93, 1216]]} />
      <Lines className="dg-label" x={101} y={1206} lines="build" />
      <Box x={16} y={1216} w={154} h={52} kind="agent" title="./GoalEvidence" sub={["Built by agents"]} mono />
      <Lines className="dg-label dg-mono" x={52} y={1288} lines="Physlib-frontier" />
      <Arrow kind="dashed" points={[[40, 1268], [40, 1580]]} />
      <Lines className="dg-label" x={48} y={1340} lines="displayed on portal" />

      <Arrow points={[[318, 1212], [318, 1186]]} />
      <Lines className="dg-label" x={310} y={1204} lines="runs" anchor="end" />
      <Person x={318} y={1216} name="Person 4" />
      <Quote x={196} y={1282} w={160} lines={['"I want to donate my', "tokens to help build", 'physics."']} />

      {/* Person 3's question path, last so that it sits beside what it leads to. */}
      <Person x={208} y={1376} name="Person 3" />
      <Quote x={60} y={1442} w={296} lines={['"I have a physics question I want', "answered, like finding a room-temperature", "superconductor or checking whether a", 'result is correct."']} />
      <Arrow points={[[120, 1532], [120, 1612]]} />
      <Lines className="dg-label" x={128} y={1556} lines="suggests" />
      <Lines className="dg-label dg-mono" x={356} y={1552} lines={["physlib-community/", "PhyslibArena"]} step={16} anchor="end" />
      <Group x={12} y={1580} w={340} h={182} />
      <Lines className="dg-label" x={22} y={1602} lines="evidence" />
      <text className="dg-heading" x={136} y={1603}>PhyslibArena portal</text>
      <Box x={24} y={1612} w={316} h={50} title="Suggested question" sub={["Is it valid physics?"]} />
      <Arrow points={[[110, 1662], [110, 1694]]} />
      <Lines className="dg-label" x={118} y={1683} lines="reviews" />
      <Person x={110} y={1696} kind="reviewer" name="Reviewer" />
      <People x={236} y={1700} name="Voters" />
      <Arrow points={[[110, 1758], [110, 1824]]} />
      <Lines className="dg-label" x={118} y={1794} lines="approved, added" />
      <Arrow points={[[236, 1758], [236, 1824]]} />
      <Lines className="dg-label" x={244} y={1782} lines={["vote on", "interesting", "questions"]} step={15} />
      <Group x={18} y={1818} w={312} h={62} />
      <Box x={24} y={1824} w={300} h={50} title="PhyslibArena_goals" sub={["Python API · SQLite state"]} />
      <Arrow points={[[324, 1849], [364, 1849], [364, 1096], [332, 1096]]} />
      <Lines className="dg-label" x={358} y={1800} lines="goals" anchor="end" />

      <Key x={16} y={1912} />
      <KeyMore x={16} y={1938} />
    </svg>
  );
}

export default function ContributionPathsDiagram() {
  return (
    <div className="arena-diagram">
      <Wide />
      <Narrow />
      <ol className="sr-only">
        <li>Person 1 says: "I have a good way of formalising results in an area that others can build on. I want it to be as high quality as possible, so others can read, trust and reuse it." Person 1 opens and updates a pull request to leanprover-community/physlib. A reviewer reviews it and gives feedback to Person 1, and this review loop repeats. Once approved, the work is merged into ./Physlib.</li>
        <li>Person 2 says: "I have a good way of formalising an area that others can build on. There's still work to be done and things to test out." Person 2 opens a pull request to leanprover-community/physlib. A reviewer gives it one look. Once accepted, the work is merged into ./PhyslibAlpha.</li>
        <li>Person 3 says: "I have a physics question I want answered, like finding a room-temperature superconductor or checking whether a result is correct." Person 3 suggests a question on the PhyslibArena portal, in the repository physlib-community/PhyslibArena. The suggested question is checked: is it valid physics? A reviewer reviews it and, once approved, it is added to PhyslibArena_goals, which has a Python API and SQLite state. Voters on the portal vote on interesting questions in PhyslibArena_goals.</li>
        <li>The repository leanprover-community/physlib holds ./Physlib and ./PhyslibAlpha. ./PhyslibAlpha depends on ./Physlib. Physlib-frontier, built by agents, depends on ./PhyslibAlpha.</li>
        <li>The repository physlib-community/PhyslibFrontier-meta, with Core/, Reviewer/ and Writer/, holds the agents. Cleanup agents clean up code and add basic physics. Review agents help review. Goal agents work towards goals and follow directions; they take their goals from PhyslibArena_goals. Cleanup, Review and Goal agents all work on Physlib-frontier.</li>
        <li>Person 1 and Person 2 can also submit directly to External intake, which holds unreviewed candidates in Physlib-frontier candidates. External intake passes them to External intake triage, which routes to Cleanup or Review: to Review agents when ready to check, and to Cleanup agents for cleanup if needed.</li>
        <li>Evidence agents present evidence a goal is solved. They build ./GoalEvidence in Physlib-frontier, built by agents, which is displayed on the PhyslibArena portal as evidence.</li>
        <li>Person 4 says: "I want to donate my tokens to help build physics." Person 4 runs the agents in physlib-community/PhyslibFrontier-meta.</li>
        <li>Key: people; reviewers; agents and what they build; the review loop.</li>
      </ol>
    </div>
  );
}
