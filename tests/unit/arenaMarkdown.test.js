import test from "node:test";
import assert from "node:assert/strict";
import { escapeHtml, issueMarkdown, issueBodyMarkdown, isPatch } from "../../src/lib/arenaMarkdown.js";

test("text is escaped before anything else", () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  assert.equal(issueMarkdown("<script>alert(1)</script>"), "<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>");
});

test("paragraphs, headings, quotes and lists are recognised", () => {
  assert.equal(issueMarkdown("One\n\nTwo"), "<p>One</p><p>Two</p>");
  assert.equal(issueMarkdown("## Title"), "<h4>Title</h4>");
  assert.equal(issueMarkdown("> quoted\n> text"), "<blockquote>quoted\ntext</blockquote>");
  assert.equal(issueMarkdown("- a\n- b"), "<ul><li>a</li><li>b</li></ul>");
  assert.equal(issueMarkdown("1. a\n2. b"), "<ol><li>a</li><li>b</li></ol>");
  assert.equal(issueMarkdown("---"), "");
});

test("code, bold and https links are set inline; other links are left as text", () => {
  assert.equal(issueMarkdown("Use `simp` **now**"), "<p>Use <code>simp</code> <strong>now</strong></p>");
  assert.equal(issueMarkdown("See [the docs](https://physlib.io/docs)."), '<p>See <a href="https://physlib.io/docs">the docs</a>.</p>');
  assert.equal(issueMarkdown("At https://physlib.io/a."), '<p>At <a href="https://physlib.io/a">https://physlib.io/a</a>.</p>');
  assert.equal(issueMarkdown("[x](javascript:alert(1))"), "<p>[x](javascript:alert(1))</p>");
});

test("a fenced block is shown as written", () => {
  assert.equal(issueMarkdown("Before\n\n```lean\ntheorem a : **b** := by\n  simp\n```\n\nAfter"), "<p>Before</p><pre>theorem a : **b** := by\n  simp</pre><p>After</p>");
});

test("the markers around the agent prompt are not shown", () => {
  assert.equal(issueBodyMarkdown("<!-- physlib-arena-prompt -->\nDo this.\n<!-- /physlib-arena-prompt -->\n\nRest"), "<p>Do this.</p><p>Rest</p>");
});

test("a patch is told from whole text", () => {
  assert.ok(isPatch("@@ -1 +1 @@\n-a\n+b"));
  assert.ok(isPatch("--- a/x\n+++ b/x\n"));
  assert.ok(!isPatch("Just the text of the issue."));
});
