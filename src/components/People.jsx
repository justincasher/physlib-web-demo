import { useLayoutEffect, useRef, useState } from "react";
import { fitPeople } from "../lib/fitPeople.js";

const MOST = 40;

// The contributors to a part of the library: as many as fit in two rows, then how
// many more there are. `people` is sorted, most involved first.
export default function People({ people }) {
  const list = useRef(null), ruler = useRef(null);
  const [count, setCount] = useState(0);
  const candidates = people.slice(0, MOST);

  // Every candidate is laid out once, unseen, to learn its width; then as many as fit are shown.
  useLayoutEffect(() => {
    const measure = () => {
      const items = [...ruler.current.children];
      const note = items.pop().offsetWidth;
      const gap = parseFloat(getComputedStyle(list.current).columnGap) || 0;
      const fits = fitPeople(items.map((item) => item.offsetWidth), list.current.clientWidth, gap, note);
      // If some of the candidates did not fit, or there were more people than candidates, the note is shown.
      setCount(fits);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list.current);
    return () => observer.disconnect();
  }, [people]);

  const name = (person) => person.login || person.name;
  return (
    <div className="people">
      <ul className="globe-people" ref={list}>
        {candidates.slice(0, count).map((person) => (
          <li key={name(person)}>
            {person.login ? (
              <a href={`https://github.com/${person.login}`} target="_blank" rel="noopener noreferrer">
                <img src={`https://avatars.githubusercontent.com/${person.login}?s=48`} alt="" width="24" height="24" />
                {person.login}
              </a>
            ) : (
              <span>{person.name}</span>
            )}
          </li>
        ))}
        {people.length > count && count > 0 && <li className="globe-people-more">and {people.length - count} more</li>}
      </ul>
      <ul className="globe-people people-ruler" ref={ruler} aria-hidden="true">
        {candidates.map((person) => (
          <li key={name(person)}>
            <span>{person.login && <span className="people-avatar" />}{name(person)}</span>
          </li>
        ))}
        <li className="globe-people-more">and {people.length} more</li>
      </ul>
    </div>
  );
}
