import PageShell from "../components/PageShell.jsx";
import { Prose } from "../components/prose.jsx";

export default function NotFoundPage() {
  return (
    <PageShell title="Page not found" intro="There is nothing at this address.">
      <Prose>
        <p><a href="/">Go to the home page</a></p>
      </Prose>
    </PageShell>
  );
}
