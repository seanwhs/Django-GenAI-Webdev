import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BlockRenderer } from "../components/BlockRenderer";
import { fetchJson, type TutorialPart } from "../lib/api";
import { markVisited } from "../lib/mastery";

export default function TutorialsPage() {
  const { partId } = useParams();
  const [parts, setParts] = useState<TutorialPart[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchJson<{ parts: TutorialPart[] }>("tutorials.json")
      .then((data) => {
        if (alive) setParts(data.parts);
      })
      .catch((e: Error) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (parts && partId) markVisited(`tutorials/${partId}`);
  }, [parts, partId]);

  if (error) return <p className="mx-auto max-w-2xl p-8" role="alert">Could not load tutorials: {error}</p>;
  if (!parts) return <p className="mx-auto max-w-2xl p-8" role="status">Loading tutorials...</p>;

  const active = partId ? parts.find((p) => p.id === partId) : parts[0];
  if (!active) {
    return <p className="mx-auto max-w-2xl p-8" role="alert">Tutorial part not found.</p>;
  }

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-[300px_1fr]">
      <aside className="no-print">
        <h1 className="mb-3 text-xl font-bold text-[color:var(--teal-dark)]">Tutorial series</h1>
        <ol className="space-y-1 text-sm">
          {parts.map((p) => (
            <li key={p.id}>
              <Link
                to={`/tutorials/${p.id}`}
                className={`block rounded px-2 py-1.5 ${
                  p.id === active.id
                    ? "bg-[#EAF3F1] font-semibold text-[color:var(--teal-dark)]"
                    : "hover:bg-[#F0EDE5]"
                }`}
              >
                {p.title.replace(/^(Part \d+|Part \d+\/\d+)[ -]*/, "")}
              </Link>
            </li>
          ))}
        </ol>
      </aside>
      <main className="min-w-0">
        <div className="mb-4 rounded-xl border border-[color:var(--line)] bg-[#EAF3F1] px-4 py-2 text-sm text-[color:var(--teal-dark)]">
          {active.status}
        </div>
        <h1 className="mb-3 text-2xl font-bold text-[color:var(--teal-dark)]">{active.title}</h1>
        <BlockRenderer blocks={active.blocks} />
        <div className="no-print mt-8 flex justify-between text-sm">
          {parts.indexOf(active) > 0 && (
            <Link
              to={`/tutorials/${parts[parts.indexOf(active) - 1].id}`}
              className="rounded-lg border border-[color:var(--line)] bg-white px-4 py-2"
            >
              Previous part
            </Link>
          )}
          {parts.indexOf(active) < parts.length - 1 && (
            <Link
              to={`/tutorials/${parts[parts.indexOf(active) + 1].id}`}
              className="ml-auto rounded-lg border border-[color:var(--line)] bg-white px-4 py-2"
            >
              Next part
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}
