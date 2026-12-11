// GET /api-guide: apiguide.md (project root) rendered as a web page.
// Re-rendered only when the file changes, so edits show up without a restart.
const express = require("express");
const fs = require("fs");
const path = require("path");
const { marked } = require("marked");

const GUIDE_FILE = path.resolve(__dirname, "../../apiguide.md");
const router = express.Router();

// Heading ids so the table of contents can link to sections
const slug = (text) =>
  text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[`*_]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");

let cache = { mtimeMs: 0, html: "" };

function render() {
  const { mtimeMs } = fs.statSync(GUIDE_FILE);
  if (mtimeMs === cache.mtimeMs) return cache.html;

  const markdown = fs.readFileSync(GUIDE_FILE, "utf8");
  const toc = [];
  const renderer = new marked.Renderer();
  renderer.heading = function ({ tokens, depth }) {
    const text = this.parser.parseInline(tokens);
    const id = slug(text);
    if (depth === 2) toc.push({ id, text });
    return `<h${depth} id="${id}"><a class="anchor" href="#${id}">#</a>${text}</h${depth}>`;
  };
  const body = marked.parse(markdown, { renderer, gfm: true });
  const tocHtml = toc.map((t) => `<a href="#${t.id}">${t.text}</a>`).join("");

  // Function replacements: the guide contains "$" (shell examples), which a
  // plain replacement string would treat as special patterns
  const html = PAGE.replace("{{TOC}}", () => tocHtml).replace("{{BODY}}", () => body);

  cache = { mtimeMs, html };
  return html;
}

router.get("/", (req, res, next) => {
  try {
    res.set("Cache-Control", "no-cache");
    res.type("html").send(render());
  } catch (error) {
    if (error.code === "ENOENT") return res.status(404).send("apiguide.md not found");
    next(error);
  }
});

router.get("/raw", (req, res) => {
  res.type("text/markdown; charset=utf-8").sendFile(GUIDE_FILE);
});

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>API Guide · Fuel Conversion</title>
<style>
  :root {
    --bg: #f6f7f9; --panel: #fff; --text: #1d2330; --muted: #667085;
    --border: #e4e7ec; --code-bg: #f2f4f7; --accent: #2f6fed; --note-bg: #fff4e0; --note: #8a5300;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #0f1218; --panel: #171b23; --text: #e6e8ee; --muted: #98a2b3;
      --border: #2a303c; --code-bg: #0b0e13; --accent: #6b9bff; --note-bg: #3a2c14; --note: #f0c27a;
    }
  }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; scroll-padding-top: 16px; }
  body { margin: 0; background: var(--bg); color: var(--text);
    font: 15px/1.6 system-ui, -apple-system, "Segoe UI", "Noto Sans Thai", sans-serif; }
  .layout { display: grid; grid-template-columns: 240px minmax(0, 1fr); gap: 32px;
    max-width: 1200px; margin: 0 auto; padding: 24px 16px; }
  nav { position: sticky; top: 24px; align-self: start; max-height: calc(100vh - 48px); overflow: auto;
    display: flex; flex-direction: column; gap: 2px; font-size: 14px; }
  nav .title { font-weight: 700; margin-bottom: 8px; }
  nav a { color: var(--muted); text-decoration: none; padding: 4px 8px; border-radius: 6px; }
  nav a:hover { color: var(--text); background: var(--panel); }
  nav .links { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border); }
  main { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 8px 32px 32px; min-width: 0; }
  h1 { font-size: 28px; margin: 24px 0 8px; }
  h2 { font-size: 21px; margin: 40px 0 12px; padding-top: 16px; border-top: 1px solid var(--border); }
  h3 { font-size: 16px; margin: 28px 0 8px; }
  h1, h2, h3 { position: relative; }
  .anchor { position: absolute; left: -18px; color: var(--muted); text-decoration: none; opacity: 0; }
  h1:hover .anchor, h2:hover .anchor, h3:hover .anchor { opacity: 1; }
  a { color: var(--accent); }
  code { font: 13px/1.5 ui-monospace, Consolas, monospace; background: var(--code-bg);
    padding: 1px 5px; border-radius: 4px; border: 1px solid var(--border); }
  pre { background: var(--code-bg); border: 1px solid var(--border); border-radius: 8px;
    padding: 12px 14px; overflow: auto; }
  pre code { background: none; border: 0; padding: 0; }
  table { border-collapse: collapse; width: 100%; display: block; overflow-x: auto; margin: 12px 0; font-size: 14px; }
  th, td { border: 1px solid var(--border); padding: 6px 10px; text-align: left; vertical-align: top; }
  th { background: var(--code-bg); }
  blockquote { margin: 12px 0; padding: 8px 14px; background: var(--note-bg); color: var(--note);
    border-radius: 8px; border-left: 4px solid currentColor; }
  blockquote p { margin: 4px 0; }
  hr { border: 0; }
  @media (max-width: 800px) {
    .layout { grid-template-columns: 1fr; gap: 16px; }
    nav { position: static; max-height: none; flex-direction: row; flex-wrap: wrap; }
    nav .title, nav .links { width: 100%; }
    main { padding: 4px 16px 24px; }
    .anchor { display: none; }
  }
</style>
</head>
<body>
<div class="layout">
  <nav>
    <div class="title">API Guide</div>
    {{TOC}}
    <div class="links">
      <a href="/api-docs">Swagger UI →</a>
      <a href="/api-guide/raw">Markdown source</a>
    </div>
  </nav>
  <main>{{BODY}}</main>
</div>
</body>
</html>`;

module.exports = router;
