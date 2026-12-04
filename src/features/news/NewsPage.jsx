import { useEffect } from "react";
import { to } from "../../site/site.js";

// Keep old bookmarks working after merging the news feed into monthly updates.
export default function NewsPage() {
  const destination = to("/monthly-updates?month=2025-08#project-notes");
  useEffect(() => { window.location.replace(destination); }, [destination]);
  return <p><a href={destination}>View past project updates</a></p>;
}
