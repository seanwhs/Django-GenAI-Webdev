/** Component tests: the three-UI-states rule and the sandbox banner/reset. */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../src/App";
import NoteListView from "../src/components/NoteListView";
import { SandboxAdapter } from "../src/lib/adapters";

describe("NoteListView", () => {
  it("shows the empty state when there are no notes", async () => {
    render(<NoteListView api={new SandboxAdapter()} onSaved={() => {}} onOpen={() => {}} />);
    expect(screen.getByRole("status")).toHaveTextContent(/loading/i);
    await waitFor(() =>
      expect(screen.getByText(/no notes yet/i)).toBeInTheDocument(),
    );
  });

  it("creates a note and shows it (success path)", async () => {
    const user = userEvent.setup();
    const api = new SandboxAdapter();
    render(<NoteListView api={api} onSaved={() => {}} onOpen={() => {}} />);
    await user.type(screen.getByLabelText("Title"), "Django models");
    await user.type(screen.getByLabelText("Body"), "Models are contracts.");
    await user.click(screen.getByRole("button", { name: /save note/i }));
    await waitFor(() =>
      expect(screen.getByText("Django models")).toBeInTheDocument(),
    );
    const page = await api.listNotes();
    expect(page.count).toBe(1);
  });

  it("surfaces validation errors instead of failing silently", async () => {
    const user = userEvent.setup();
    render(<NoteListView api={new SandboxAdapter()} onSaved={() => {}} onOpen={() => {}} />);
    await user.type(screen.getByLabelText("Title"), "ab");
    await user.type(screen.getByLabelText("Body"), "x");
    await user.click(screen.getByRole("button", { name: /save note/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Title too short/);
  });
});

describe("App shell (sandbox mode)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders the sandbox banner and reset control", async () => {
    render(<App />);
    expect(screen.getByText(/client-side sandbox mode/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /reset sandbox state/i })).toBeInTheDocument();
    expect(screen.getByText("StudyForge Companion")).toBeInTheDocument();
  });

  it("create -> open in study -> summarize round-trip through the UI", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText("Title"), "RAG notes");
    await user.type(screen.getByLabelText("Body"), "Chunking splits documents.\n\nEmbeddings map text to vectors.");
    await user.click(screen.getByRole("button", { name: /save note/i }));
    await user.click(await screen.findByRole("button", { name: /open in study/i }));

    await user.click(screen.getByRole("tab", { name: /summarize/i }));
    await user.click(screen.getByRole("button", { name: /generate summary/i }));
    await waitFor(() =>
      expect(screen.getByText(/Chunking splits documents/)).toBeInTheDocument(),
    );

    // quiz tab works end-to-end with the fake provider
    await user.click(screen.getByRole("tab", { name: /quiz me/i }));
    await user.click(screen.getByRole("button", { name: /generate quiz/i }));
    const submit = await screen.findByRole("button", { name: /submit answers/i });
    expect(submit).toBeDisabled(); // unanswered questions cannot submit
  });

  it("responds to the portal's reset message", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText("Title"), "To be reset");
    await user.type(screen.getByLabelText("Body"), "content");
    await user.click(screen.getByRole("button", { name: /save note/i }));
    await waitFor(() => expect(screen.getByText("To be reset")).toBeInTheDocument());

    window.postMessage("studyforge:reset", "*");
    await waitFor(() =>
      expect(screen.getByText(/no notes yet/i)).toBeInTheDocument(),
      { timeout: 2000 },
    );
  });
});
