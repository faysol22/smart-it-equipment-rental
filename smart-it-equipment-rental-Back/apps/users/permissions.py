"""apps/users/permissions.py — Custom DRF permission classes."""
from rest_framework.permissions import BasePermission


def is_admin_role(user) -> bool:
    """
    Returns True if the user has admin role in the database.
    Checks: is_staff OR role.name == 'admin' in DB.
    """
    if not user or not user.is_authenticated:
        return False
    if user.is_staff or user.is_superuser:
        return True
    return bool(user.role and user.role.name == "admin")


def is_employee_role(user) -> bool:
    """Returns True if user has an employee-level role in DB."""
    if not user or not user.is_authenticated:
        return False
    employee_roles = {"employee", "admin", "responsable_it", "technicien"}
    return bool(user.role and user.role.name in employee_roles)


# ── Permission Classes ────────────────────────────────────────────────────────

class IsAdmin(BasePermission):
    """
    Allow access only if:
    - user.is_staff == True
    OR
    - user.role.name == 'admin' in database
    """
    message = "Accès réservé aux administrateurs."

    def has_permission(self, request, view):
        return is_admin_role(request.user)


class IsAdminOrIT(BasePermission):
    """
    Allow access if role is Admin OR Responsable IT (IT_MANAGER).
    """
    message = "Accès réservé aux administrateurs et responsables IT."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_staff or user.is_superuser:
            return True
        return bool(user.role and user.role.name.lower() in ["admin", "responsable_it", "it_manager", "responsable it"])



class IsEmployee(BasePermission):
    """
    Allow access if role in DB is one of:
    employee | admin | responsable_it | technicien
    """
    message = "Accès réservé aux employés."

    def has_permission(self, request, view):
        return is_employee_role(request.user)


class IsOwnerOrAdmin(BasePermission):
    """
    Object-level permission:
    - Admin → accès total
    - Owner → accès à son propre objet uniquement
    """
    message = "Vous n'avez pas la permission d'accéder à cet objet."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        # Admin a accès à tout
        if is_admin_role(request.user):
            return True
        # Owner a accès à son propre objet
        if hasattr(obj, "user"):
            return obj.user == request.user
        return obj == request.user


class IsAdminOrReadOnly(BasePermission):
    """
    Admin → lecture + écriture
    Autres → lecture seule (GET, HEAD, OPTIONS)
    """
    message = "Modification réservée aux administrateurs."

    def has_permission(self, request, view):
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return bool(request.user and request.user.is_authenticated)
        return is_admin_role(request.user)


class IsClientOrAdmin(BasePermission):
    """
    Allow access if role == 'client' OR role == 'admin' in DB.
    """
    message = "Accès réservé aux clients et administrateurs."

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if is_admin_role(request.user):
            return True
        return bool(request.user.role and request.user.role.name == "client")