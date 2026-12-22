"""Root URL configuration for Lighthouse Schools API."""
from pathlib import Path

from django.conf import settings
from django.contrib import admin
from django.http import Http404, HttpResponse
from django.shortcuts import redirect
from django.urls import include, path, re_path
from django.views.static import serve
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.permissions import AllowAny

from config.routing import api_route
from config.views import health_check


def _frontend_index() -> Path:
    return Path(getattr(settings, "FRONTEND_DIST_DIR", "")) / "index.html"


def _spa_response() -> HttpResponse:
    """Serve the built Vite index.html with correct content type."""
    index = _frontend_index()
    if not index.exists():
        raise Http404("Frontend build not found.")
    return HttpResponse(index.read_text(encoding="utf-8"), content_type="text/html")


def root_view(request):
    """Serve the React SPA at `/` when built; otherwise redirect to API docs."""
    if _frontend_index().exists():
        return _spa_response()
    return redirect("swagger-ui", permanent=False)


def spa_fallback(request, path=""):
    """Client-side React Router fallback for any non-API route."""
    return _spa_response()

from apps.users.urls import urlpatterns as users_urls
from apps.students.urls import urlpatterns as students_urls
from apps.teachers.urls import urlpatterns as teachers_urls
from apps.classes.urls import urlpatterns as classes_urls
from apps.attendance.urls import urlpatterns as attendance_urls
from apps.grades.urls import urlpatterns as grades_urls
from apps.fees.urls import urlpatterns as fees_urls
from apps.timetable.urls import urlpatterns as timetable_urls
from apps.announcements.urls import urlpatterns as announcements_urls
from apps.notifications.urls import urlpatterns as notifications_urls

api_v1_patterns = [
    *api_route("health/", health_check, name="health"),
    *users_urls,
    *students_urls,
    *teachers_urls,
    *classes_urls,
    *attendance_urls,
    *grades_urls,
    *fees_urls,
    *timetable_urls,
    *announcements_urls,
    *notifications_urls,
]

urlpatterns = [
    path("", root_view, name="root"),
    # Django admin lives under /django-admin/ so the SPA can own /admin/* routes.
    path("django-admin/", admin.site.urls),
    # /health and /health/ (plus /api/v1/health[/]) all return the same envelope
    path("health", health_check, name="root-health"),
    path("health/", health_check),
    path("api/v1/", include(api_v1_patterns)),
    # OpenAPI schema + Swagger UI
    path(
        "api/schema/",
        SpectacularAPIView.as_view(permission_classes=[AllowAny], authentication_classes=[]),
        name="schema",
    ),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui",
    ),
    path(
        "api/v1/schema/",
        SpectacularAPIView.as_view(permission_classes=[AllowAny], authentication_classes=[]),
        name="schema-v1",
    ),
]

# Serve uploaded/generated media (receipts, report cards) in all environments.
urlpatterns += [
    re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
]

# SPA fallback for client-side React Router routes (must be last).
# Excludes API, admin, static, media, health, and built asset paths.
urlpatterns += [
    re_path(
        r"^(?!api(?:/|$)|django-admin(?:/|$)|static/|media/|health(?:/|$)|assets/)(?P<path>.*)$",
        spa_fallback,
    ),
]
