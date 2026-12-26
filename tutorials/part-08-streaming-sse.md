# Part 8 — Streaming with SSE

**Status: Completed (Part 8 of 12) | Active: Part 8 | Next: [Part 9 — Retrieval-Augmented Generation](part-09-rag.md)**

## The Target

An async Django view streaming summary tokens over Server-Sent Events, and the client
reader that renders them live — with a watchdog so the UI can never hang.

## The Concept

SSE is one-way HTTP: the response stays open (`text/event-stream`) and the server writes
`data: ...` frames as chunks arrive. Declaring the view `async def` releases the worker
while awaiting the provider. Authorization happens **before** the first frame; a terminal
`done` frame gives the client a definite end; the client's `AbortController` is a 30-second
watchdog, not decoration.

## The Implementation

```python
# ai/streams.py - the provider-side async generator (behind the same seam)
import asyncio
from collections.abc import AsyncIterator


async def stream_summary(provider, body: str) -> AsyncIterator[str]:
    """Yield text deltas. The fake provider demonstrates real pacing;
    the hosted provider streams from the model API."""
    if provider.__class__.__name__ == "FakeProvider":
        words = provider.complete("summarize", "s", body).text.split()
        for i in range(0, len(words), 3):
            yield " ".join(words[i:i + 3]) + " "
            await asyncio.sleep(0.05)
    else:
        # real providers: use their streaming endpoint (SSE) and yield deltas
        async for delta in provider.stream("summarize", "s", body):
            yield delta
```

```python
# ai/views.py
import json
from django.contrib.auth.decorators import login_required
from django.http import Http404, StreamingHttpResponse
from notes.models import StudyNote
from .services import get_provider
from .streams import stream_summary


@login_required
async def stream_note_summary(request, note_id: int):
    note = await StudyNote.objects.filter(owner=request.user, pk=note_id).afirst()
    if note is None:
        raise Http404

    async def event_stream():
        try:
            async for delta in stream_summary(get_provider(), note.body):
                yield f"data: {json.dumps({'delta': delta})}\n\n"
        except Exception:
            yield f"data: {json.dumps({'error': 'generation failed'})}\n\n"
            return
        yield f"data: {json.dumps({'done': True})}\n\n"

    response = StreamingHttpResponse(event_stream(), content_type="text/event-stream")
    response["Cache-Control"] = "no-cache"
    response["X-Accel-Buffering"] = "no"   # nginx: do not buffer
    return response
```

```python
# ai/urls.py + config/urls.py (fragments)
from django.urls import path
from . import views

app_name = "ai"
urlpatterns = [
    path("notes/<int:note_id>/summary/stream/",
         views.stream_note_summary, name="summary-stream"),
]
# config/urls.py: path("ai/", include("ai.urls")),
```

```ts
// frontend/src/api/stream.ts - the client reader with a watchdog
export async function streamSummary(
  noteId: number,
  onDelta: (t: string) => void,
  onDone: () => void,
  onError: (m: string) => void,
): Promise<void> {
  const controller = new AbortController();
  const watchdog = setTimeout(() => controller.abort(), 30_000);
  try {
    const res = await fetch(`/ai/notes/${noteId}/summary/stream/`, {
      method: "POST",
      headers: { Authorization: `Token ${localStorage.getItem("sf_token")}` },
      signal: controller.signal,
    });
    if (!res.ok || !res.body) throw new Error(`stream failed: ${res.status}`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      for (const frame of buffer.split("\n\n")) {
        if (!frame.startsWith("data: ")) continue;
        const payload = JSON.parse(frame.slice(6));
        if (payload.delta) onDelta(payload.delta);
        if (payload.error) onError(payload.error);
        if (payload.done) onDone();
      }
      buffer = buffer.slice(buffer.lastIndexOf("\n\n") + 2);
    }
  } catch (e) {
    onError(e instanceof Error ? e.message : "stream error");
  } finally {
    clearTimeout(watchdog);
  }
}
```

## The Verification

```bash
curl -N -X POST http://127.0.0.1:8000/ai/notes/1/summary/stream/ \
     -H "Authorization: Token $TOKEN" | head -5
```

- [ ] Frames arrive paced (~50ms with the fake); a terminal `done` frame closes the stream.
- [ ] Another user's note id → 404 **before any frames**.
- [ ] Kill the server mid-stream: the client watchdog fires within 30s and shows retry.
- [ ] Client test: frames split across network chunks lose no tokens (buffer parser test).

**Companion:** main book Chapter 10; Workbook Lab 7 and Pitfall Trap 5 (buffer bug).
**Next:** [Part 9 — Retrieval-Augmented Generation](part-09-rag.md)
