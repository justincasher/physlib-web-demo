import { useEffect } from "react";
import PageShell from "../../site/PageShell.jsx";
import { Prose } from "../../ui/prose.jsx";
import { to } from "../../site/site.js";
import { apiTrackerDestination } from "./apiMaps.js";

// /api-tracker is the Globe on physlib.io, with the API Map reader opening over it for
// a link to a map. Here the reader lives on /api-maps, so links to a map are sent there
// and everything else is sent to the Globe.
export default function ApiTrackerPage() {
  const destination = to(apiTrackerDestination(location.search, location.hash));
  const toMaps = destination.includes("/api-maps");
  useEffect(() => location.replace(destination), [destination]);
  return (
    <PageShell title={toMaps ? "API Maps" : "The Physlib Globe"}>
      <Prose>
        <p><a href={destination}>{toMaps ? "API Maps" : "The Physlib Globe"}</a></p>
      </Prose>
    </PageShell>
  );
}
