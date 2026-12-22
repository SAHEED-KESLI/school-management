"""URL patterns for auth + users. Accepts with or without trailing slash."""
from config.routing import api_route

from .views import (
    ApprovalApproveView,
    ApprovalDeleteView,
    ApprovalListView,
    ApprovalRejectView,
    EnrollView,
    ForgotPasswordView,
    InvitationAcceptView,
    InvitationListView,
    InvitationPublicView,
    InvitationRevokeView,
    InviteCreateView,
    LoginView,
    MeView,
    PublicSchoolListView,
    RefreshView,
    RegisterView,
    ResetPasswordView,
    SchoolDetailView,
    SchoolListCreateView,
    UserDetailView,
    UserListView,
)

urlpatterns = [
    *api_route("auth/login/", LoginView.as_view(), name="auth-login"),
    *api_route("auth/refresh/", RefreshView.as_view(), name="auth-refresh"),
    *api_route("auth/forgot-password/", ForgotPasswordView.as_view(), name="auth-forgot-password"),
    *api_route("auth/reset-password/", ResetPasswordView.as_view(), name="auth-reset-password"),
    *api_route("auth/register/", RegisterView.as_view(), name="auth-register"),
    *api_route("auth/enroll/", EnrollView.as_view(), name="auth-enroll"),
    *api_route("auth/invite/", InviteCreateView.as_view(), name="auth-invite"),
    *api_route(
        "auth/invitations/<str:token>/accept/",
        InvitationAcceptView.as_view(),
        name="auth-invitation-accept",
    ),
    *api_route(
        "auth/invitations/<str:token>/",
        InvitationPublicView.as_view(),
        name="auth-invitation-detail",
    ),
    *api_route("admin/invitations/", InvitationListView.as_view(), name="admin-invitations"),
    *api_route(
        "admin/invitations/<int:pk>/revoke/",
        InvitationRevokeView.as_view(),
        name="admin-invitation-revoke",
    ),
    *api_route("admin/approvals/", ApprovalListView.as_view(), name="admin-approvals"),
    *api_route(
        "admin/approvals/<int:pk>/approve/",
        ApprovalApproveView.as_view(),
        name="admin-approval-approve",
    ),
    *api_route(
        "admin/approvals/<int:pk>/reject/",
        ApprovalRejectView.as_view(),
        name="admin-approval-reject",
    ),
    *api_route(
        "admin/approvals/<int:pk>/",
        ApprovalDeleteView.as_view(),
        name="admin-approval-delete",
    ),
    *api_route("admin/schools/", SchoolListCreateView.as_view(), name="admin-schools"),
    *api_route(
        "admin/schools/<int:pk>/",
        SchoolDetailView.as_view(),
        name="admin-school-detail",
    ),
    *api_route("schools/", PublicSchoolListView.as_view(), name="public-schools"),
    *api_route("users/me/", MeView.as_view(), name="users-me"),
    *api_route("users/", UserListView.as_view(), name="users-list"),
    *api_route("users/<int:pk>/", UserDetailView.as_view(), name="users-detail"),
]
