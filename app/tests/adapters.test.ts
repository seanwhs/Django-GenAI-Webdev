/**
 * Sandbox adapter + fake provider + quiz scoring: the offline heart of the
 * reference app. These tests mirror the book's Chapter 14 service tests.
 */
import { describe, expect, it } from "vitest";
import {
  fakeProvider,
  SandboxAdapter,
  scoreQuiz,
} from "../src/lib/adapters";

const NOTE = {
  title: "HTTP basics",
  body: "HTTP is a request/response protocol.\n\nGET requests must be safe.\n\nStatus codes summarize outcomes.",
  tags: "http, web",
};

describe("fakeProvider", () => {
  it("summarizes one bullet per paragraph, capped at three", () => {
    const summary = fakeProvider.summarize(NOTE.body);
    const lines = summary.split("\n").filter((l) => l.startsWith("- "));
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("HTTP is a request/response protocol");
  });

  it("never crashes on an empty note", () => {
    expect(fakeProvider.summarize("")).toBe("- (empty note)");
  });
});

describe("SandboxAdapter", () => {
  it("round-trips create -> get -> list -> delete", async () => {
    const api = new SandboxAdapter();
    const created = await api.createNote(NOTE);
    expect(created.id).toBeGreaterThan(0);
    expect(created.tag_list).toEqual(["http", "web"]);

    const fetched = await api.getNote(created.id);
    expect(fetched.title).toBe("HTTP basics");

    const page = await api.listNotes();
    expect(page.count).toBe(1);
    expect(page.results[0].title).toBe("HTTP basics");

    await api.deleteNote(created.id);
    const after = await api.listNotes();
    expect(after.count).toBe(0);
  });

  it("rejects short titles with a 400 (the form rule lives at the seam too)", async () => {
    const api = new SandboxAdapter();
    await expect(api.createNote({ ...NOTE, title: "ab" })).rejects.toThrow(
      /Title too short/,
    );
  });

  it("404s foreign/missing ids instead of leaking", async () => {
    const api = new SandboxAdapter();
    await expect(api.getNote(999)).rejects.toThrow(/not found/);
    await expect(api.deleteNote(999)).rejects.toThrow(/not found/);
    await expect(api.listFlashcards(999)).rejects.toThrow(/not found/);
  });

  it("summarizes deterministically", async () => {
    const api = new SandboxAdapter();
    const a = await api.createNote(NOTE);
    const first = await api.summarize(a.id);
    const second = await api.summarize(a.id);
    expect(first.summary).toBe(second.summary);
    expect(first.summary.split("\n")).toHaveLength(3);
  });

  it("generates a schema-shaped quiz (5 questions max, 4 options)", async () => {
    const api = new SandboxAdapter();
    const a = await api.createNote({ ...NOTE, body: "P1\n\nP2\n\nP3\n\nP4\n\nP5\n\nP6" });
    const quiz = await api.quizMe(a.id);
    expect(quiz.questions.length).toBe(5);
    for (const q of quiz.questions) {
      expect(q.options).toHaveLength(4);
      expect([0, 1, 2, 3]).toContain(q.answerIndex);
      expect(q.rationale.length).toBeGreaterThan(0);
    }
  });

  it("validates flashcard grade bounds with a 400", async () => {
    const api = new SandboxAdapter();
    const a = await api.createNote(NOTE);
    const cards = await api.listFlashcards(a.id); // auto-derives on first call
    expect(cards.length).toBeGreaterThan(0);
    const card = cards[0];
    await expect(api.setFlashcardGrade(card.id, 9)).rejects.toThrow(
      /grade must be an integer 0-3/,
    );
    const graded = await api.setFlashcardGrade(card.id, 3);
    expect(graded.grade).toBe(3);
  });

  it("reset clears all sandbox state", async () => {
    const api = new SandboxAdapter();
    await api.createNote(NOTE);
    await api.reset();
    const page = await api.listNotes();
    expect(page.count).toBe(0);
  });
});

describe("scoreQuiz", () => {
  const quiz = fakeProvider.quiz(1, "Alpha paragraph\n\nBeta paragraph");
  it("scores chosen answers against answerIndex", () => {
    const result = scoreQuiz(quiz, [0, 1]);
    expect(result.total).toBe(2);
    expect(result.score).toBe(1);
    expect(result.perQuestion[0].correct).toBe(true);
    expect(result.perQuestion[1].correct).toBe(false);
  });

  it("treats unanswered questions as incorrect, not as a crash", () => {
    const result = scoreQuiz(quiz, [0]);
    expect(result.perQuestion[1].chosen).toBe(-1);
    expect(result.perQuestion[1].correct).toBe(false);
    expect(result.score).toBe(1);
  });
});
