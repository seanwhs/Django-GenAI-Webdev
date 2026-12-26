import { describe, expect, it } from "vitest";
import { blockRigor, blockText, chapterWordCount, contentUrl } from "../src/lib/api";
import { highlight, inlineMarkdown } from "../src/lib/highlight";
import type { Block, Chapter } from "../src/lib/api";

describe("contentUrl", () => {
  it("joins BASE_URL without double slashes", () => {
    expect(contentUrl("quiz-bank.json")).toMatch(/content\/quiz-bank\.json$/);
    expect(contentUrl("/quiz-bank.json")).not.toMatch(/\/\//);
  });
});

describe("highlight", () => {
  it("escapes HTML before tokenizing", () => {
    const out = highlight('<img src="x">', "html");
    expect(out).toContain("&lt;img");
    expect(out).not.toContain("<img");
  });

  it("marks python keywords, strings, and comments", () => {
    const out = highlight('def f(): # note\n    return "ok"', "python");
    expect(out).toContain('tok-k">def');
    expect(out).toContain('tok-k">return');
    expect(out).toContain('tok-s">"ok"');
    expect(out).toContain("tok-c\"># note");
  });

  it("marks bash and json without crashing", () => {
    expect(highlight("pip install django # tooling", "bash")).toContain("tok-k");
    expect(highlight('{"a": 1}', "json")).toContain("tok-n");
  });
});

describe("inlineMarkdown", () => {
  it("bolds and inlines code while escaping html", () => {
    const out = inlineMarkdown("Use **get_queryset** and `filter(owner=me)` <script>");
    expect(out).toContain("<strong>get_queryset</strong>");
    expect(out).toContain('<code class="inline">filter(owner=me)</code>');
    expect(out).not.toContain("<script>");
  });
});

describe("search projections", () => {
  const blocks: Block[] = [
    { t: "p", x: "Ownership scoping **protects** every list view." },
    { t: "code", lang: "python", lines: ["def get_queryset(self):", "    return StudyNote.objects.none()"] },
    { t: "table", caption: "Contract", header: ["Method"], rows: [["GET"]] },
    { t: "img", src: "fig-lifecycle.png", caption: "Request lifecycle" },
  ];
  const chapter: Chapter = { id: "ch06", num: 6, title: "APIs", blocks };

  it("projects searchable text from every block kind", () => {
    expect(blockText(blocks[0])).toContain("protects");
    expect(blockText(blocks[1])).toContain("get_queryset");
    expect(blockText(blocks[2])).toContain("GET");
    expect(blockText(blocks[3])).toContain("lifecycle");
  });

  it("counts prose words excluding code", () => {
    const words = chapterWordCount(chapter);
    expect(words).toBeGreaterThan(0);
    expect(words).toBeLessThan(blockText(blocks[1]).split(/\s+/).length * 3);
  });

  it("classifies rigor from heading text", () => {
    expect(blockRigor({ t: "h2", x: "9.6 Going Deeper (Analytical): backoff" })).toBe("analytical");
    expect(blockRigor({ t: "h2", x: "13.6 Going Deeper (Deep-Dive): threat model" })).toBe("deep");
    expect(blockRigor({ t: "p", x: "A plain paragraph" })).toBe("applied");
  });
});
