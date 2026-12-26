# Part 3 — Views, URLs, Templates

**Status: Completed (Part 3 of 12) | Active: Part 3 | Next: [Part 4 — Forms and Accounts](part-04-forms-accounts.md)**

## The Target

A private, multi-page notes UI: list with search and pagination, detail, create, edit,
delete — ownership-scoped in every view, rendered through one shared layout.

## The Concept

Views are callables: `(request, *args) → HttpResponse`. Class-based views package the CRUD
pattern; the mixin is the part that makes them safe — **every** view inherits ownership
scoping, so the safe behavior is the default. Templates share a `base.html` and stay weak
on purpose (no logic, always auto-escaped).

## The Implementation

```python
# notes/urls.py
from django.urls import path
from . import views

app_name = "notes"

urlpatterns = [
    path("", views.NoteListView.as_view(), name="list"),
    path("notes/<int:pk>/", views.NoteDetailView.as_view(), name="detail"),
    path("notes/new/", views.NoteCreateView.as_view(), name="create"),
    path("notes/<int:pk>/edit/", views.NoteUpdateView.as_view(), name="update"),
    path("notes/<int:pk>/delete/", views.NoteDeleteView.as_view(), name="delete"),
]
```

```python
# config/urls.py (urlpatterns)
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("", include("notes.urls")),
]
```

```python
# notes/views.py
from django.contrib.auth.mixins import LoginRequiredMixin
from django.db import models
from django.urls import reverse, reverse_lazy
from django.views.generic import CreateView, DeleteView, DetailView, ListView, UpdateView

from .forms import StudyNoteForm
from .models import StudyNote


class OwnerQuerySetMixin(LoginRequiredMixin):
    """Every object page shows only the signed-in user's rows."""

    def get_queryset(self):
        return StudyNote.objects.filter(owner=self.request.user)


class NoteListView(OwnerQuerySetMixin, ListView):
    paginate_by = 20

    def get_queryset(self):
        qs = super().get_queryset()
        query = self.request.GET.get("q", "").strip()
        if query:
            qs = qs.filter(
                models.Q(title__icontains=query) | models.Q(body__icontains=query)
            )
        return qs

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context["q"] = self.request.GET.get("q", "")
        return context


class NoteDetailView(OwnerQuerySetMixin, DetailView):
    pass


class NoteCreateView(OwnerQuerySetMixin, CreateView):
    form_class = StudyNoteForm
    template_name = "notes/note_form.html"

    def form_valid(self, form):
        form.instance.owner = self.request.user
        return super().form_valid(form)


class NoteUpdateView(OwnerQuerySetMixin, UpdateView):
    form_class = StudyNoteForm
    template_name = "notes/note_form.html"


class NoteDeleteView(OwnerQuerySetMixin, DeleteView):
    success_url = reverse_lazy("notes:list")
```

The shared layout (`templates/base.html`) and one page
(`templates/notes/note_list.html`):

```html
<!-- templates/base.html -->
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{% block title %}StudyForge{% endblock %}</title>
</head>
<body>
  <header><nav><a href="{% url 'notes:list' %}">StudyForge</a>
    {% if user.is_authenticated %}<span>{{ user.username }}</span>
    {% else %}<a href="{% url 'login' %}">Log in</a>{% endif %}
  </nav></header>
  <main>{% block content %}{% endblock %}</main>
</body>
</html>
```

```html
<!-- templates/notes/note_list.html -->
{% extends "base.html" %}
{% block content %}
  <h1>My notes</h1>
  <form method="get">
    <input type="search" name="q" value="{{ q }}" placeholder="Search notes">
    <button type="submit">Search</button>
  </form>
  {% for note in notes %}
    <article>
      <h2><a href="{{ note.get_absolute_url }}">{{ note.title }}</a></h2>
      <p>{{ note.body|truncatewords:40 }}</p>
    </article>
  {% empty %}
    <p>No notes yet.</p>
  {% endfor %}
{% endblock %}
```

## The Verification

- [ ] `/` redirects to login; after login, only your notes appear, newest first.
- [ ] `?q=django` filters via OR-combined `Q` objects.
- [ ] Another user's note id is a **404** (ownership scoping), not a leak.
- [ ] Layout exists once in `base.html`; escaping renders `<script>` as text.

**Companion:** main book Chapter 4; Workbook Lab 3 and Pitfall Trap 2 (the IDOR leak).
**Next:** [Part 4 — Forms and Accounts](part-04-forms-accounts.md)
