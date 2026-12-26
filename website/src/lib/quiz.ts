/** Quiz bank loading and scoring. Every bank item carries an answer index
 * and a rationale (enforced by the repository audit script). */
import { fetchJson } from "./api";

export interface QuizQuestion {
  id: string;
  concept: string;
  difficulty: "easy" | "medium" | "hard";
  question: string;
  options: string[];
  answerIndex: number;
  rationale: string;
}

export interface QuizSection {
  id: string;
  title: string;
  description: string;
  questions: QuizQuestion[];
}

export interface QuizBank {
  version: number;
  sections: QuizSection[];
}

export async function loadQuizBank(): Promise<QuizBank> {
  return fetchJson<QuizBank>("quiz-bank.json");
}

export interface ScoredQuestion {
  question: QuizQuestion;
  chosen: number;
  correct: boolean;
}

export interface QuizScore {
  score: number;
  total: number;
  percent: number;
  perQuestion: ScoredQuestion[];
}

export function scoreSection(section: QuizSection, answers: number[]): QuizScore {
  const perQuestion: ScoredQuestion[] = section.questions.map((question, i) => ({
    question,
    chosen: answers[i] ?? -1,
    correct: answers[i] === question.answerIndex,
  }));
  const score = perQuestion.filter((q) => q.correct).length;
  const total = section.questions.length;
  return { score, total, percent: Math.round((score / Math.max(total, 1)) * 100), perQuestion };
}

/** Problem-bank export in JSON (full bank) - used by trainers. */
export function bankToJson(bank: QuizBank): string {
  return JSON.stringify(bank, null, 1);
}

export function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

/** Problem-bank export as CSV: one row per question with answer + rationale. */
export function bankToCsv(bank: QuizBank): string {
  const rows = ["section,question_id,concept,difficulty,question,options,answer_index,answer_text,rationale"];
  for (const section of bank.sections) {
    for (const q of section.questions) {
      rows.push([
        csvCell(section.title),
        csvCell(q.id),
        csvCell(q.concept),
        csvCell(q.difficulty),
        csvCell(q.question),
        csvCell(q.options.join(" | ")),
        String(q.answerIndex),
        csvCell(q.options[q.answerIndex] ?? ""),
        csvCell(q.rationale),
      ].join(","));
    }
  }
  return rows.join("\n") + "\n";
}
