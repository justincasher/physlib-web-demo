// The small part of Markdown that GitHub issues and comments are shown with in the
// Arena: paragraphs, headings, lists, quotes, code, bold, and https links. Everything
// else is shown as written. The text is escaped first, so the result is safe to insert.

const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => entities[character]);

function inline(value) {
  const tokens = /(`([^`\n]+)`)|(\*\*([^*\n]+)\*\*)|\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)|(https:\/\/[^\s<>]+[^\s<>.,!?:;)\]])/g;
  let result = "";
  let offset = 0;
  for (const match of value.matchAll(tokens)) {
    const [, , code, , bold, label, link, bare] = match;
    result += escapeHtml(value.slice(offset, match.index));
    if (code) result += `<code>${escapeHtml(code)}</code>`;
    else if (bold) result += `<strong>${escapeHtml(bold)}</strong>`;
    else result += `<a href="${escapeHtml(link ?? bare)}">${escapeHtml(label ?? bare)}</a>`;
    offset = match.index + match[0].length;
  }
  return result + escapeHtml(value.slice(offset));
}

export function issueMarkdown(markdown) {
  return markdown.replace(/\r\n/g, "\n").split(/(```[^\n]*\n[\s\S]*?```)/).map((block) => {
    if (block.startsWith("```")) return `<pre>${escapeHtml(block.slice(block.indexOf("\n") + 1, -3).trimEnd())}</pre>`;
    return block.trim().split(/\n\s*\n/).filter(Boolean).map((part) => {
      if (/^---+$/.test(part)) return "";
      if (/^#{1,6} /.test(part)) return `<h4>${inline(part.replace(/^#+ /, ""))}</h4>`;
      if (part.startsWith("> ")) return `<blockquote>${inline(part.replace(/^> /gm, ""))}</blockquote>`;
      const lines = part.split("\n");
      const bullets = /^\s*[-*+]\s+/;
      const numbered = /^\s*\d+\.\s+/;
      const marker = lines.every((line) => bullets.test(line)) ? bullets : lines.every((line) => numbered.test(line)) ? numbered : null;
      if (marker) {
        const tag = marker === bullets ? "ul" : "ol";
        return `<${tag}>${lines.map((line) => `<li>${inline(line.replace(marker, ""))}</li>`).join("")}</${tag}>`;
      }
      return `<p>${inline(part)}</p>`;
    }).join("");
  }).join("");
}

// An issue's own text, without the markers the Arena puts around the agent prompt in it.
export const issueBodyMarkdown = (text) => issueMarkdown(text.replace(/^<!-- \/?physlib-arena-prompt -->[ \t]*\r?$/gm, ""));

// GitHub gives an edit either as the whole text or as a patch; a patch is shown as code.
export const isPatch = (text) => /^(?:diff --git |--- [^\n]+\n\+\+\+ |@@ )/m.test(text);
