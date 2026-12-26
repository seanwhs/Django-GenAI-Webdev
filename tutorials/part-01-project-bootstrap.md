# Part 1 — Project Bootstrap

**Status: Completed (Part 1 of 12) | Active: Part 1 | Next: [Part 2 — Models and Admin](part-02-models-admin.md)**

## The Target

A running Django 6 project named StudyForge with environment-safe settings, an isolated
Python environment, version control, and the dev server serving the rocket page.

## The Concept

Two disciplines start here and never leave: **dependency isolation** (one venv per project —
a wrong-interpreter install is the classic first-day failure) and **configuration toward
environment variables** (nothing secret ever gets committed). The project layout puts all
Django-specific modules under `config/` and keeps application code in apps, so the tree
stays navigable when it grows.

## The Implementation

```bash
mkdir studyforge && cd studyforge
python3.12 -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install --upgrade pip
pip install "Django>=6.0,<6.2"
pip freeze > requirements.txt

django-admin startproject config .
```

Environment-safe settings (`config/settings.py` — the fragment that replaces defaults):

```python
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.environ.get(
    "DJANGO_SECRET_KEY",
    "dev-only-insecure-key-change-before-deployment",
)
DEBUG = os.environ.get("DJANGO_DEBUG", "1") == "1"
ALLOWED_HOSTS = os.environ.get(
    "DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1"
).split(",")
```

Version control from minute one:

```bash
git init
cat > .gitignore <<'EOF'
.venv/
__pycache__/
db.sqlite3
.env
staticfiles/
EOF
git add -A && git commit -m "Project skeleton: Django 6, settings from environment"
```

## The Verification

```bash
python --version                 # 3.12.x
python -m django --version       # 6.0.x
python manage.py migrate         # applies the built-in apps' tables
python manage.py createsuperuser
python manage.py runserver       # http://127.0.0.1:8000 → rocket page
```

- [ ] Rocket page renders; `/admin/` accepts the superuser.
- [ ] `git log --oneline` shows the first commit.
- [ ] `grep SECRET_KEY config/settings.py` shows an environment read, not a hard-coded key.

**Companion:** main book Chapter 2; Workbook Lab 1 (the timed exercise).
**Next:** [Part 2 — Models and Admin](part-02-models-admin.md)
