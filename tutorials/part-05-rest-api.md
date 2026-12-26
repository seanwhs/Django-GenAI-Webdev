# Part 5 — REST API with DRF

**Status: Completed (Part 5 of 12) | Active: Part 5 | Next: [Part 6 — React Client](part-06-react-client.md)**

## The Target

A token-authenticated REST API for notes and flashcards — serializers, viewsets, a
router, object-level permissions, pagination, and a written contract (Table 6.1) the
React client will program against.

## The Concept

Two interlocking mechanisms protect every object: **queryset scoping** (the list and the
lookup both come from your filtered queryset, so foreign ids are 404s) and **permission
classes** (the object-level second lock). Either alone is incomplete — that is the rule
Pitfall Trap 3 drills. Serializers are the API's form layer: `read_only_fields` is the
mass-assignment fix at the boundary.

## The Implementation

```bash
pip install djangorestframework django-cors-headers
pip freeze > requirements.txt
```

```python
# config/settings.py (fragment)
INSTALLED_APPS += ["rest_framework", "rest_framework.authtoken", "corsheaders"]

MIDDLEWARE = ["corsheaders.middleware.CorsMiddleware", *MIDDLEWARE]

CORS_ALLOWED_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.TokenAuthentication",
        "rest_framework.authentication.SessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
    "DEFAULT_THROTTLE_RATES": {"ai": "30/hour"},
}
```

```python
# notes/serializers.py
from rest_framework import serializers
from .models import StudyNote


class StudyNoteSerializer(serializers.ModelSerializer):
    owner = serializers.ReadOnlyField(source="owner.username")
    tag_list = serializers.SerializerMethodField()

    class Meta:
        model = StudyNote
        fields = ["id", "title", "body", "tags", "tag_list",
                  "owner", "created_at", "updated_at"]
        read_only_fields = ["owner", "created_at", "updated_at"]

    def get_tag_list(self, obj) -> list[str]:
        return obj.tag_list()

    def validate_title(self, value: str) -> str:
        if len(value.strip()) < 3:
            raise serializers.ValidationError("Title too short.")
        return value.strip()
```

```python
# notes/api.py
from django.contrib.auth.models import User
from django.shortcuts import get_object_or_404
from rest_framework import permissions, routers, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.authtoken.views import obtain_auth_token

from .models import Flashcard, StudyNote
from .serializers import StudyNoteSerializer


class IsOwner(permissions.BasePermission):
    def has_object_permission(self, request, view, obj) -> bool:
        return obj.owner_id == request.user.id


class StudyNoteViewSet(viewsets.ModelViewSet):
    serializer_class = StudyNoteSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]

    def get_queryset(self):
        return StudyNote.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=True, methods=["post"])
    def summarize(self, request, pk=None):
        note = self.get_object()          # 404 unless yours
        return Response({"note": note.pk, "summary": "pending-part-7"})


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username"]


class UserViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]


router = routers.DefaultRouter()
router.register("notes", StudyNoteViewSet, basename="notes")
router.register("users", UserViewSet, basename="users")
urlpatterns = router.urls
```

```python
# config/urls.py (fragment)
from notes.api import router as notes_router
from rest_framework.authtoken.views import obtain_auth_token

    path("api/", include(notes_router.urls)),
    path("api/auth/token/", obtain_auth_token),
```

## The Verification

```bash
TOKEN=$(curl -s -X POST http://127.0.0.1:8000/api/auth/token/ \
  -d "username=sean&password=..." | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])")
curl -s http://127.0.0.1:8000/api/notes/ -H "Authorization: Token $TOKEN"
curl -s -X POST http://127.0.0.1:8000/api/notes/ -H "Authorization: Token $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"RAG intro","body":"Retrieval augmented...","tags":"rag"}'
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8000/api/notes/42/ \
  -H "Authorization: Token $TOKEN"     # 404, not 403
```

- [ ] Contract rows pinned: list 200, create 201, foreign detail **404**, unauthorized 401.
- [ ] Browsable API renders at `/api/notes/` when logged in.
- [ ] Commit: serializers + api + settings in one commit.

**Companion:** main book Chapter 6; Workbook Lab 4 and Pitfall Trap 3.
**Next:** [Part 6 — React Client](part-06-react-client.md)
