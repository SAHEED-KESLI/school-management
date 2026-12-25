"""HTTP-only views for auth + users. All responses use the global envelope."""
from django.conf import settings
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from config.envelope import created, ok
from config.pagination import paginate
from config.permissions import IsAdmin

from . import selectors, services
from .serializers import (
    ApproveRequestSerializer,
    CreateSchoolSerializer,
    EnrollSerializer,
    ForgotPasswordSerializer,
    InvitationAcceptSerializer,
    InviteCreateSerializer,
    LoginSerializer,
    RefreshSerializer,
    RegisterSerializer,
    RejectRequestSerializer,
    ResetPasswordSerializer,
    UserAdminSerializer,
    UserAdminUpdateSerializer,
    UserAuthSerializer,
    UserMeSerializer,
)


class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user, tokens = services.authenticate_and_issue_tokens(
            request,
            serializer.validated_data["email"],
            serializer.validated_data["password"],
        )
        return ok(
            {**tokens, "user": UserMeSerializer(user).data},
            message="Login successful.",
        )


class RefreshView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = RefreshSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        tokens = services.refresh_access_token(serializer.validated_data["refresh"])
        return ok(tokens, message="Token refreshed.")


class ForgotPasswordView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()
        _otp, code = services.request_password_reset(email)
        data = {
            "email": email,
            "expiresInMinutes": settings.OTP_EXPIRY_MINUTES,
            "expires_in_minutes": settings.OTP_EXPIRY_MINUTES,
        }
        # Dev convenience only (console email backend): echo the OTP when DEBUG.
        if code and settings.DEBUG:
            data["dev_otp"] = code
        return ok(
            data,
            message="If an account exists for that email, a 6-digit reset code has been sent.",
        )


class ResetPasswordView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.reset_password(
            serializer.validated_data["email"],
            serializer.validated_data["otp"],
            serializer.validated_data["password"],
        )
        return ok({"reset": True}, message="Password reset successful. You can now sign in.")


class RegisterView(APIView):
    """Self-registration for parents/students → pending account + approval request."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user, tokens = services.register_pending_user(serializer.validated_data)
        return created(
            {**tokens, "user": UserAuthSerializer(user).data},
            message="Account created. It is now pending admin approval.",
        )


class EnrollView(APIView):
    """Public enrollment request from the /enroll page (role + school + email)."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = EnrollSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = services.enroll_request(serializer.validated_data)
        return created(data, message="Enrollment request submitted.")


class InviteCreateView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request):
        serializer = InviteCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = services.create_invitation(request.user, serializer.validated_data)
        return created(data, message="Invitation sent.")


class InvitationListView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        school_id = request.query_params.get("schoolId")
        return ok(services.list_invitations(school_id), message="Invitations retrieved.")


class InvitationRevokeView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request, pk: int):
        return ok(services.revoke_invitation(pk), message="Invitation revoked.")


class InvitationPublicView(APIView):
    """Look up an invitation by token so the acceptance page can show the email."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request, token: str):
        return ok(services.get_invitation_by_token(token), message="Invitation retrieved.")


class InvitationAcceptView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request, token: str):
        serializer = InvitationAcceptSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user, tokens = services.accept_invitation(
            token,
            serializer.validated_data["password"],
            first_name=serializer.validated_data.get("first_name", ""),
            last_name=serializer.validated_data.get("last_name", ""),
            phone=serializer.validated_data.get("phone", ""),
        )
        return ok(
            {
                **tokens,
                "accepted": True,
                "role": user.role,
                "user": UserMeSerializer(user).data,
            },
            message="Invitation accepted.",
        )


class ApprovalListView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        school_id = request.query_params.get("schoolId")
        return ok(
            services.list_approval_requests(school_id),
            message="Approval requests retrieved.",
        )


class ApprovalApproveView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request, pk: int):
        serializer = ApproveRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = services.approve_request(request.user, pk, serializer.validated_data["role"])
        return ok(data, message="Enrollment request approved.")


class ApprovalRejectView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request, pk: int):
        serializer = RejectRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = services.reject_request(
            request.user, pk, serializer.validated_data.get("reason", "")
        )
        return ok(data, message="Enrollment request rejected.")


class ApprovalDeleteView(APIView):
    """DELETE /admin/approvals/<pk>/ - permanently delete the request + its user."""

    permission_classes = [IsAdmin]

    def delete(self, request, pk: int):
        data = services.delete_approval_request(pk)
        return ok(data, message="Enrollment request and account deleted permanently.")


class PublicSchoolListView(APIView):
    """Public list of active schools for the /enroll page."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return ok(services.list_schools(active_only=True), message="Schools retrieved.")


class SchoolListCreateView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        return ok(services.list_schools(), message="Schools retrieved.")

    def post(self, request):
        serializer = CreateSchoolSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = services.create_school(serializer.validated_data)
        return created(data, message="School created.")


class SchoolDetailView(APIView):
    permission_classes = [IsAdmin]

    def delete(self, request, pk: int):
        data = services.deactivate_school(pk)
        return ok(data, message="School deactivated.")


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return ok(UserMeSerializer(request.user).data, message="Profile retrieved.")


class UserListView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        role = request.query_params.get("role")
        is_active_param = request.query_params.get("is_active")
        is_active = None
        if is_active_param is not None:
            is_active = is_active_param.strip().lower() in {"1", "true", "yes"}
        queryset = selectors.get_users_queryset(
            role=role,
            is_active=is_active,
            search=request.query_params.get("search"),
        )
        return paginate(
            request,
            queryset,
            UserAdminSerializer,
            context={"request": request},
            message="Users retrieved.",
        )


class UserDetailView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request, pk: int):
        from rest_framework.exceptions import NotFound

        user = selectors.get_user_by_id(pk)
        if user is None:
            raise NotFound("User not found.")
        return ok(UserAdminSerializer(user).data, message="User retrieved.")

    def patch(self, request, pk: int):
        from rest_framework.exceptions import NotFound

        user = selectors.get_user_by_id(pk)
        if user is None:
            raise NotFound("User not found.")
        serializer = UserAdminUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        user = services.update_user(request.user, user, serializer.validated_data)
        return ok(UserAdminSerializer(user).data, message="User updated successfully.")

    def delete(self, request, pk: int):
        from rest_framework.exceptions import NotFound

        user = selectors.get_user_by_id(pk)
        if user is None:
            raise NotFound("User not found.")
        user = services.deactivate_user(request.user, user)
        return ok(UserAdminSerializer(user).data, message="User deactivated.")
