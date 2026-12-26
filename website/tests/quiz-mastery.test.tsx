/** Quiz scoring component test + mastery page import/export round-trip. */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import QuizPage from "../src/pages/QuizPage";
import MasteryPage from "../src/pages/MasteryPage";
import { scoreSection, type QuizBank } from "../src/lib/quiz";
import bank from "../public/content/quiz-bank.json";

const BANK = bank as unknown as QuizBank;

beforeEach(() => {
  localStorage.clear();
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    if (String(input).includes("quiz-bank.json")) {
      return new Response(JSON.stringify(BANK), { status: 200 });
    }
    return realFetch(input);
  }) as typeof fetch;
});

describe("scoreSection (pure scoring)", () => {
  it("scores every section in the shipped bank correctly", () => {
    for (const section of BANK.sections) {
      const answers = section.questions.map((q) => q.answerIndex);
      const result = scoreSection(section, answers);
      expect(result.score).toBe(result.total);
      expect(result.percent).toBe(100);
      for (const per of result.perQuestion) expect(per.correct).toBe(true);
    }
  });

  it("marks wrong answers and computes the percent", () => {
    const section = BANK.sections[0];
    const result = scoreSection(section, section.questions.map(() => 3));
    expect(result.score).toBeLessThan(result.total);
    expect(result.percent).toBe(Math.round((result.score / result.total) * 100));
  });
});

describe("QuizPage", () => {
  it("renders sections, records the score to the mastery tracker, and shows explanations", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <QuizPage />
      </MemoryRouter>,
    );
    const firstSection = BANK.sections[0];
    expect(await screen.findByText(firstSection.title)).toBeInTheDocument();

    // answer all questions correctly
    for (let qi = 0; qi < firstSection.questions.length; qi += 1) {
      await user.click(screen.getByTestId(`quiz-option-${qi}-${firstSection.questions[qi].answerIndex}`));
    }
    await user.click(screen.getByTestId("quiz-submit"));

    const banner = await screen.findByRole("status");
    expect(banner).toHaveTextContent(new RegExp(`Score: ${firstSection.questions.length}`));

    // explanation for the first question is now visible (prefix + rationale)
    expect(screen.getByText(/GET is defined as safe/)).toBeInTheDocument();

    // mastery record written with timestamp
    const raw = localStorage.getItem("dgw.mastery.v1");
    expect(raw).toBeTruthy();
    const record = JSON.parse(raw!).quiz[firstSection.id];
    expect(record.score).toBe(firstSection.questions.length);
    expect(record.total).toBe(firstSection.questions.length);
    expect(record.timestamp).toBeTruthy();
    await waitFor(() => expect(record.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/));
  });

  it("disables submit until every question is answered", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <QuizPage />
      </MemoryRouter>,
    );
    await screen.findByText(BANK.sections[0].title);
    expect(screen.getByTestId("quiz-submit")).toBeDisabled();
    await user.click(screen.getByTestId("quiz-option-0-0"));
    expect(screen.getByTestId("quiz-submit")).toBeDisabled();
    await user.click(screen.getByTestId("quiz-option-1-0"));
    await user.click(screen.getByTestId("quiz-option-2-1"));
    await user.click(screen.getByTestId("quiz-option-3-2"));
    await user.click(screen.getByTestId("quiz-option-4-1"));
    expect(screen.getByTestId("quiz-submit")).toBeEnabled();
  });
});

describe("MasteryPage", () => {
  it("shows stats, toggles a lab, and resets", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MasteryPage />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("stat-labs")).toHaveTextContent("0/12");
    await user.click(screen.getByTestId("lab-lab-3"));
    expect(screen.getByTestId("stat-labs")).toHaveTextContent("1/12");
    await user.click(screen.getByRole("button", { name: /reset tracker/i }));
    expect(screen.getByTestId("stat-labs")).toHaveTextContent("0/12");
  });

  it("imports a pasted export and rejects garbage with a readable error", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MasteryPage />
      </MemoryRouter>,
    );
    const area = screen.getByTestId("mastery-import");
    fireEvent.change(area, {
      target: { value: JSON.stringify({ version: 1, visited: { home: "2026-01-01T00:00:00Z" } }) },
    });
    await user.click(screen.getByRole("button", { name: /import json/i }));
    expect(screen.getByRole("status")).toHaveTextContent(/Import succeeded/);
    expect(screen.getByTestId("stat-visited")).toHaveTextContent("1");

    fireEvent.change(area, { target: { value: "{version: nope}" } });
    await user.click(screen.getByRole("button", { name: /import json/i }));
    expect(screen.getByRole("status")).toHaveTextContent(/not valid JSON|expected an object/);
  });
});
