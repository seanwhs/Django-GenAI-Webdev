# Part 10 — Background Tasks, Cache, Budget

**Status: Completed (Part 10 of 12) | Active: Part 10 | Next: [Part 11 — Security and Guardrails](part-11-security-guardrails.md)**

## The Target

Slow AI work moves off the request path with Django 6's tasks framework (202 responses
with job records), repeated AI results are served from a content-addressed cache, and a
daily token budget fails closed with a clean 429.

## The Concept

Anything slower than ~2 seconds that the user need not watch complete belongs in a task.
Django 6 ships the canonical API: `@task` to declare, `.enqueue()` to submit; production
needs a durable backend (django-tasks' DatabaseBackend, or a broker queue such as
Celery/RQ). Jobs must be **idempotent** — at-least-once execution means running twice
must converge. Caching keys off content hashes so edits invalidate themselves; budgets
turn cost into arithmetic you can defend.

## The Implementation

```python
# ai/models.py (add)
class FlashcardJob(models.Model):
    STATUS = [("queued", "queued"), ("running", "running"),
              ("done", "done"), ("failed", "failed"), ("cancelled", "cancelled")]
    note = models.ForeignKey("notes.StudyNote", on_delete=models.CASCADE,
                             related_name="flashcard_jobs")
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL,
                                     on_delete=models.CASCADE)
    status = models.CharField(max_length=12, choices=STATUS, default="queued")
    error = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
```

```python
# ai/tasks.py - Django 6 built-in tasks framework
from django.tasks import task
from .models import FlashcardJob
from .services import get_provider, generate_flashcards


@task
def generate_flashcards_job(job_id: int) -> None:
    job = FlashcardJob.objects.get(pk=job_id)
    if job.status == "cancelled":
        return
    job.status = "running"; job.save(update_fields=["status"])
    try:
        cards = generate_flashcards(get_provider(), job.note.body)
        existing = {c.question for c in job.note.flashcards.all()}  # idempotency
        for card in cards:
            if card["question"] in existing:
                continue
            Flashcard.objects.create(note=job.note, owner=job.requested_by, **card)
        job.status = "done"; job.save(update_fields=["status"])
    except Exception as exc:
        job.status = "failed"
        job.error = str(exc)[:200]
        job.save(update_fields=["status", "error"])
```

```python
# notes/api.py (fragment) - enqueue and answer 202 immediately
from ai.models import FlashcardJob
from ai.tasks import generate_flashcards_job


    @action(detail=True, methods=["post"])
    def flashcards_job(self, request, pk=None):
        note = self.get_object()
        job = FlashcardJob.objects.create(note=note, requested_by=request.user)
        generate_flashcards_job.enqueue(job.pk)
        return Response({"job_id": job.pk, "status": "queued"}, status=202)
```

```python
# ai/caching.py - content-addressed result cache
import hashlib, json
from django.conf import settings
from django.core.cache import cache


def cached_ai(key_parts: list, producer, ttl_seconds: int = 86400):
    key = "ai:" + hashlib.sha256(json.dumps(key_parts).encode()).hexdigest()[:32]
    hit = cache.get(key)
    if hit is not None:
        return hit, True
    value = producer()
    cache.set(key, value, ttl_seconds)
    return value, False


# usage: the content hash makes edits invalidate themselves
def summary_cached(note) -> tuple[str, bool]:
    return cached_ai(
        ["summary", settings.AI_MODEL,
         hashlib.sha256(note.body.encode()).hexdigest()],
        lambda: generate_summary(get_provider(), note.body),
    )
```

```python
# ai/budgets.py - fail closed with a clean 429
from django.db.models import Sum
from django.utils import timezone
from .models import AiCall

DAILY_TOKEN_BUDGET = 400_000   # modeling parameter - set from your own metering


class BudgetExceeded(Exception):
    pass


def budget_remaining() -> int:
    midnight = timezone.now().replace(hour=0, minute=0, second=0, microsecond=0)
    used = AiCall.objects.filter(created_at__gte=midnight).aggregate(
        t=Sum("prompt_tokens"))["t"] or 0
    return max(0, DAILY_TOKEN_BUDGET - used)


def check_budget():
    if budget_remaining() <= 0:
        raise BudgetExceeded("daily AI token budget spent; resets at midnight")
```

## The Verification

- [ ] Enqueue flashcards for 40 notes: the request returns **202** in under 200ms; jobs complete in the background; statuses visible in the admin.
- [ ] Re-summarize an unchanged note: metering shows cached, zero tokens spent.
- [ ] Double-enqueue the same job key: no duplicate cards (idempotency by question set).
- [ ] Set `DAILY_TOKEN_BUDGET=1000` and hammer summarize: clean 429 with a reset time, never a 500.

**Companion:** main book Chapter 12; Workbook Lab 9 and Pitfall Trap 7 (lost work in a non-durable queue).
**Next:** [Part 11 — Security and Guardrails](part-11-security-guardrails.md)
