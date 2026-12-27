/** Static fallback matching game: either-order matching, attempts, reset. */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { StaticFallback } from "../src/pages/GamePage";
import { CONCEPT_PAIRS } from "../src/game/concepts";

beforeEach(() => localStorage.clear());

describe("StaticFallback", () => {
  it("matches concept-first and role-first, and counts attempts", async () => {
    const user = userEvent.setup();
    render(<StaticFallback />);
    const sse = CONCEPT_PAIRS.find((p) => p.id === "sse")!;

    // concept first, then its role
    await user.click(screen.getByTestId("static-concept-sse"));
    await user.click(screen.getByTestId("static-role-sse"));
    expect(screen.getByRole("status")).toHaveTextContent(`Matched 1 / ${CONCEPT_PAIRS.length} - Attempts: 1`);
    expect(screen.getByTestId(`static-concept-sse`)).toBeDisabled();
    expect(sse.role).toContain("stream");

    // role first, then concept
    await user.click(screen.getByTestId("static-role-orm"));
    await user.click(screen.getByTestId("static-concept-orm"));
    expect(screen.getByRole("status")).toHaveTextContent("Matched 2 / 8 - Attempts: 2");
  });

  it("a wrong pair costs an attempt, keeps playing, and reset clears everything", async () => {
    const user = userEvent.setup();
    render(<StaticFallback />);

    await user.click(screen.getByTestId("static-concept-csp"));
    await user.click(screen.getByTestId("static-role-sse")); // wrong on purpose
    expect(screen.getByRole("status")).toHaveTextContent("Matched 0 / 8 - Attempts: 1");
    expect(screen.getByTestId("static-concept-csp").textContent).toContain("CSP");
    expect(screen.getByTestId("static-concept-csp")).toBeEnabled();

    await user.click(screen.getByTestId("static-concept-csp"));
    await user.click(screen.getByTestId("static-role-csp"));
    expect(screen.getByRole("status")).toHaveTextContent("Matched 1 / 8");

    await user.click(screen.getByTestId("static-reset"));
    expect(screen.getByRole("status")).toHaveTextContent("Matched 0 / 8 - Attempts: 0");
    expect(screen.getByTestId("static-role-csp")).toBeEnabled();
  });

  it("scrambles role positions on every reset", async () => {
    const user = userEvent.setup();
    render(<StaticFallback />);
    const orderBefore = screen.getAllByTestId(/^static-role-/).map((b) => b.getAttribute("data-testid"));
    await user.click(screen.getByTestId("static-reset"));
    const orderAfter = screen.getAllByTestId(/^static-role-/).map((b) => b.getAttribute("data-testid"));
    expect(orderAfter).not.toEqual(orderBefore);
    expect([...orderAfter].sort()).toEqual([...orderBefore].sort());
  });
});
