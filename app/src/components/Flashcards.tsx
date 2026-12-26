import { useEffect, useState } from "react";
import type { Flashcard, StudyForgeApi } from "../types";

interface Props {
  api: StudyForgeApi;
  noteId: number;
}

const GRADES = ["Again", "Hard", "Good", "Easy"];

/** Flashcard review with optimistic grade updates that revert on failure
 * (the Chapter 7 / Workbook Lab 5 pattern). */
export default function Flashcards({ api, noteId }: Props) {
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .listFlashcards(noteId)
      .then((rows) => {
        if (alive) setCards(rows);
      })
      .catch((e: Error) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [api, noteId]);

  async function grade(card: Flashcard, value: number) {
    const prev = cards; // snapshot for rollback
    setCards((cs) => cs.map((c) => (c.id === card.id ? { ...c, grade: value } : c)));
    try {
      await api.setFlashcardGrade(card.id, value);
    } catch (e) {
      setCards(prev); // revert the optimistic update, then tell the truth
      setError(`Could not save grade: ${(e as Error).message}`);
    }
  }

  async function generate() {
    setGenerating(true);
    setError(null);
    try {
      // The sandbox adapter derives deterministic cards from the note body;
      // the HTTP adapter POSTs to the flashcards_job endpoint (202 pattern).
      const rows = await api.listFlashcards(noteId);
      setCards(rows);
      if (rows.length === 0) {
        setError("No cards yet. In sandbox mode, cards derive from note paragraphs - regenerate via 'Quiz me' or run Lab 6's job endpoint against a real backend.");
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGenerating(false);
    }
  }

  if (loading) return <p className="status" role="status">Loading flashcards...</p>;

  return (
    <div className="card">
      <button className="secondary" onClick={() => void generate()} disabled={generating}>
        {generating ? "Working..." : "Refresh cards"}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {cards.length === 0 && !error && (
        <p className="status">No flashcards for this note yet.</p>
      )}
      {cards.map((card) => (
        <div key={card.id} className="card">
          <h3>{card.question}</h3>
          {revealed.has(card.id) ? (
            <div className="reveal">
              <p>{card.answer}</p>
              <div className="chip-row" aria-label={`Grade card: ${card.question}`}>
                {GRADES.map((label, value) => (
                  <button
                    key={label}
                    className={card.grade === value ? "" : "secondary"}
                    onClick={() => void grade(card, value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <button className="ghost" onClick={() => setRevealed(new Set(revealed).add(card.id))}>
              Reveal answer
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
