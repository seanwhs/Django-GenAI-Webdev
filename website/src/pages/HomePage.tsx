import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { fetchJson, type ContentIndex } from "../lib/api";

export default function HomePage() {
  const [index, setIndex] = useState<ContentIndex | null>(null);

  useEffect(() => {
    let alive = true;
    fetchJson<ContentIndex>("index.json")
      .then((data) => {
        if (alive) setIndex(data);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <section className="rounded-2xl border border-[color:var(--line)] bg-white p-8">
        <p className="mb-2 inline-block rounded-full border border-[color:var(--orange)] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#8a4413]">
          Draft Edition
        </p>
        <h1 className="text-4xl font-bold text-[color:var(--teal-dark)]">
          AI-Native Web Development with Django
        </h1>
        <p className="mt-3 max-w-3xl text-lg text-[#3A4245]">
          Build StudyForge - a production-grade study companion - with Django 6, a typed React
          client, and generative-AI features engineered the way regulated teams build them:
          behind testable seams, with guardrails, budgets, and honest fallbacks. Everything
          here is FOSS; every AI feature also runs offline in sandbox mode.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/read" className="rounded-lg bg-[color:var(--teal)] px-5 py-2.5 font-semibold text-white">
            Open the reader
          </Link>
          <Link
            to="/live-demo"
            className="rounded-lg border border-[color:var(--teal)] bg-white px-5 py-2.5 font-semibold text-[color:var(--teal-dark)]"
          >
            Try the live demo
          </Link>
          <Link
            to="/game"
            className="rounded-lg border border-[color:var(--line)] bg-white px-5 py-2.5 font-semibold text-[color:var(--teal-dark)]"
          >
            Play the 3D concept game
          </Link>
        </div>
      </section>

      <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          {
            title: "Full-length book + workbook",
            body: "A 25,000+ word main book with key concepts, misconceptions, and deep-dives, plus a workbook of 12 labs and 7 pitfall traps with complete worked solutions.",
            to: "/read",
          },
          {
            title: "Tutorial series",
            body: "Thirteen build-along parts (part-00 to part-12), each structured as Target, Concept, Implementation, Verification - the same journey as the book, in steps.",
            to: "/tutorials",
          },
          {
            title: "Training kit",
            body: "A 22-slide deck with full speaker notes and lab cues, a facilitator guide with timetable and troubleshooting matrix, and a student guide.",
            to: "/downloads",
          },
          {
            title: "Live sandbox app",
            body: "The StudyForge companion client runs in your browser against IndexedDB and a deterministic fake provider - or against a real Django backend when one is available.",
            to: "/live-demo",
          },
          {
            title: "Mastery tracker",
            body: "Visits, lab completions, and checkpoint quiz scores persist locally. Export or import JSON, print a CSV report, and reset when you want a clean run.",
            to: "/mastery",
          },
          {
            title: "Concept Constellation (3D)",
            body: "Match the course's core concepts to their roles in a small three.js constellation - a surprisingly honest test of whether you can name what talks to what.",
            to: "/game",
          },
        ].map((card) => (
          <Link
            key={card.title}
            to={card.to}
            className="rounded-xl border border-[color:var(--line)] bg-white p-5 transition hover:border-[color:var(--teal)]"
          >
            <h2 className="text-lg font-bold text-[color:var(--teal-dark)]">{card.title}</h2>
            <p className="mt-2 text-sm text-[#3A4245]">{card.body}</p>
          </Link>
        ))}
      </section>

      {index && (
        <p className="mt-8 text-sm text-[color:#5E6B73]">
          Library: {index.documents.length} documents ({index.documents.reduce((acc, d) => acc + d.chapters, 0)}{" "}
          chapters, {index.documents.reduce((acc, d) => acc + d.blocks, 0)} content blocks) and{" "}
          {index.tutorials} tutorial parts.
        </p>
      )}
    </main>
  );
}
