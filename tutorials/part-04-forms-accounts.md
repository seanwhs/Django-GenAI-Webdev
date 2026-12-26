# Part 4 — Forms and Accounts

**Status: Completed (Part 4 of 12) | Active: Part 4 | Next: [Part 5 — REST API with DRF](part-05-rest-api.md)**

## The Target

A validated `StudyNoteForm` with CSRF protection and error rendering, the messages
framework wired, and working login/logout/signup built on Django's auth views.

## The Concept

The form layer is the single validation authority for submitted data: fields are an
allowlist (which kills mass-assignment bugs), `clean_<field>` normalizes per field, and
`clean()` holds cross-field rules. CSRF tokens defend POSTs; POST-redirect-GET plus
messages gives users feedback safely.

## The Implementation

```python
# notes/forms.py
from django import forms
from .models import StudyNote


class StudyNoteForm(forms.ModelForm):
    class Meta:
        model = StudyNote
        fields = ["title", "body", "tags"]   # owner is NEVER user-editable
        widgets = {"body": forms.Textarea(attrs={"rows": 10})}

    def clean_title(self):
        title = self.cleaned_data["title"].strip()
        if len(title) < 3:
            raise forms.ValidationError("Give the note a title of at least 3 characters.")
        return title

    def clean_tags(self):
        raw = self.cleaned_data.get("tags", "")
        parts = [t.strip().lower() for t in raw.split(",") if t.strip()]
        if len(parts) > 8:
            raise forms.ValidationError("Use at most 8 tags.")
        return ", ".join(dict.fromkeys(parts))   # dedupe, keep order
```

```html
<!-- templates/notes/note_form.html -->
{% extends "base.html" %}
{% block content %}
  <h1>{{ form.instance.pk|yesno:'Edit note,New note' }}</h1>
  <form method="post">
    {% csrf_token %}
    {% for field in form %}
      <div class="field">
        {{ field.label_tag }} {{ field }}
        {% for error in field.errors %}<p class="error">{{ error }}</p>{% endfor %}
      </div>
    {% endfor %}
    {% if form.non_field_errors %}<div class="error">{{ form.non_field_errors }}</div>{% endif %}
    <button type="submit">Save</button>
  </form>
{% endblock %}
```

```python
# notes/views.py (fragment) - POST-redirect-GET with a flash message
from django.contrib import messages


class NoteCreateView(OwnerQuerySetMixin, CreateView):
    form_class = StudyNoteForm
    template_name = "notes/note_form.html"

    def form_valid(self, form):
        form.instance.owner = self.request.user
        response = super().form_valid(form)
        messages.success(self.request, "Note saved.")
        return response
```

```python
# config/urls.py (fragment) - auth routes
from django.contrib.auth import views as auth_views
from django.urls import include, path

    path("accounts/", include("django.contrib.auth.urls")),   # login, logout, reset
```

```python
# accounts/forms.py - signup on top of Django's audited creation form
from django import forms
from django.contrib.auth.forms import UserCreationForm
from django.contrib.auth.models import User


class SignUpForm(UserCreationForm):
    email = forms.EmailField(required=True, help_text="For password reset.")

    class Meta(UserCreationForm.Meta):
        fields = ("username", "email")

    def save(self, commit=True):
        user = super().save(commit=False)
        user.email = self.cleaned_data["email"]
        if commit:
            user.save()
        return user
```

```python
# config/settings.py (fragment)
LOGIN_REDIRECT_URL = "notes:list"
LOGOUT_REDIRECT_URL = "/"
LOGIN_URL = "login"
```

## The Verification

- [ ] Submitting a 2-character title re-renders with the custom error.
- [ ] Removing `{% csrf_token %}` makes every POST return **403** — put it back.
- [ ] Two accounts see only their own notes.
- [ ] Weak passwords are rejected with the specific rule text.
- [ ] Refreshing after a successful save does not re-submit the form (PRG pattern).

**Companion:** main book Chapter 5; Workbook Lab 3.
**Next:** [Part 5 — REST API with DRF](part-05-rest-api.md)
