import { useEffect, useMemo, useState } from "react";
import { loadQuizBank, scoreSection, bankToCsv, bankToJson, type QuizBank } from "../lib/quiz";
import { recordQuiz } from "../lib/mastery";

export default function QuizPage() {
  const [bank, setBank] = useState<QuizBank | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sectionId, setSectionId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let alive = true;
    loadQuizBank()
      .then((data) => {
        if (alive) setBank(data);
      })
      .catch((e: Error) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, []);

  const section = useMemo(
    () => bank?.sections.find((s) => s.id === sectionId) ?? bank?.sections[0],
    [bank, sectionId],
  );

  useEffect(() => {
    setAnswers(new Array(section?.questions.length ?? 0).fill(-1));
    setSubmitted(false);
  }, [section]);

  if (error) return <p className="mx-auto max-w-2xl p-8" role="alert">Could not load the quiz bank: {error}</p>;
  if (!bank || !section) return <p className="mx-auto max-w-2xl p-8" role="status">Loading quizzes...</p>;

  const result = submitted ? scoreSection(section, answers) : null;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-3xl font-bold text-[color:var(--teal-dark)]">Checkpoint quizzes</h1>
      <p className="mt-2 text-[#3A4245]">
        Every question carries its answer and an explanation (the audit gate enforces it).
        Results are recorded in your mastery tracker with timestamps.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {bank.sections.map((s) => (
          <button
            key={s.id}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              s.id === section.id ? "bg-[color:var(--teal)] text-white" : "border border-[color:var(--line)] bg-white"
            }`}
            onClick={() => {
              // Reset synchronously (the [section] effect alone would leave a
              // one-frame stale window where submit looks answerable).
              setSectionId(s.id);
              setAnswers(new Array(s.questions.length).fill(-1));
              setSubmitted(false);
            }}
          >
            {s.title}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-6">
        {section.questions.map((q, qi) => (
          <div key={q.id} className="rounded-xl border border-[color:var(--line)] bg-white p-4">
            <p className="font-semibold">
              {qi + 1}. {q.question}
            </p>
            <p className="mt-1 text-xs text-[color:#5E6B73]">
              concept: {q.concept} - difficulty: {q.difficulty}
            </p>
            <div className="mt-3 space-y-2">
              {q.options.map((opt, oi) => {
                const chosen = answers[qi] === oi;
                const showCorrect = submitted && oi === q.answerIndex;
                const showWrong = submitted && chosen && oi !== q.answerIndex;
                return (
                  <button
                    key={oi}
                    disabled={submitted}
                    data-testid={`quiz-option-${qi}-${oi}`}
                    className={`block w-full rounded-lg border px-3 py-2 text-left text-sm ${
                      showCorrect
                        ? "border-green-700 bg-green-50 font-semibold"
                        : showWrong
                          ? "border-red-600 bg-red-50"
                          : chosen
                            ? "border-[color:var(--teal)] bg-[#EAF3F1]"
                            : "border-[color:var(--line)]"
                    }`}
                    onClick={() =>
                      setAnswers((prev) => prev.map((v, i) => (i === qi ? oi : v)))
                    }
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {result && (
              <p className="mt-2 text-sm italic text-[#2C5A8C]">
                {result.perQuestion[qi].correct ? "Correct. " : "Not quite. "}
                {q.rationale}
              </p>
            )}
          </div>
        ))}
      </div>

      {result ? (
        <div className="mt-6 rounded-xl border border-[color:var(--teal)] bg-[#EAF3F1] p-4" role="status">
          <p className="text-2xl font-bold text-[color:var(--teal-dark)]">
            Score: {result.score} / {result.total} ({result.percent}%)
          </p>
          <button
            className="mt-3 rounded-lg border border-[color:var(--teal)] bg-white px-4 py-2 text-sm font-semibold"
            onClick={() => setSubmitted(false)}
          >
            Try again
          </button>
        </div>
      ) : (
        <button
          className="mt-6 rounded-lg bg-[color:var(--teal)] px-5 py-2.5 font-semibold text-white disabled:opacity-50"
          disabled={answers.length !== section.questions.length || answers.some((a) => a === -1)}
          data-testid="quiz-submit"
          onClick={() => {
            const scored = scoreSection(section, answers);
            recordQuiz(section.id, scored.score, scored.total);
            setSubmitted(true);
          }}
        >
          Submit answers
        </button>
      )}

      <section className="no-print mt-10 rounded-xl border border-dashed border-[color:var(--line)] p-4">
        <h2 className="text-lg font-bold text-[color:var(--teal-dark)]">Problem bank export</h2>
        <p className="mt-1 text-sm text-[#3A4245]">
          Trainers can export the whole bank with answers and rationales.
        </p>
        <div className="mt-3 flex gap-2">
          <button
            className="rounded-lg border border-[color:var(--teal)] bg-white px-4 py-2 text-sm"
            onClick={() => {
              const blob = new Blob([bankToJson(bank)], { type: "application/json" });
              const a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = "quiz-bank.json";
              a.click();
            }}
          >
            Export JSON
          </button>
          <button
            className="rounded-lg border border-[color:var(--teal)] bg-white px-4 py-2 text-sm"
            onClick={() => {
              const blob = new Blob([bankToCsv(bank)], { type: "text/csv" });
              const a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = "quiz-bank.csv";
              a.click();
            }}
          >
            Export CSV
          </button>
        </div>
      </section>
    </main>
  );
}

