/** Renders the portable block schema shared by books, guides, and tutorials.
 * Code blocks get syntax highlighting; boxes map to styled callouts; images
 * resolve through BASE_URL (content/figures/<src>). */
import { BASE, type Block } from "../lib/api";
import { highlight, inlineMarkdown } from "../lib/highlight";

const BOX_STYLES: Record<string, string> = {
  fourq: "border-l-4 border-[color:var(--teal)] bg-[#EAF3F1]",
  key: "border-l-4 border-[color:var(--teal)] bg-[#F0EDE5]",
  misconception: "border-l-4 border-[#B4423A] bg-[#FDF3F0]",
  pitfall: "border-l-4 border-[color:var(--orange)] bg-[#FBEFE8]",
  try: "border-l-4 border-[#2C5A8C] bg-[#EEF3FA]",
  note: "border-l-4 border-[color:var(--teal)] bg-[#F0EDE5]",
};

const BOX_TITLES: Record<string, string> = {
  fourq: "text-[color:var(--teal-dark)]",
  key: "text-[color:var(--teal-dark)]",
  misconception: "text-[#8C2F28]",
  pitfall: "text-[#8a4413]",
  try: "text-[#2C5A8C]",
  note: "text-[color:var(--teal-dark)]",
};

export function HtmlParagraph({ text, className = "" }: { text: string; className?: string }) {
  return <p className={className} dangerouslySetInnerHTML={{ __html: inlineMarkdown(text) }} />;
}

function CodeBlock({ block }: { block: Extract<Block, { t: "code" }> }) {
  return (
    <pre data-testid="code-block" data-lang={block.lang}>
      <code dangerouslySetInnerHTML={{ __html: highlight(block.lines.join("\n"), block.lang) }} />
    </pre>
  );
}

export function BlockView({ block, markLabel }: { block: Block; markLabel?: string }) {
  switch (block.t) {
    case "p":
      return <HtmlParagraph text={block.x} />;
    case "h1":
      return <h1 className="mt-8 mb-3 text-2xl font-bold text-[color:var(--teal-dark)]">{block.x}</h1>;
    case "h2":
      return <h2 className="mt-6 mb-2 text-xl font-bold text-[color:var(--teal-dark)]">{block.x}</h2>;
    case "h3":
      return <h3 className="mt-4 mb-2 text-lg font-semibold text-[color:var(--teal-dark)]">{block.x}</h3>;
    case "badge":
      return (
        <div className="my-3 rounded-lg border border-[color:var(--teal)] bg-[#EAF3F1] px-3 py-2 text-sm italic text-[color:var(--teal-dark)]">
          {block.x}
        </div>
      );
    case "code":
      return <CodeBlock block={block} />;
    case "box":
      return (
        <aside
          className={`my-4 rounded-r-xl px-4 py-3 ${BOX_STYLES[block.kind] ?? BOX_STYLES.key}`}
          data-box-kind={block.kind}
        >
          <p className={`mb-1 text-sm font-bold ${BOX_TITLES[block.kind] ?? BOX_TITLES.key}`}>
            {block.title}
            {markLabel ? (
              <span className="ml-2 rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                {markLabel}
              </span>
            ) : null}
          </p>
          {block.body.map((para, i) => (
            <HtmlParagraph key={i} text={para} className="text-[15px] leading-relaxed text-[#2c3b41]" />
          ))}
        </aside>
      );
    case "list":
      return block.ordered ? (
        <ol className="my-2 list-decimal space-y-1 pl-6">
          {block.items.map((item, i) => (
            <li key={i} dangerouslySetInnerHTML={{ __html: inlineMarkdown(item) }} />
          ))}
        </ol>
      ) : (
        <ul className="my-2 list-disc space-y-1 pl-6">
          {block.items.map((item, i) => (
            <li key={i} dangerouslySetInnerHTML={{ __html: inlineMarkdown(item) }} />
          ))}
        </ul>
      );
    case "img":
      return (
        <figure className="my-4 text-center">
          <img
            src={`${BASE}content/figures/${block.src}`}
            alt={block.caption}
            className="mx-auto max-w-full rounded-lg border border-[color:var(--line)] bg-white"
            loading="lazy"
          />
          <figcaption className="mt-1 text-sm italic text-[color:var(--ink-soft,#5E6B73)]">
            {block.caption}
          </figcaption>
        </figure>
      );
    case "table":
      return (
        <div className="my-4 overflow-x-auto">
          {block.caption ? (
            <p className="mb-2 text-sm font-bold text-[#3A4245]">{block.caption}</p>
          ) : null}
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {block.header.map((h, i) => (
                  <th
                    key={i}
                    className="border-b-2 border-[color:var(--teal)] bg-[color:var(--teal)] px-3 py-2 text-left font-semibold text-white"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, ri) => (
                <tr key={ri} className={ri % 2 === 0 ? "bg-[#F0EDE5]" : "bg-white"}>
                  {row.map((cell, ci) => (
                    <td key={ci} className="border-b border-[#DDD8CE] px-3 py-2 align-top">
                      <span dangerouslySetInnerHTML={{ __html: inlineMarkdown(cell) }} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return null;
  }
}

export function BlockRenderer({ blocks }: { blocks: Block[] }) {
  return (
    <div className="prose-block max-w-none">
      {blocks.map((block, i) => (
        <BlockView key={i} block={block} />
      ))}
    </div>
  );
}
