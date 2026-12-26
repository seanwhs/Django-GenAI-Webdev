# Part 0 — Introduction and Architecture

**Status: Completed (Part 0 of 12) | Active: Part 0 | Next: [Part 1 — Project Bootstrap](part-01-project-bootstrap.md)**

> This is part of the *AI-Native Web Development with Django* tutorial series. Each part is a
> self-contained build step with verification commands. The series mirrors the main book and
> ships a working application: **StudyForge**, an AI-augmented study-notes app.

## The Target

By the end of Part 0 you will know exactly what you are building, the stack you will build it
with, and how every part of this repository relates to the application. No code is written in
this part; Part 1 begins the build.

## The Concept

**StudyForge** is a study companion for technical learners:

- Users save **notes** (title, body, tags) — private to each user.
- AI features work on notes: **summarize**, **generate flashcards**, **quiz me**, and
  **ask my notes** (retrieval-augmented generation over the user's own notes).
- Answers stream token-by-token (Server-Sent Events).
- Slow work runs as background tasks; every AI call is metered, budgeted, and guarded.

**The stack (all FOSS except the optional hosted model API):**

| Layer | Choice | Why |
| --- | --- | --- |
| Backend | Python 3.12 + Django 6 | Batteries-included framework; proven security defaults |
| API | Django REST Framework 3.16 | Serializers, viewsets, auth, throttling |
| Data | SQLite (dev) → PostgreSQL + pgvector (prod) | Relational store; vectors for RAG |
| Cache/queue | Redis + Django 6 tasks framework | Cache AI results; run slow jobs |
| Front end | React 19 + TypeScript + Vite | Typed SPA consuming the API |
| Portal | React 19 + R3F (three.js) | The learning portal that hosts all artifacts |
| Tests | pytest (backend), Vitest + RTL (client), Playwright (E2E) | The testing pyramid |

**Architecture in one sentence:** the React client talks to a DRF API; views are thin;
all AI calls go through one service layer with three interchangeable providers
(`fake`, `local`, `hosted`); PostgreSQL stores data and vectors; a task queue and cache
keep requests fast; guardrails wrap every AI call.

```
React 19 SPA ──JSON/SSE──▶ DRF API ──▶ services (notes | ai) ──▶ PostgreSQL + pgvector
                                │                    │
                                │                    └──▶ AI provider (or FakeProvider)
                                └──▶ tasks framework ──▶ worker (background jobs)
```

## The Implementation

Nothing to implement yet — but set up your working copy of the ecosystem:

```bash
git clone <your-fork-url> django-genai-webdev
cd django-genai-webdev
npm run audit      # repository hygiene + license gates
```

The repository layout:

```
app/        StudyForge companion client (React 19 + TS) — runs live in the portal
books/      main book + companion workbook (docx/pdf)
training/   slide deck, trainer guide, student guide
tutorials/  this series
website/    the React learning portal (books, reader, mastery tracker, 3D game, live demo)
scripts/    audits and generation tooling
```

## The Verification

- [ ] You can name the four AI features and the transport each uses (JSON request, SSE stream).
- [ ] You can draw the architecture from memory: client → API → services → data/AI/queue.
- [ ] `npm run audit` exits 0 on your clone of the repository.

**Next:** [Part 1 — Project Bootstrap](part-01-project-bootstrap.md)
