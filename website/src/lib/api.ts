/** Content loading helpers. Every URL flows through BASE_URL so the portal
 * works both locally (base "/") and on GitHub Pages ("/<repo>/"). */
export const BASE = import.meta.env.BASE_URL;

export function contentUrl(path: string): string {
  return `${BASE}content/${path.replace(/^\//, "")}`;
}

export async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(contentUrl(path));
  if (!res.ok) throw new Error(`failed to load ${path}: ${res.status}`);
  return (await res.json()) as T;
}

export function appFrameUrl(): string {
  return `${BASE}app/index.html`;
}

// ---------------------------------------------------------------- schema
export type Block =
  | { t: "p"; x: string }
  | { t: "h1"; x: string }
  | { t: "h2"; x: string }
  | { t: "h3"; x: string }
  | { t: "badge"; x: string }
  | { t: "code"; lang: string; lines: string[] }
  | { t: "box"; kind: string; title: string; body: string[] }
  | { t: "list"; ordered: boolean; items: string[] }
  | { t: "img"; src: string; caption: string }
  | { t: "table"; caption: string; header: string[]; rows: string[][] };

export interface Chapter {
  id: string;
  num: number | string;
  title: string;
  blocks: Block[];
}

export interface DocContent {
  id: string;
  label: string;
  title: string;
  subtitle?: string;
  author?: string;
  chapters: Chapter[];
}

export interface TutorialPart {
  id: string;
  file: string;
  title: string;
  status: string;
  blocks: Block[];
}

export interface ContentIndex {
  documents: { id: string; label: string; chapters: number; blocks: number }[];
  tutorials: number;
}

/** Rough plain-text projection of a block, for search and word counts. */
export function blockText(block: Block): string {
  switch (block.t) {
    case "p":
    case "h1":
    case "h2":
    case "h3":
    case "badge":
      return block.x;
    case "code":
      return block.lines.join("\n");
    case "box":
      return `${block.title} ${block.body.join(" ")}`;
    case "list":
      return block.items.join(" ");
    case "img":
      return block.caption;
    case "table":
      return `${block.caption} ${block.header.join(" ")} ${block.rows
        .flat()
        .join(" ")}`;
  }
}

export function chapterWordCount(chapter: Chapter): number {
  return chapter.blocks
    .filter((b) => b.t !== "code")
    .reduce((acc, b) => acc + blockText(b).split(/\s+/).filter(Boolean).length, 0);
}

/** Which rigor level a block belongs to. Deep-dive sections carry a heading
 * like "Going Deeper (Analytical)" or "(Deep-Dive)"; boxes marked "try" are
 * applied-level worked examples. */
export function blockRigor(block: Block): "applied" | "analytical" | "deep" {
  const text = blockText(block).toLowerCase();
  if (text.includes("(deep-dive)") || text.includes("deep-dive rigor")) return "deep";
  if (text.includes("(analytical)") || text.includes("going deeper")) return "analytical";
  return "applied";
}
