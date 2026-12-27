import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { BlockRenderer } from "../components/BlockRenderer";
import {
  blockRigor,
  blockText,
  chapterWordCount,
  fetchJson,
  type Block,
  type Chapter,
  type DocContent,
} from "../lib/api";
import { markVisited } from "../lib/mastery";

export const DOCS: { id: string; label: string }[] = [
  { id: "main-book", label: "Main book" },
  { id: "companion-workbook", label: "Companion Workbook" },
  { id: "trainer-guide", label: "Trainer guide" },
  { id: "student-guide", label: "Student guide" },
];

const RIGOR_KEY = "dgw.rigor.v1";

export interface RigorState {
  applied: boolean;
  analytical: boolean;
  deep: boolean;
}

export function loadRigor(): RigorState {
  try {
    const raw = localStorage.getItem(RIGOR_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RigorState>;
      return {
        applied: parsed.applied ?? true,
        analytical: parsed.analytical ?? true,
        deep: parsed.deep ?? true,
      };
    }
  } catch {
    // fall through to defaults
  }
  return { applied: true, analytical: true, deep: true };
}

export function saveRigor(state: RigorState): void {
  localStorage.setItem(RIGOR_KEY, JSON.stringify(state));
}

function blockMatchesQuery(block: Block, query: string): boolean {
  return blockText(block).toLowerCase().includes(query);
}

function rigorVisible(block: Block, rigor: RigorState): boolean {
  const level = blockRigor(block);
  return rigor[level];
}

