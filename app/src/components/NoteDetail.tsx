import { useEffect, useState } from "react";
import type { StudyForgeApi } from "../types";
import Flashcards from "./Flashcards";
import QuizMe from "./QuizMe";

interface Props {
  api: StudyForgeApi;
  noteId: number;
}

type StudyTool = "summary" | "cards" | "quiz";

/** The Study tab: summarize, flashcards, and quiz-me for one note. All AI
 * calls go through the injected adapter - the seam from Chapter 9. */
export default function NoteDetail({ api, noteId }: Props) {
  const [tool, setTool] = useState<StudyTool>("summary");
  const [summary, setSummary] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");

  useEffect(() => {
    let alive = true;
    api
      .getNote(noteId)
      .then((note) => {
        if (alive) setTitle(note.title);
      })
      .catch((e: Error) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, [api, noteId]);

  async function runSummary() {
    setBusy(true);
    setError(null);
    try {
      const { summary: text } = await api.summarize(noteId);
      setSummary(text);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Study">
      <div className="card">
        <h3>{title || `Note #${noteId}`}</h3>
        <div className="chip-row" role="tablist" aria-label="Study tools">
          {(["summary", "cards", "quiz"] as StudyTool[]).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tool === t}
              className={tool === t ? "" : "secondary"}
              onClick={() => setTool(t)}
            >
              {t === "cards" ? "Flashcards" : t === "quiz" ? "Quiz me" : "Summarize"}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {tool === "summary" && (
        <div className="card">
          <button onClick={() => void runSummary()} disabled={busy}>
            {busy ? "Generating..." : "Generate summary"}
          </button>
          {summary && (
            <pre className="summary" aria-live="polite">
              {summary}
            </pre>
          )}
          {!summary && !busy && (
            <p className="status">No summary yet - generate one to see the fake provider at work.</p>
          )}
        </div>
      )}

      {tool === "cards" && <Flashcards api={api} noteId={noteId} />}
      {tool === "quiz" && <QuizMe api={api} noteId={noteId} />}
    </section>
  );
}
