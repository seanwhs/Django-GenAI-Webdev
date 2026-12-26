# Part 9 — Retrieval-Augmented Generation

**Status: Completed (Part 9 of 12) | Active: Part 9 | Next: [Part 10 — Background Tasks, Cache, Budget](part-10-tasks-cache-budget.md)**

## The Target

`ask-my-notes`: notes are chunked, embedded, and stored in pgvector; questions retrieve
top-k chunks scoped to the owner and the model answers with citations — refusing
honestly when the corpus does not contain the answer.

## The Concept

RAG is two pipelines sharing one embedding model: offline ingestion (chunk → embed →
store) and online answering (embed question → top-k by cosine distance → grounded prompt).
Retrieval is an authorization boundary — the owner filter comes before similarity. One
embedding model end to end, or the vectors are not comparable.

## The Implementation

```bash
# production-grade path: PostgreSQL with the pgvector extension
pip install pgvector django-pgvector
pip freeze > requirements.txt
# in psql: CREATE EXTENSION IF NOT EXISTS vector;
```

```python
# ai/models.py
from django.db import models
from django_pgvector.models import VectorField


class NoteEmbedding(models.Model):
    note = models.ForeignKey("notes.StudyNote", on_delete=models.CASCADE,
                             related_name="embeddings")
    chunk_index = models.PositiveIntegerField()
    content = models.TextField()                     # citations need the text
    embedding = VectorField(dimensions=1536)
    embedding_model = models.CharField(max_length=120)   # audit: one model rule
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(
            fields=["note", "chunk_index"], name="unique_chunk_per_note")]
```

```python
# ai/chunking.py
def chunk_text(text: str, target_words: int = 380, overlap_words: int = 60) -> list[str]:
    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
    chunks, current = [], ""
    for para in paragraphs:
        if current and len(current.split()) + len(para.split()) > target_words:
            chunks.append(current)
            words = current.split()
            current = " ".join(words[-overlap_words:]) + "\n\n" + para
        else:
            current = (current + "\n\n" + para).strip()
    if current:
        chunks.append(current)
    return chunks
```

```python
# ai/rag.py - retrieval scoped by owner, similarity second
from django.db import connection


def retrieve(question_embedding: list[float], k: int = 5,
             owner_id: int | None = None):
    with connection.cursor() as cur:
        cur.execute("""
            SELECT e.content, e.note_id, e.chunk_index,
                   1 - (e.embedding <=> %s::vector) AS similarity
            FROM ai_noteembedding e
            JOIN notes_studynote n ON n.id = e.note_id
            WHERE (%s IS NULL OR n.owner_id = %s)
            ORDER BY e.embedding <=> %s::vector
            LIMIT %s
        """, [question_embedding, owner_id, owner_id, question_embedding, k])
        return [{"content": r[0], "note_id": r[1], "chunk": r[2],
                 "similarity": round(r[3], 3)} for r in cur.fetchall()]
```

```python
# ai/prompts.py (fragment) - grounded answering with a verbatim refusal
RAG_SYSTEM = (
    "You are StudyForge's study assistant. Answer ONLY from the <context> passages. "
    "Cite every claim as [source N]. If the context does not contain the answer, "
    "reply exactly: \"I could not find this in your notes.\" Do not use outside knowledge."
)


def rag_user(question: str, passages: list[dict]) -> str:
    numbered = "\n\n".join(
        f'<context id="{i+1}" note="{p["note_id"]}/{p["chunk"]}">{p["content"]}</context>'
        for i, p in enumerate(passages))
    return f"<question>{question}</question>\n\n{numbered}"
```

```python
# ai/api.py - the endpoint (registered under the router)
from rest_framework.decorators import api_view
from rest_framework.response import Response
from .embeddings import embed
from .rag import retrieve
from .services import get_provider, answer_with_context


@api_view(["POST"])
def ask_my_notes(request):
    question = (request.data.get("question") or "").strip()
    if not question:
        return Response({"detail": "question is required"}, status=400)
    passages = retrieve(embed(question), k=5, owner_id=request.user.id)
    result = answer_with_context(get_provider(), question, passages)
    return Response({
        "answer": result.text,
        "sources": [{"note": p["note_id"], "chunk": p["chunk"],
                     "similarity": p["similarity"]} for p in passages],
    })
```

## The Verification

- [ ] Ingest 30 notes; ask a question answered by exactly one note → citation `[source N]` resolves to it.
- [ ] Ask about a topic absent from the corpus → the exact refusal sentence.
- [ ] Delete a note → its chunks vanish (cascade) and no longer surface.
- [ ] User B's questions never retrieve user A's chunks (owner-scoped retrieval).
- [ ] `python scripts/score_retrieval.py golden_set.json` prints hit@5 ≥ 0.8.

**Companion:** main book Chapter 11; Workbook Lab 8 and Pitfall Trap 6 (unscoped retrieval).
**Next:** [Part 10 — Background Tasks, Cache, Budget](part-10-tasks-cache-budget.md)