export function ReaderPageInner({
  doc,
  chapterParam,
  queryParam,
}: {
  doc: DocContent;
  chapterParam?: string;
  queryParam?: string;
}) {
  const [rigor, setRigorState] = useState<RigorState>(loadRigor);
  const [query, setQuery] = useState(queryParam ?? "");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const chapter = useMemo(() => {
    const id = chapterParam ?? doc.chapters[0]?.id;
    return doc.chapters.find((c) => c.id === id) ?? doc.chapters[0];
  }, [doc, chapterParam]);

  useEffect(() => {
    if (doc?.id && chapter?.id) markVisited(`reader/${doc.id}/${chapter.id}`);
  }, [doc, chapter]);

  function toggleRigor(level: keyof RigorState) {
    const next = { ...rigor, [level]: !rigor[level] };
    setRigorState(next);
    saveRigor(next);
  }

  const renderedBlocks = useMemo(() => {
    if (!chapter) return [];
    const q = query.trim().toLowerCase();
    return chapter.blocks.filter((block) => {
      if (!rigorVisible(block, rigor)) return false;
      if (typeFilter !== "all" && block.t !== typeFilter) return false;
      if (q && !blockMatchesQuery(block, q)) return false;
      return true;
    });
  }, [chapter, query, typeFilter, rigor]);

  const hitsInChapters = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return doc.chapters
      .map((c) => ({
        id: c.id,
        title: c.title,
        hits: c.blocks.filter((b) => blockMatchesQuery(b, q)).length,
      }))
      .filter((row) => row.hits > 0);
  }, [doc, query]);

  if (!chapter) {
    return <p className="p-6" role="alert">This document has no chapters.</p>;
  }

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-[260px_1fr]">
      <aside className="no-print space-y-4">
        <div className="rounded-xl border border-[color:var(--line)] bg-white p-3">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-[color:var(--teal-dark)]">
            Documents
          </h2>
          <ul className="space-y-1 text-sm">
            {DOCS.map((d) => (
              <li key={d.id}>
                <Link
                  to={`/read/${d.id}`}
                  data-testid={`doc-link-${d.id}`}
                  className={d.id === doc.id ? "font-bold text-[color:var(--teal-dark)]" : "hover:underline"}
                >
                  {d.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-[color:var(--line)] bg-white p-3">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-[color:var(--teal-dark)]">
            Chapters ({doc.chapters.length})
          </h2>
          <ul className="max-h-72 space-y-1 overflow-y-auto text-sm">
            {doc.chapters.map((c: Chapter) => (
              <li key={c.id}>
                <Link
                  to={`/read/${doc.id}/${c.id}`}
                  className={`block rounded px-2 py-1 ${
                    c.id === chapter.id ? "bg-[#EAF3F1] font-semibold text-[color:var(--teal-dark)]" : "hover:bg-[#F0EDE5]"
                  }`}
                >
                  {c.title}
                  <span className="ml-1 text-xs text-[color:#5E6B73]">({chapterWordCount(c)}w)</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-[color:var(--line)] bg-white p-3">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-[color:var(--teal-dark)]">
            Rigor toggles
          </h2>
          <div className="space-y-1 text-sm">
            {(
              [
                ["applied", "Applied"],
                ["analytical", "Analytical"],
                ["deep", "Deep-Dive"],
              ] as [keyof RigorState, string][]
            ).map(([level, label]) => (
              <label key={level} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={rigor[level]}
                  onChange={() => toggleRigor(level)}
                  aria-label={`Show ${label} sections`}
                  data-testid={`rigor-${level}`}
                />
                {label}
              </label>
            ))}
          </div>
        </div>
      </aside>

      <main className="min-w-0">
        <div className="no-print mb-4 flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Search in this document"
            placeholder="Search this document..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-64 rounded-lg border border-[color:var(--line)] px-3 py-2"
            data-testid="reader-search"
          />
          <select
            aria-label="Filter by block type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-[color:var(--line)] px-3 py-2 text-sm"
            data-testid="reader-type-filter"
          >
            <option value="all">All blocks</option>
            <option value="p">Prose</option>
            <option value="code">Code</option>
            <option value="box">Concept boxes</option>
            <option value="table">Tables</option>
            <option value="img">Figures</option>
          </select>
          <span className="text-sm text-[color:#5E6B73]">
            {renderedBlocks.length} of {chapter.blocks.length} blocks shown
          </span>
        </div>

        {hitsInChapters && (
          <div className="no-print mb-4 rounded-xl border border-[color:var(--line)] bg-white p-3 text-sm">
            <p className="mb-1 font-semibold">
              "{query}" appears in {hitsInChapters.length} chapter(s):
            </p>
            <ul className="list-disc pl-5">
              {hitsInChapters.map((row) => (
                <li key={row.id}>
                  <Link to={`/read/${doc.id}/${row.id}`} className="text-[color:var(--teal-dark)] hover:underline">
                    {row.title}
                  </Link>{" "}
                  - {row.hits} block hit(s)
                </li>
              ))}
            </ul>
          </div>
        )}

        <article>
          <h1 className="mb-1 text-3xl font-bold text-[color:var(--teal-dark)]">{chapter.title}</h1>
          <p className="mb-4 text-sm italic text-[color:#5E6B73]">
            {doc.title} - {doc.label}. {rigor.analytical ? "" : "Analytical sections are hidden. "}
            {rigor.deep ? "" : "Deep-Dive sections are hidden."}
          </p>
          {renderedBlocks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[color:var(--line)] p-6 text-center text-sm text-[color:#5E6B73]">
              No blocks match the current filters. Clear the search, widen the block type, or
              re-enable a rigor level.
            </p>
          ) : (
            renderedBlocks.map((block, i) => (
              <BlockRenderer key={i} blocks={[block]} />
            ))
          )}
        </article>

        <div className="no-print mt-8 flex justify-between text-sm">
          {doc.chapters.indexOf(chapter) > 0 && (
            <Link
              to={`/read/${doc.id}/${doc.chapters[doc.chapters.indexOf(chapter) - 1].id}`}
              className="rounded-lg border border-[color:var(--line)] bg-white px-4 py-2"
            >
              Previous chapter
            </Link>
          )}
          {doc.chapters.indexOf(chapter) < doc.chapters.length - 1 && (
            <Link
              to={`/read/${doc.id}/${doc.chapters[doc.chapters.indexOf(chapter) + 1].id}`}
              className="ml-auto rounded-lg border border-[color:var(--line)] bg-white px-4 py-2"
            >
              Next chapter
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}

export default function ReaderPage() {
  const { docId, chapterId } = useParams();
  const [searchParams] = useSearchParams();
  const id = docId ?? "main-book";
  const [doc, setDoc] = useState<DocContent | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setDoc(null);
    setError(null);
    fetchJson<DocContent>(`${id}.json`)
      .then((data) => {
        if (alive) setDoc(data);
      })
      .catch((e: Error) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, [id]);

  if (error) return <p className="mx-auto max-w-2xl p-8" role="alert">Could not load document: {error}</p>;
  if (!doc) return <p className="mx-auto max-w-2xl p-8" role="status">Loading document...</p>;
  return <ReaderPageInner doc={doc} chapterParam={chapterId} queryParam={searchParams.get("q") ?? undefined} />;
}
