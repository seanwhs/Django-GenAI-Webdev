import { useCallback, useEffect, useMemo, useState } from "react";
import { createAdapter, SandboxAdapter } from "./lib/adapters";
import type { StudyForgeApi } from "./types";
import NoteListView from "./components/NoteListView";
import NoteDetail from "./components/NoteDetail";

type Tab = "notes" | "study";

export default function App() {
  const api = useMemo<StudyForgeApi>(createAdapter, []);
  const [tab, setTab] = useState<Tab>("notes");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [version, setVersion] = useState(0);
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  // The portal embeds this app in an iframe and can reset its sandbox state.
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.data !== "studyforge:reset") return;
      void api.reset().finally(() => {
        setSelectedId(null);
        setVersion((v) => v + 1);
      });
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [api]);

  const onSaved = useCallback(() => setVersion((v) => v + 1), []);

  const sandbox = api.kind === "sandbox";

  return (
    <div className="app">
      <header className="bar">
        <h1>StudyForge Companion</h1>
        <span className="mode-badge">{sandbox ? "sandbox" : "live API"}</span>
        {sandbox && (
          <button
            className="secondary"
            onClick={() => void api.reset().finally(() => { setSelectedId(null); setVersion((v) => v + 1); })}
          >
            Reset sandbox state
          </button>
        )}
      </header>

      {sandbox && (
        <div className="banner" role="status">
          Running in client-side sandbox mode - notes are stored in this browser
          (IndexedDB) and AI answers come from the deterministic fake provider.
          {offline && " You are currently offline; the sandbox keeps working."}
        </div>
      )}

      <nav className="tabs" aria-label="Sections">
        <button className={tab === "notes" ? "active" : ""} onClick={() => setTab("notes")}>
          Notes
        </button>
        <button className={tab === "study" ? "active" : ""} onClick={() => setTab("study")} disabled={selectedId === null}>
          Study
        </button>
      </nav>

      {tab === "notes" && (
        <NoteListView
          key={version}
          api={api}
          onSaved={onSaved}
          onOpen={(id) => {
            setSelectedId(id);
            setTab("study");
          }}
        />
      )}
      {tab === "study" && selectedId !== null && (
        <NoteDetail key={`${selectedId}-${version}`} api={api as SandboxAdapter | StudyForgeApi} noteId={selectedId} />
      )}
    </div>
  );
}
