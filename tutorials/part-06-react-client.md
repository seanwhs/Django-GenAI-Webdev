# Part 6 — React Client

**Status: Completed (Part 6 of 12) | Active: Part 6 | Next: [Part 7 — AI Foundations and the Service Layer](part-07-ai-service-layer.md)**

## The Target

A typed React 19 client (Vite) that logs in with token auth and lists, creates, and
deletes notes through the Part 5 API — with loading, error, and empty states on every
fetch. This is exactly the reference application in `app/` of the repository.

## The Concept

One module owns HTTP (`api/client.ts`): auth header, error interpretation, 401 handling.
Components never call `fetch` directly. The three UI states — loading, error, empty —
are first-class; components that only handle success are where "the page went blank"
bugs live.

## The Implementation

```bash
npm create vite@latest frontend -- --template react-ts
cd frontend && npm install
```

```ts
// src/types.ts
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

export interface NewNote { title: string; body: string; tags: string }

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
```

```ts
// src/api/client.ts
import type { NewNote, Paginated, StudyNote } from "../types";

const BASE = import.meta.env.VITE_API_BASE ?? "/api";
let token = localStorage.getItem("sf_token") ?? "";

export function setToken(next: string) {
  token = next;
  if (next) localStorage.setItem("sf_token", next);
  else localStorage.removeItem("sf_token");
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Token ${token}` } : {}),
      ...init.headers,
    },
  });
  if (res.status === 401) {
    setToken("");
    throw new Error("Not signed in");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? JSON.stringify(body));
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export const notesApi = {
  list: (page = 1) => api<Paginated<StudyNote>>(`/notes/?page=${page}`),
  create: (note: NewNote) =>
    api<StudyNote>("/notes/", { method: "POST", body: JSON.stringify(note) }),
  remove: (id: number) => api<void>(`/notes/${id}/`, { method: "DELETE" }),
};
```

```tsx
// src/components/NotesList.tsx
import { useEffect, useState } from "react";
import { notesApi } from "../api/client";
import type { StudyNote } from "../types";

export default function NotesList() {
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    notesApi.list()
      .then((page) => { if (alive) setNotes(page.results); })
      .catch((e: Error) => { if (alive) setError(e.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  if (loading) return <p role="status">Loading notes...</p>;
  if (error) return <p role="alert">Could not load notes: {error}</p>;
  if (notes.length === 0) return <p>No notes yet - create your first one.</p>;
  return (
    <ul className="notes">
      {notes.map((n) => (
        <li key={n.id}><strong>{n.title}</strong> - {n.tag_list.join(", ")}</li>
      ))}
    </ul>
  );
}
```

## The Verification

- [ ] `npm run dev` serves the client; login stores the token; notes render from Django.
- [ ] Creating a note server-side appears client-side; deleting works without a reload.
- [ ] Stop Django mid-use: the client shows the error state, not a blank screen.
- [ ] `npx tsc --noEmit` passes (types match the contract).

**Companion:** main book Chapter 7; Workbook Lab 5. The finished version of this part
ships as `app/` in the repository (with the sandbox adapter for offline mode).
**Next:** [Part 7 — AI Foundations and the Service Layer](part-07-ai-service-layer.md)
