import PageShell from "../components/PageShell.jsx";
import ButtonIcon from "../components/ButtonIcon.jsx";
import "../styles/pages/getting-started.css";

const external = { target: "_blank", rel: "noopener noreferrer" };

// Places elsewhere to learn Lean. To add one, add a line to `resources` below.
export default function UsefulResourcesPage() {
  return (
    <PageShell title="Useful Resources" intro="Courses and talks for learning Lean.">
      <ul className="resource-list">
        {resources.map((resource, i) => (
          <li key={resource.href}>
            <a href={resource.href} {...external}>
              <span>{i + 1}.</span>
              <span>{resource.label}</span>
              <ButtonIcon name="external" />
            </a>
          </li>
        ))}
      </ul>
    </PageShell>
  );
}

const resources = [
  {
    label: "The Natural Numbers Game — Kevin Buzzard",
    href: "https://adam.math.hhu.de",
  },
  {
    label: "Lean for Scientists and Engineers — Tyler Josephson",
    href: "https://www.youtube.com/watch?v=s9Dyiu4S4vA",
  },
];
