"""Global API envelope helpers: { success, message, data }."""
from rest_framework.response import Response


def ok(data=None, message: str = "ok", status: int = 200) -> Response:
    return Response({"success": True, "message": message, "data": data}, status=status)


def created(data=None, message: str = "Created successfully.", status: int = 201) -> Response:
    return Response({"success": True, "message": message, "data": data}, status=status)


def fail(message: str, data=None, status: int = 400) -> Response:
    return Response({"success": False, "message": message, "data": data}, status=status)
