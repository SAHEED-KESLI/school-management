"""Global DRF exception handler + domain exceptions.

Every error response is wrapped in the standard envelope:
    { "success": false, "message": "...", "data": ... }
"""
import logging

from rest_framework import exceptions, status
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler
from rest_framework_simplejwt.exceptions import InvalidToken

logger = logging.getLogger(__name__)


class ConflictError(exceptions.APIException):
    """409 Conflict - e.g. teacher double-booked in the timetable."""

    status_code = status.HTTP_409_CONFLICT
    default_detail = "Conflict."
    default_code = "conflict"

    def __init__(self, detail=None, data=None):
        super().__init__(detail=detail or self.default_detail, code=self.default_code)
        self.data = data


class PaymentGatewayError(exceptions.APIException):
    """502 Bad Gateway - upstream Paystack failure."""

    status_code = status.HTTP_502_BAD_GATEWAY
    default_detail = "Payment gateway error."
    default_code = "payment_gateway_error"


class ServiceUnavailable(exceptions.APIException):
    """503 Service Unavailable."""

    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "Service temporarily unavailable."
    default_code = "service_unavailable"


def _first_message(value) -> str | None:
    """Return the first human-readable message inside nested DRF errors."""
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        for item in value:
            message = _first_message(item)
            if message:
                return message
        return None
    if isinstance(value, dict):
        for key in ("non_field_errors", "detail"):
            if key in value:
                message = _first_message(value[key])
                if message:
                    return message
        for item in value.values():
            message = _first_message(item)
            if message:
                return message
    return None


def envelope_exception_handler(exc, context):
    response = drf_exception_handler(exc, context)

    if response is None:
        # Unhandled exception: log stack trace, never leak internals.
        logger.exception("Unhandled API exception: %s", exc)
        return Response(
            {"success": False, "message": "Internal server error.", "data": None},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    raw = response.data

    # DRF downgrades 401 -> 403 when the view declares no authenticators (e.g.
    # LoginView). Authentication failures are always 401 in our contract.
    if isinstance(exc, exceptions.AuthenticationFailed):
        response.status_code = status.HTTP_401_UNAUTHORIZED

    if isinstance(exc, exceptions.ValidationError):
        message = _first_message(raw) or "Validation failed."
        data = raw
    elif isinstance(exc, ConflictError):
        message = _first_message(raw) or str(exc.detail) or "Conflict."
        data = getattr(exc, "data", None)
    elif isinstance(exc, InvalidToken):
        message = "Authentication credentials are invalid or expired."
        data = None
    elif isinstance(exc, (exceptions.NotAuthenticated, exceptions.AuthenticationFailed)):
        message = _first_message(raw) or "Authentication credentials were not provided."
        data = None
    elif isinstance(exc, exceptions.PermissionDenied):
        message = _first_message(raw) or "You do not have permission to perform this action."
        data = None
    elif isinstance(exc, exceptions.NotFound):
        message = _first_message(raw) or "Not found."
        data = None
    elif isinstance(exc, exceptions.APIException):
        message = _first_message(raw) or "Request failed."
        data = getattr(exc, "data", None)
    elif isinstance(exc, exceptions.Throttled):
        message = _first_message(raw) or "Request was throttled."
        data = None
    else:
        message = _first_message(raw) or "Request failed."
        data = None

    response.data = {"success": False, "message": message, "data": data}
    return response
