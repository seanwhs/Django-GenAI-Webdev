/**
 * The adapter seam from Chapter 9 of the book, in TypeScript: one interface,
 * three kinds of transport. `HttpAdapter` talks to a real Django REST
 * backend; `SandboxAdapter` implements the same interface entirely in the
 * browser (IndexedDB + a deterministic fake provider) so the app runs
 * offline - in the portal's live demo, in tests, and in classrooms.
 */
import type {
  Flashcard,
  NewNote,
  Paginated,
  Quiz,
  QuizQuestion,
  StudyForgeApi,
  StudyNote,
} from "../types";
import { clearStore, deleteRow, getAll, getOne, putRow } from "./db";

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

const DEMO_USER = "sandbox-user";

function stampNote(note: NewNote & { id?: number }): StudyNote {
  const now = new Date().toISOString();
  return {
    id: note.id ?? 0,
    title: note.title,
    body: note.body,
    tags: note.tags,
    tag_list: note.tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    owner: DEMO_USER,
    created_at: now,
    updated_at: now,
  };
}

/** Deterministic fake provider (Chapter 9): bullets, cards, and a quiz
 * derived purely from the note text - no network, no model, no randomness. */
export const fakeProvider = {
  summarize(body: string): string {
    const lines = body
      .split(/\n\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
    const bullets = lines.slice(0, 3).map((l) => `- ${l.slice(0, 80)}`);
    return bullets.length ? bullets.join("\n") : "- (empty note)";
  },

  flashcards(noteId: number, body: string): Flashcard[] {
    const lines = body.split(/\n\n+/).filter(Boolean);
    return lines.slice(0, 4).map((line, i) => ({
      id: -(noteId * 100 + i), // negative: derived, not yet persisted
      note: noteId,
      question: `Which statement matches: "${line.slice(0, 60)}"?`,
      answer: line.slice(0, 200),
      grade: 0,
      owner: DEMO_USER,
      created_at: new Date().toISOString(),
    }));
  },

  quiz(noteId: number, body: string): Quiz {
    const lines = body.split(/\n\n+/).filter(Boolean).slice(0, 5);
    const distractors = [
      "Unrelated claim A",
      "Unrelated claim B",
      "Unrelated claim C",
    ];
    const questions: QuizQuestion[] = lines.map((line, i) => ({
      question: `Which statement appears in note #${noteId}? (item ${i + 1})`,
      options: [line.slice(0, 120), ...distractors] as QuizQuestion["options"],
      answerIndex: 0,
      rationale: "It is the line taken verbatim from the note.",
    }));
    return { noteId, questions };
  },
};

export function scoreQuiz(
  quiz: Quiz,
  answers: number[],
): { score: number; total: number; perQuestion: { index: number; chosen: number; correct: boolean }[] } {
  const perQuestion = quiz.questions.map((q, i) => ({
    index: i,
    chosen: answers[i] ?? -1,
    correct: answers[i] === q.answerIndex,
  }));
  return {
    score: perQuestion.filter((p) => p.correct).length,
    total: quiz.questions.length,
    perQuestion,
  };
}

/** HTTP transport against the Django REST backend (Chapters 6-7). */
export class HttpAdapter implements StudyForgeApi {
  readonly kind = "http" as const;

  constructor(
    private readonly base: string,
    private readonly token: string = "",
  ) {}

  private async req<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`${this.base}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(this.token ? { Authorization: `Token ${this.token}` } : {}),
        ...init.headers,
      },
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new ApiError(body.detail ?? `request failed: ${res.status}`, res.status);
    }
    return (res.status === 204 ? undefined : await res.json()) as T;
  }

  listNotes(page = 1) {
    return this.req<Paginated<StudyNote>>(`/api/notes/?page=${page}`);
  }
  getNote(id: number) {
    return this.req<StudyNote>(`/api/notes/${id}/`);
  }
  createNote(note: NewNote) {
    return this.req<StudyNote>("/api/notes/", { method: "POST", body: JSON.stringify(note) });
  }
  async deleteNote(id: number) {
    await this.req<void>(`/api/notes/${id}/`, { method: "DELETE" });
  }
  summarize(noteId: number) {
    return this.req<{ summary: string }>(`/api/notes/${noteId}/summarize/`, { method: "POST" });
  }
  listFlashcards(noteId: number) {
    return this.req<Flashcard[]>(`/api/notes/${noteId}/cards/`);
  }
  setFlashcardGrade(cardId: number, grade: number) {
    return this.req<Flashcard>(`/api/cards/${cardId}/`, {
      method: "PATCH",
      body: JSON.stringify({ grade }),
    });
  }
  async quizMe(noteId: number) {
    const data = await this.req<{ questions: QuizQuestion[] }>(`/api/notes/${noteId}/quiz-me/`, {
      method: "POST",
    });
    return { noteId, questions: data.questions };
  }
  async reset(): Promise<void> {
    // server state is not reset from the client; callers see the banner instead
    throw new ApiError("reset is only available in sandbox mode", 400);
  }
}

/** Client-side transport: IndexedDB storage + the deterministic fake provider. */
export class SandboxAdapter implements StudyForgeApi {
  readonly kind = "sandbox" as const;

  async listNotes(page = 1): Promise<Paginated<StudyNote>> {
    const rows = await getAll<StudyNote>("notes");
    rows.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    const pageSize = 20;
    return {
      count: rows.length,
      next: null,
      previous: null,
      results: rows.slice((page - 1) * pageSize, page * pageSize),
    };
  }

  async getNote(id: number): Promise<StudyNote> {
    const row = await getOne<StudyNote>("notes", id);
    if (!row) throw new ApiError("note not found", 404);
    return row;
  }

  async createNote(note: NewNote): Promise<StudyNote> {
    if (note.title.trim().length < 3) throw new ApiError("Title too short.", 400);
    const { id: _placeholder, ...storable } = stampNote(note);
    void _placeholder; // let IndexedDB's autoIncrement assign the real id
    return putRow<Omit<StudyNote, "id">>("notes", storable);
  }

  async deleteNote(id: number): Promise<void> {
    const row = await getOne<StudyNote>("notes", id);
    if (!row) throw new ApiError("note not found", 404);
    await deleteRow("notes", id);
  }

  async summarize(noteId: number): Promise<{ summary: string }> {
    const note = await this.getNote(noteId);
    return { summary: fakeProvider.summarize(note.body) };
  }

  async listFlashcards(noteId: number): Promise<Flashcard[]> {
    const note = await this.getNote(noteId); // 404 on foreign/missing ids
    const cards = await getAll<Flashcard>("cards");
    let mine = cards.filter((c) => c.note === noteId);
    if (mine.length === 0) {
      // First visit: derive deterministic cards from the note body (the
      // sandbox twin of the 202 flashcard job) and persist them once.
      mine = [];
      for (const card of fakeProvider.flashcards(noteId, note.body)) {
        const { id: _derived, ...storable } = card;
        void _derived;
        mine.push(await putRow<Omit<Flashcard, "id">>("cards", storable));
      }
    }
    return mine;
  }

  async setFlashcardGrade(cardId: number, grade: number): Promise<Flashcard> {
    const card = await getOne<Flashcard>("cards", cardId);
    if (!card) throw new ApiError("card not found", 404);
    if (!Number.isInteger(grade) || grade < 0 || grade > 3) {
      throw new ApiError("grade must be an integer 0-3", 400);
    }
    return putRow("cards", { ...card, grade });
  }

  async quizMe(noteId: number): Promise<Quiz> {
    const note = await this.getNote(noteId);
    return fakeProvider.quiz(noteId, note.body);
  }

  async reset(): Promise<void> {
    await clearStore("notes");
    await clearStore("cards");
  }
}

/** Choose the transport the same way the Django service layer does: one
 * variable. URL param wins (the portal uses ?adapter=sandbox), then build
 * env, then sandbox as the offline-safe default. */
export function createAdapter(): StudyForgeApi {
  const params = new URLSearchParams(window.location.search);
  const forced = params.get("adapter");
  const base = import.meta.env.VITE_API_BASE ?? "";
  if (forced !== "sandbox" && base) {
    return new HttpAdapter(base.replace(/\/$/, ""));
  }
  return new SandboxAdapter();
}
