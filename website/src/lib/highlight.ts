/** Tiny regex-based syntax highlighter for the reader's code blocks.
 * Escapes HTML first, then wraps comments, strings, keywords, and numbers
 * in span classes. Deterministic and dependency-free on purpose. */

const KEYWORDS: Record<string, string[]> = {
  python: ["def", "class", "return", "import", "from", "if", "elif", "else", "for", "while",
    "try", "except", "finally", "raise", "with", "as", "in", "not", "and", "or", "None",
    "True", "False", "yield", "async", "await", "lambda", "pass", "match", "case", "self"],
  ts: ["import", "from", "export", "const", "let", "var", "function", "return", "if", "else",
    "for", "while", "try", "catch", "finally", "throw", "async", "await", "interface", "type",
    "class", "extends", "implements", "new", "this", "readonly", "as", "in", "of", "null",
    "undefined", "true", "false", "void", "never", "Promise"],
  bash: ["cd", "mkdir", "pip", "npm", "git", "curl", "source", "export", "echo", "python",
    "node", "sudo", "apt", "docker", "grep", "kill", "lsof"],
  json: [],
  html: [],
  dockerfile: ["FROM", "RUN", "COPY", "WORKDIR", "ENV", "USER", "EXPOSE", "CMD", "AS"],
  text: [],
};

export function highlight(code: string, lang: string): string {
  const esc = code
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const keywords = KEYWORDS[lang] ?? KEYWORDS.ts;

  // token stream: comments and strings win over keywords
  const pattern =
    /(&quot;|")(?:[^"\\]|\\.|&quot;)*\1|'''(?:[^']|'(?!''))*'''|"""(?:[^"]|"(?!""))*"""|#[^\n]*|\/\/[^\n]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b/g;

  let out = "";
  let last = 0;
  for (const m of esc.matchAll(pattern)) {
    const start = m.index ?? 0;
    out += esc.slice(last, start);
    const tok = m[0];
    if (tok.startsWith("#") && (lang === "python" || lang === "bash" || lang === "dockerfile")) {
      out += `<span class="tok-c">${tok}</span>`;
    } else if (tok.startsWith("//")) {
      out += `<span class="tok-c">${tok}</span>`;
    } else if (tok.startsWith('"') || tok.startsWith("&quot;") || tok.startsWith("'") || tok.startsWith('"""')) {
      out += `<span class="tok-s">${tok}</span>`;
    } else if (/^\d/.test(tok)) {
      out += `<span class="tok-n">${tok}</span>`;
    } else if (keywords.includes(tok)) {
      out += `<span class="tok-k">${tok}</span>`;
    } else {
      out += tok;
    }
    last = start + tok.length;
  }
  out += esc.slice(last);
  return out;
}

/** Inline `code` and **bold** for prose paragraphs. */
export function inlineMarkdown(text: string): string {
  const esc = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return esc
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code class=\"inline\">$1</code>");
}
