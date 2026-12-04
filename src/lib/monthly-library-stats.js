// Count report declarations by their recorded library and top-level subject.
// Keep historical roots (e.g. PhysLean) rather than assigning modern review levels.
export function monthlyLibraryStats(files) {
  const libraries = new Map();
  for (const file of files) {
    const [library, subject] = file.filename.split('/');
    if (!file.entries.length) continue;
    if (!libraries.has(library)) libraries.set(library, { name: library, total: 0, areas: {}, kinds: {} });
    const group = libraries.get(library);
    const area = subject && !subject.endsWith('.lean') ? subject : 'Other';
    for (const entry of file.entries) {
      group.total++;
      group.areas[area] = (group.areas[area] ?? 0) + 1;
      group.kinds[entry.kind] = (group.kinds[entry.kind] ?? 0) + 1;
    }
  }
  return [...libraries.values()].map((group) => ({
    ...group,
    areas: Object.entries(group.areas).sort((a, b) => b[1] - a[1]),
    kinds: Object.entries(group.kinds).sort((a, b) => b[1] - a[1]),
  }));
}
