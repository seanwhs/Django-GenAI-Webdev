/**
 * Client-side types mirroring the StudyForge API contract (Table 6.1 of the
 * main book). The Django backend and the sandbox adapter both satisfy these.
 */

export interface StudyNote {
  id: number;
  title: string;
  body: string;
  tags: string;
  tag_list: string[];
  owner: string;
  created_at: string;
  updated_at: string;
}

export interface NewNote {
  title: string;
  body: string;
  tags: string;
}

export interface Flashcard {
  id: number;
  note: number;
  question: string;
  answer: string;
  grade: number; // 0 Again, 1 Hard, 2 Good, 3 Easy
  owner: string;
  created_at: string;
}

export interface QuizQuestion {
  question: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  rationale: string;
}

export interface Quiz {
  noteId: number;
  questions: QuizQuestion[];
}

export interface QuizResult {
  score: number;
  total: number;
  perQuestion: { index: number; chosen: number; correct: boolean }[];
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface StudyForgeApi {
  readonly kind: "http" | "sandbox";
  listNotes(page?: number): Promise<Paginated<StudyNote>>;
  getNote(id: number): Promise<StudyNote>;
  createNote(note: NewNote): Promise<StudyNote>;
  deleteNote(id: number): Promise<void>;
  summarize(noteId: number): Promise<{ summary: string }>;
  listFlashcards(noteId: number): Promise<Flashcard[]>;
  setFlashcardGrade(cardId: number, grade: number): Promise<Flashcard>;
  quizMe(noteId: number): Promise<Quiz>;
  reset(): Promise<void>;
}
