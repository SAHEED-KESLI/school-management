"""URL patterns for teachers."""
from config.routing import api_route

from .views import TeacherDetailView, TeacherListCreateView, TeacherMeView

urlpatterns = [
    *api_route("teachers/me/", TeacherMeView.as_view(), name="teachers-me"),
    *api_route("teachers/", TeacherListCreateView.as_view(), name="teachers-list"),
    *api_route("teachers/<int:pk>/", TeacherDetailView.as_view(), name="teachers-detail"),
]
