// Reading public/data/declarations.json. The file is 1.8 MB, so only the Globe
// page fetches it whole; everywhere else wants a figure out of it, and that is
// what summarize gives. The Vite plugin in vite.config.js calls this at build
// time and hands the result to the page as a few numbers.

// How much of the library the snapshot holds.
//   declarations  every declaration in every file
//   files         the files that hold at least one
//
// The two are not the same count: the snapshot lists some Lean files that hold
// no declarations of their own (Physlib.lean is one, being only imports), and
// saying "29,008 declarations across N files" is only true of the files that
// actually carry them.
export function summarize(data) {
  const lists = Object.values(data.files);
  let declarations = 0;
  let files = 0;
  for (const list of lists) {
    declarations += list.length;
    if (list.length > 0) files += 1;
  }
  return { declarations, files, listed: lists.length, revision: data.revision };
}

// Find one declaration by its full name, so a figure that cites a file and line
// can be checked against the snapshot rather than trusted.
export function findDeclaration(data, fullName) {
  for (const [file, list] of Object.entries(data.files)) {
    for (const [name, kind, line] of list) {
      if (name === fullName) return { name, kind, file, line };
    }
  }
  return null;
}
