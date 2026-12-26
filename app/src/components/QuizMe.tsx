import { useEffect, useState } from "react";
import type { Quiz, StudyForgeApi } from "../types";
import { scoreQuiz } from "../lib/adapters";

interface Props {
  api: StudyForgeApi;
  noteId: number;
}

/** Quiz-me: five deterministic questions from the fake provider, graded with
 * scoreQuiz() - structure assertions, never exact wording (Chapter 14). */
export default function QuizMe({ api, noteId }: Props) {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setQuiz(null);
    setSubmitted(false);
    setAnswers([]);
  }, [noteId]);

  async function start() {
    setLoading(true);
    setError(null);
    try {
      const q = await api.quizMe(noteId);
      setQuiz(q);
      setAnswers(new Array(q.questions.length).fill(-1));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const result = quiz && submitted ? scoreQuiz(quiz, answers) : null;

  if (loading) return <p className="status" role="status">Generating quiz...</p>;

  return (
    <div className="card">
      {!quiz && (
        <button onClick={() => void start()} disabled={loading}>
          Generate quiz
        </button>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {quiz && (
        <div>
          {quiz.questions.map((q, qi) => (
            <div key={qi} style={{ marginBottom: 14 }}>
              <h3>
                {qi + 1}. {q.question}
              </h3>
              {q.options.map((opt, oi) => {
                const chosen = answers[qi] === oi;
                const showCorrect = submitted && oi === q.answerIndex;
                const showWrong = submitted && chosen && oi !== q.answerIndex;
                return (
                  <button
                    key={oi}
                    className={`quiz-opt ${chosen ? "selected" : ""} ${showCorrect ? "correct" : ""} ${showWrong ? "wrong" : ""}`}
                    disabled={submitted}
                    onClick={() =>
                      setAnswers((prev) => prev.map((v, i) => (i === qi ? oi : v)))
                    }
                  >
                    {opt}
                  </button>
                );
              })}
              {submitted && <p className="meta">{q.rationale}</p>}
            </div>
          ))}

          {result ? (
            <div>
              <p className="score" role="status">
                Score: {result.score} / {result.total}
              </p>
              <button className="ghost" onClick={() => void start()}>
                Try again
              </button>
            </div>
          ) : (
            <button
              onClick={() => setSubmitted(true)}
              disabled={answers.some((a) => a === -1)}
            >
              Submit answers
            </button>
          )}
        </div>
      )}
    </div>
  );
}
