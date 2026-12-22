"""Role-based access control permissions.

Every endpoint must check the caller's role: admin, teacher, student, parent.
"""
from rest_framework.permissions import BasePermission


class RolePermission(BasePermission):
    allowed_roles: tuple[str, ...] = ()
    message = "You do not have permission to perform this action."

    def has_permission(self, request, view) -> bool:
        user = getattr(request, "user", None)
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and getattr(user, "status", "active") == "active"
            and user.role in self.allowed_roles
        )


def roles_required(*roles: str):
    return type(
        "ScopedRolePermission",
        (RolePermission,),
        {"allowed_roles": tuple(roles)},
    )


class IsAdmin(RolePermission):
    allowed_roles = ("admin",)


class IsTeacher(RolePermission):
    allowed_roles = ("teacher",)


class IsParent(RolePermission):
    allowed_roles = ("parent",)


class IsStudent(RolePermission):
    allowed_roles = ("student",)


class IsAdminOrTeacher(RolePermission):
    allowed_roles = ("admin", "teacher")


class IsAdminOrParent(RolePermission):
    allowed_roles = ("admin", "parent")


class IsTeacherOrAdmin(RolePermission):
    allowed_roles = ("teacher", "admin")


class IsAdminTeacherParent(RolePermission):
    allowed_roles = ("admin", "teacher", "parent")


class IsAnyRole(RolePermission):
    allowed_roles = ("admin", "teacher", "student", "parent")
