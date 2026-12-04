// The kinds of entry in the TODO list, and the text search of Find a Task.
//
// A TODO entry is an item of src/data/TODO.json's TODOItem (see src/lib/todo.js).
// A task is what src/lib/find-tasks.js builds: { title, detail, source, keywords, todoItem, ... }.

// `tone` picks the colour of the label: "neutral", "accent", "warning", "success" or "danger".
// `tagPrefix` is how the kind is written when a tag is copied.
export const itemTypes = {
  informalDef: { label: "Informal Definition", tone: "accent", tagPrefix: "informal_def" },
  informalLemma: { label: "Informal Lemma", tone: "warning", tagPrefix: "informal_lemma" },
  semiformal: { label: "Semiformal Result", tone: "accent", tagPrefix: "semiformal_result" },
  sorryful: { label: "Sorryful Result", tone: "danger", tagPrefix: "sorryful result" },
  todo: { label: "TODO Item", tone: "neutral", tagPrefix: "TODO" },
  githubIssue: { label: "GitHub Issue", tone: "success" },
};

export function getItemType(item) {
  if (item.isGitHubIssue) return "githubIssue";
  if (item.isInformalDef) return "informalDef";
  if (item.isInformalLemma) return "informalLemma";
  if (item.isSemiFormalResult) return "semiformal";
  if (item.isSorryfulResult) return "sorryful";
  return "todo";
}

// The tasks matching a search: every word has to appear somewhere in the task's title,
// detail, source, keywords or (for a Lean entry) the name of its kind.
export function filterTaskSearch(tasks, query) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return tasks;

  return tasks.filter((task) => {
    const kind = task.todoItem ? getItemType(task.todoItem) : null;
    const text = [task.title, task.detail, task.source, task.keywords, kind && itemTypes[kind].label]
      .join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
