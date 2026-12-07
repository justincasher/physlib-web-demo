// Comparing two versions of a text: line by line, then word by word within a line that
// was reworded.

// A line of a page as it is compared: spaces evened out, and marks that are not wording
// left out. An arrow after a link goes, and a line with no letters that is only a few
// characters long (a step's number, a dash, a bullet) is dropped altogether ("").
export function cleanLine(text) {
  const line = text.replace(/\s+/g, " ").trim().replace(/\s*[→↗]+$/, "");
  return /\p{L}/u.test(line) || line.length > 3 ? line : "";
}

// The longest run of items the two lists share, in order, as pairs of positions.
function common(a, b) {
  const rows = a.length + 1, cols = b.length + 1;
  const length = new Uint32Array(rows * cols);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      length[i * cols + j] = a[i] === b[j] ? length[(i + 1) * cols + j + 1] + 1 : Math.max(length[(i + 1) * cols + j], length[i * cols + j + 1]);
    }
  }
  const pairs = [];
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) pairs.push([i++, j++]);
    else if (length[(i + 1) * cols + j] >= length[i * cols + j + 1]) i++;
    else j++;
  }
  return pairs;
}

// The steps from one list to the other: [{ kind: "same" | "removed" | "added", items }].
function steps(a, b) {
  const out = [];
  const push = (kind, items) => { if (items.length) out.push({ kind, items }); };
  let i = 0, j = 0;
  for (const [x, y] of [...common(a, b), [a.length, b.length]]) {
    push("removed", a.slice(i, x));
    push("added", b.slice(j, y));
    if (x < a.length) {
      const last = out[out.length - 1];
      if (last?.kind === "same") last.items.push(a[x]);
      else out.push({ kind: "same", items: [a[x]] });
    }
    i = x + 1; j = y + 1;
  }
  return out;
}

const words = (text) => text.split(" ");

// How alike two lines are, from 0 to 1, by the words they share.
function likeness(a, b) {
  const x = words(a.toLowerCase()), y = words(b.toLowerCase());
  return (2 * common(x, y).length) / (x.length + y.length);
}

// A reworded line, as runs of words: [{ kind, text }].
export function diffWords(before, after) {
  return steps(words(before), words(after)).map(({ kind, items }) => ({ kind, text: items.join(" ") }));
}

// The lines of a page before and after, as a list of
//   { kind: "same" | "removed" | "added", text }
//   { kind: "changed", text, parts }   a line reworded; `parts` is its diffWords
// A removed line whose exact text is added elsewhere on the page (or the reverse) also
// has `moved: true`.
export function diffLines(before, after) {
  const out = [];
  const list = steps(before, after);
  for (let s = 0; s < list.length; s++) {
    const step = list[s], next = list[s + 1];
    if (step.kind === "removed" && next?.kind === "added") {
      // Pair each removed line with the added line most like it, in order.
      const added = [...next.items];
      let from = 0;
      for (const line of step.items) {
        let best = -1, score = 0.5;
        for (let k = from; k < added.length; k++) {
          const value = likeness(line, added[k]);
          if (value > score) { best = k; score = value; }
        }
        if (best < 0) { out.push({ kind: "removed", text: line }); continue; }
        for (let k = from; k < best; k++) out.push({ kind: "added", text: added[k] });
        out.push({ kind: "changed", text: added[best], parts: diffWords(line, added[best]) });
        from = best + 1;
      }
      for (let k = from; k < added.length; k++) out.push({ kind: "added", text: added[k] });
      s++;
    } else {
      for (const text of step.items) out.push({ kind: step.kind, text });
    }
  }
  const texts = (kind) => new Set(out.filter((line) => line.kind === kind).map((line) => line.text));
  const removed = texts("removed"), added = texts("added");
  for (const line of out) {
    if ((line.kind === "removed" && added.has(line.text)) || (line.kind === "added" && removed.has(line.text))) line.moved = true;
  }
  return out;
}
