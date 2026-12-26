import { useEffect, useState } from "react";
import type { NewNote, StudyForgeApi, StudyNote } from "../types";

interface Props {
  api: StudyForgeApi;
  onSaved: () => void;
  onOpen: (id: number) => void;
}

/** The three-UI-states rule from Chapter 7, applied verbatim: every fetch
 * path renders exactly one of loading / error / empty / success. */
export default function NoteListView({ api, onSaved, onOpen }: Props) {
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<NewNote>({ title: "", body: "", tags: "" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .listNotes()
      .then((page) => {
        if (alive) setNotes(page.results);
      })
      .catch((e: Error) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [api]);

  async function save() {
    setSaving(true);
    setFormError(null);
    try {
      const created = await api.createNote(draft);
      setDraft({ title: "", body: "", tags: "" });
      onSaved();
      setNotes((prev) => [created, ...prev]);
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-label="Notes">
      <div className="card">
        <h3>New note</h3>
        <input
          aria-label="Title"
          placeholder="Title (at least 3 characters)"
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        />
        <textarea
          aria-label="Body"
          rows={4}
          placeholder="Paste or write your study material. Blank lines separate paragraphs - the fake provider summarizes one bullet per paragraph."
          value={draft.body}
          onChange={(e) => setDraft({ ...draft, body: e.target.value })}
        />
        <input
          aria-label="Tags"
          placeholder="Tags, comma-separated (e.g. django, orm)"
          value={draft.tags}
          onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
        />
        {formError && (
          <p className="error" role="alert">
            {formError}
          </p>
        )}
        <button onClick={() => void save()} disabled={saving || draft.title.trim().length === 0}>
          {saving ? "Saving..." : "Save note"}
        </button>
      </div>

      {loading && <p className="status" role="status">Loading notes...</p>}
      {error && (
        <p className="error" role="alert">
          Could not load notes: {error}
        </p>
      )}
      {!loading && !error && notes.length === 0 && (
        <p className="status">No notes yet - create your first one above.</p>
      )}
      {notes.map((note) => (
        <div className="card" key={note.id}>
          <h3>{note.title}</h3>
          <p>{note.body.slice(0, 140)}{note.body.length > 140 ? "..." : ""}</p>
          <p className="meta">
            {note.tag_list.join(", ") || "no tags"} - updated{" "}
            {new Date(note.updated_at).toLocaleString()}
          </p>
          <div className="chip-row">
            <button className="secondary" onClick={() => onOpen(note.id)}>
              Open in Study
            </button>
            <button
              className="ghost"
              onClick={() => {
                void api.deleteNote(note.id).then(onSaved).catch((e: Error) => setError(e.message));
              }}
            >
              Delete
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}
