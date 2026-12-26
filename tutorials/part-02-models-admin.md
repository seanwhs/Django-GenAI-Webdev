# Part 2 — Models and Admin

**Status: Completed (Part 2 of 12) | Active: Part 2 | Next: [Part 3 — Views, URLs, Templates](part-03-views-urls-templates.md)**

## The Target

The `notes` app with two models — `StudyNote` and `Flashcard` — migrations applied, and an
admin configuration that turns the admin into a working review tool.

## The Concept

Models are contracts: ownership (`ForeignKey` + `on_delete` policy), ordering defaults,
indexes that match real queries, and normalization at the boundary. Migrations are versioned
schema history — generated, reviewed, applied, and committed together with the model change
that produced them.

## The Implementation

```bash
python manage.py startapp notes
```

Register the app, then define the models:

```python
# notes/models.py
from django.conf import settings
from django.db import models


class StudyNote(models.Model):
    """A chunk of study material owned by exactly one user."""

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notes"
    )
    title = models.CharField(max_length=200)
    body = models.TextField()
    tags = models.CharField(max_length=200, blank=True,
                            help_text="Comma-separated, e.g. django, orm")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        indexes = [models.Index(fields=["owner", "-updated_at"])]

    def __str__(self) -> str:
        return self.title

    def tag_list(self) -> list[str]:
        return [t.strip() for t in self.tags.split(",") if t.strip()]


class Flashcard(models.Model):
    GRADES = [(0, "Again"), (1, "Hard"), (2, "Good"), (3, "Easy")]

    note = models.ForeignKey(StudyNote, on_delete=models.CASCADE,
                             related_name="flashcards")
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
                              related_name="flashcards")
    question = models.CharField(max_length=240)
    answer = models.TextField()
    grade = models.PositiveSmallIntegerField(choices=GRADES, default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["note__title", "created_at"]
        indexes = [models.Index(fields=["owner", "-created_at"])]

    def __str__(self) -> str:
        return self.question[:60]
```

```python
# notes/admin.py
from django.contrib import admin
from .models import Flashcard, StudyNote


@admin.register(StudyNote)
class StudyNoteAdmin(admin.ModelAdmin):
    list_display = ("title", "owner", "updated_at")
    list_filter = ("updated_at",)
    search_fields = ("title", "body", "owner__username")
    date_hierarchy = "updated_at"
    readonly_fields = ("created_at", "updated_at")


@admin.register(Flashcard)
class FlashcardAdmin(admin.ModelAdmin):
    list_display = ("question", "note", "owner", "grade", "created_at")
    list_filter = ("grade", "created_at")
    search_fields = ("question", "answer", "note__title")
    raw_id_fields = ("note",)
```

Capture and apply the schema history:

```bash
python manage.py makemigrations notes   # READ 0001_initial.py before applying
python manage.py migrate
```

## The Verification

```bash
python manage.py shell
```

```python
>>> from django.contrib.auth.models import User
>>> from notes.models import StudyNote, Flashcard
>>> me = User.objects.first()
>>> n = StudyNote.objects.create(owner=me, title="MVT", body="Model, View, Template", tags="django")
>>> Flashcard.objects.create(note=n, owner=me, question="What does MVT stand for?", answer="Model, View, Template")
>>> Flashcard.objects.create(note=n, owner=me, question="Who is Django's view like in MVC?", answer="The controller")
>>> StudyNote.objects.first().flashcards.count()   # 2
```

- [ ] Deleting the note in the admin removes its cards (cascade works).
- [ ] `makemigrations` output was read before `migrate` was applied.
- [ ] Model + migration + admin are in one commit.

**Companion:** main book Chapter 3; Workbook Lab 2.
**Next:** [Part 3 — Views, URLs, Templates](part-03-views-urls-templates.md)
