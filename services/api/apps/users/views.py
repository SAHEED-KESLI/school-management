"""HTTP-only views for auth + users. All responses use the global envelope."""
from django.conf import settings
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from config.envelope import created, ok
from config.pagination import paginate
from config.permissions import IsAdmin

from . import selectors, services
from .serializers import (
    ForgotPasswordSerializer,
    LoginSerializer,
    RefreshSerializer,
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
            {**tokens, "user": UserAuthSerializer(user).data},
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
        data = {"email": email, "expires_in_minutes": settings.OTP_EXPIRY_MINUTES}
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
        return ok(None, message="Password reset successful. You can now sign in.")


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
