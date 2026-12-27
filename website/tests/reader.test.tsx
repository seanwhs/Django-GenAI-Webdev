/** Reader component tests: search, filters, and persisted rigor toggles. */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import ReaderPage, { loadRigor } from "../src/pages/ReaderPage";
import type { DocContent } from "../src/lib/api";

const DOC: DocContent = {
  id: "main-book",
  label: "Main book",
  title: "AI-Native Web Development with Django",
  chapters: [
    {
      id: "ch09",
      num: 9,
      title: "Chapter 9. The AI Service Layer",
      blocks: [
        { t: "p", x: "The seam is the architecture: one interface, three providers." },
        {
          t: "code",
          lang: "python",
          lines: ["def get_provider() -> ChatProvider:", "    return FakeProvider()"],
        },
        { t: "h2", x: "9.6 Going Deeper (Analytical): backoff with jitter" },
        { t: "p", x: "Retries spread out with full jitter to avoid thundering herds." },
        { t: "h2", x: "13.6 Going Deeper (Deep-Dive): threat model" },
        { t: "p", x: "Actors, assets, entry points, mitigations - reviewable security." },
      ],
    },
  ],
};

function renderReader() {
  return render(
    <MemoryRouter initialEntries={["/read/main-book/ch09"]}>
      <ReaderPage />
    </MemoryRouter>,
  );
}

// The page fetches by docId; mock the network for the fixture above.
beforeEach(() => {
  localStorage.clear();
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("main-book.json")) {
      return new Response(JSON.stringify(DOC), { status: 200 });
    }
    return realFetch(input);
  }) as typeof fetch;
});

describe("ReaderPage", () => {
  it("renders the chapter and all blocks by default", async () => {
    renderReader();
    expect(await screen.findByRole("heading", { name: /Chapter 9. The AI Service Layer/ })).toBeInTheDocument();
    expect(screen.getByText(/The seam is the architecture/)).toBeInTheDocument();
    expect(screen.getByTestId("code-block")).toBeInTheDocument();
    expect(screen.getAllByText(/Going Deeper/).length).toBe(2);
  });

  it("search filters blocks and reports per-chapter hits", async () => {
    const user = userEvent.setup();
    renderReader();
    await screen.findByRole("heading", { name: /Chapter 9/ });
    await user.type(screen.getByTestId("reader-search"), "jitter");
    // matching prose stays, unrelated prose is filtered out
    expect(screen.getByText(/Retries spread out/)).toBeInTheDocument();
    expect(screen.queryByText(/The seam is the architecture/)).not.toBeInTheDocument();
  });

  it("type filter narrows to code only", async () => {
    const user = userEvent.setup();
    renderReader();
    await screen.findByRole("heading", { name: /Chapter 9/ });
    await user.selectOptions(screen.getByTestId("reader-type-filter"), "code");
    expect(screen.getByTestId("code-block")).toBeInTheDocument();
    expect(screen.queryByText(/The seam is the architecture/)).not.toBeInTheDocument();
    expect(screen.queryAllByText(/Going Deeper/).length).toBe(0);
  });

  it("rigor toggles hide sections and persist between visits", async () => {
    const user = userEvent.setup();
    renderReader();
    await screen.findByRole("heading", { name: /Chapter 9/ });

    await user.click(screen.getByTestId("rigor-analytical"));
    await user.click(screen.getByTestId("rigor-deep"));
    expect(screen.queryAllByText(/Going Deeper/).length).toBe(0);

    const saved = loadRigor();
    expect(saved.analytical).toBe(false);
    expect(saved.deep).toBe(false);
    expect(saved.applied).toBe(true);
  });

  it("keeps the GitHub Pages base path on every internal anchor (Link, not bare href)", async () => {
    // Regression: reader/tutorial once used raw <a href="/read/...">, which
    // dropped the deploy sub-path (seanwhs.github.io/<repo>/) and 404d.
    render(
      <MemoryRouter basename="/Django-GenAI-Webdev" initialEntries={["/Django-GenAI-Webdev/read/main-book/ch09"]}>
        <ReaderPage />
      </MemoryRouter>,
    );
    await screen.findByRole("heading", { name: /Chapter 9/ });

    expect(screen.getByTestId("doc-link-main-book")).toHaveAttribute("href", "/Django-GenAI-Webdev/read/main-book");
    const chapterAnchors = [...document.querySelectorAll("a")].filter((a) =>
      a.getAttribute("href")?.includes("/read/main-book/ch"),
    );
    expect(chapterAnchors.length).toBeGreaterThan(0);
    for (const a of chapterAnchors)
      expect(a.getAttribute("href")?.startsWith("/Django-GenAI-Webdev/")).toBe(true);
  });
});
