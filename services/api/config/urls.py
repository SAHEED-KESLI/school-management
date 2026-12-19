"""Root URL configuration for Lighthouse Schools API."""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.shortcuts import redirect
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.permissions import AllowAny

from config.routing import api_route
from config.views import health_check


def root_redirect(request):
    """Browse the API docs when visiting the bare root URL."""
    return redirect("swagger-ui", permanent=False)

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
    path("", root_redirect, name="root"),
    path("admin/", admin.site.urls),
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

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
