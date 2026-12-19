"""URL patterns for auth + users. Accepts with or without trailing slash."""
from config.routing import api_route

from .views import (
    ForgotPasswordView,
    LoginView,
    MeView,
    RefreshView,
    ResetPasswordView,
    UserDetailView,
    UserListView,
)

urlpatterns = [
    *api_route("auth/login/", LoginView.as_view(), name="auth-login"),
    *api_route("auth/refresh/", RefreshView.as_view(), name="auth-refresh"),
    *api_route("auth/forgot-password/", ForgotPasswordView.as_view(), name="auth-forgot-password"),
    *api_route("auth/reset-password/", ResetPasswordView.as_view(), name="auth-reset-password"),
    *api_route("users/me/", MeView.as_view(), name="users-me"),
    *api_route("users/", UserListView.as_view(), name="users-list"),
    *api_route("users/<int:pk>/", UserDetailView.as_view(), name="users-detail"),
]
