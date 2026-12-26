import { useState } from "react";
import {
  downloadText,
  exportMastery,
  importMastery,
  loadMastery,
  markLabComplete,
  masteryCsv,
  resetMastery,
  type MasteryState,
} from "../lib/mastery";

const LABS = [
  "lab-1", "lab-2", "lab-3", "lab-4", "lab-5", "lab-6",
  "lab-7", "lab-8", "lab-9", "lab-10", "lab-11", "lab-12",
];

export default function MasteryPage() {
  const [state, setState] = useState<MasteryState>(loadMastery);
  const [importMsg, setImportMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [draft, setDraft] = useState("");

  function refresh() {
    setState(loadMastery());
  }

  const visitedCount = Object.keys(state.visited).length;
  const labsDone = LABS.filter((l) => state.labs[l]).length;
  const quizzes = Object.values(state.quiz);
  const avgPercent = quizzes.length
    ? Math.round(
        (quizzes.reduce((acc, q) => acc + q.score / Math.max(q.total, 1), 0) / quizzes.length) * 100,
      )
    : null;

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-3xl font-bold text-[color:var(--teal-dark)]">Mastery tracker</h1>
      <p className="mt-2 text-[#3A4245]">
        Your progress persists in this browser (localStorage). Export it as JSON to move it
        between devices, import a copy, or print the CSV report. Resetting clears everything.
      </p>

      <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[color:var(--line)] bg-white p-4">
          <p className="text-3xl font-bold text-[color:var(--teal-dark)]" data-testid="stat-visited">
            {visitedCount}
          </p>
          <p className="text-sm text-[#3A4245]">sections visited</p>
        </div>
        <div className="rounded-xl border border-[color:var(--line)] bg-white p-4">
          <p className="text-3xl font-bold text-[color:var(--teal-dark)]" data-testid="stat-labs">
            {labsDone}/12
          </p>
          <p className="text-sm text-[#3A4245]">labs completed</p>
        </div>
        <div className="rounded-xl border border-[color:var(--line)] bg-white p-4">
          <p className="text-3xl font-bold text-[color:var(--teal-dark)]" data-testid="stat-quiz">
            {avgPercent === null ? "-" : `${avgPercent}%`}
          </p>
          <p className="text-sm text-[#3A4245]">average quiz score ({quizzes.length} taken)</p>
        </div>
      </section>

      <section className="mt-8 rounded-xl border border-[color:var(--line)] bg-white p-4">
        <h2 className="text-lg font-bold text-[color:var(--teal-dark)]">Labs (toggle completion)</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {LABS.map((lab) => (
            <button
              key={lab}
              data-testid={`lab-${lab}`}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                state.labs[lab]
                  ? "bg-[color:var(--teal)] text-white"
                  : "border border-[color:var(--line)] bg-white text-[color:var(--teal-dark)]"
              }`}
              onClick={() => {
                markLabComplete(lab);
                refresh();
              }}
            >
              {lab.replace("lab-", "Lab ")}
              {state.labs[lab] ? " ✓" : ""}
            </button>
          ))}
        </div>
      </section>

      {quizzes.length > 0 && (
        <section className="mt-6 rounded-xl border border-[color:var(--line)] bg-white p-4">
          <h2 className="text-lg font-bold text-[color:var(--teal-dark)]">Quiz history</h2>
          <ul className="mt-2 text-sm">
            {Object.entries(state.quiz).map(([id, rec]) => (
              <li key={id}>
                {id}: {rec.score}/{rec.total} at {new Date(rec.timestamp).toLocaleString()}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="no-print mt-6 rounded-xl border border-[color:var(--line)] bg-white p-4">
        <h2 className="text-lg font-bold text-[color:var(--teal-dark)]">Export / import / reset</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            className="rounded-lg bg-[color:var(--teal)] px-4 py-2 text-sm font-semibold text-white"
            onClick={() => downloadText("mastery-export.json", exportMastery())}
          >
            Export JSON
          </button>
          <button
            className="rounded-lg border border-[color:var(--teal)] bg-white px-4 py-2 text-sm font-semibold text-[color:var(--teal-dark)]"
            onClick={() => downloadText("mastery-report.csv", masteryCsv(), "text/csv")}
          >
            Export CSV
          </button>
          <button
            className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm font-semibold text-red-800"
            onClick={() => {
              resetMastery();
              refresh();
              setImportMsg({ ok: true, text: "Tracker reset." });
            }}
          >
            Reset tracker
          </button>
        </div>
        <label className="mt-4 block text-sm font-semibold" htmlFor="import-area">
          Paste a mastery JSON export here to import it
        </label>
        <textarea
          id="import-area"
          className="mt-1 w-full rounded-lg border border-[color:var(--line)] p-2 font-mono text-xs"
          rows={4}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          data-testid="mastery-import"
        />
        <button
          className="mt-2 rounded-lg border border-[color:var(--teal)] bg-white px-4 py-2 text-sm font-semibold text-[color:var(--teal-dark)]"
          onClick={() => {
            try {
              importMastery(draft);
              refresh();
              setImportMsg({ ok: true, text: "Import succeeded." });
            } catch (e) {
              setImportMsg({ ok: false, text: (e as Error).message });
            }
          }}
        >
          Import JSON
        </button>
        {importMsg && (
          <p className={`mt-2 text-sm ${importMsg.ok ? "text-green-700" : "text-red-700"}`} role="status">
            {importMsg.text}
          </p>
        )}
      </section>
    </main>
  );
}
