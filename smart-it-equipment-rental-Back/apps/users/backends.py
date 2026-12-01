"""
apps/users/backends.py

Custom authentication backend that:
  1. Authenticates users using email + password (maps to Django's email-based login)
  2. Resolves permissions through the Role → UserGroup → auth.Permission chain

This replaces Django's default ModelBackend for permission checks.
Register in settings.py:
    AUTHENTICATION_BACKENDS = ["apps.users.backends.RolePermissionBackend"]
"""

from django.contrib.auth.backends import ModelBackend


class RolePermissionBackend(ModelBackend):
    """
    Custom backend that authenticates via email and resolves permissions
    through the custom Role → UserGroup → auth.Permission chain.

    Why subclass ModelBackend instead of BaseBackend?
    - ModelBackend handles `authenticate()`, `get_all_permissions()`,
      `get_group_permissions()`, and many admin-related helpers.
    - We only override the permission-resolution methods to route through Role.
    - Everything else (session handling, admin login, etc.) still works.
    """

    def authenticate(self, request, username=None, password=None, **kwargs):
        """
        Django admin uses `username` field by default.
        Our User model uses `email` — accept either kwarg.
        """
        from apps.users.models import User

        email = kwargs.get("email") or username
        if email is None or password is None:
            return None

        try:
            user = User.objects.select_related("role").get(email=email)
        except User.DoesNotExist:
            return None

        if user.check_password(password) and self.user_can_authenticate(user):
            return user
        return None

    def user_can_authenticate(self, user):
        """
        Only allow active users.
        Maps `is_active` property (which reads from `actif`) to Django's check.
        """
        return getattr(user, "is_active", False)

    # ── Permission resolution ─────────────────────────────────────────────────

    def get_user_permissions(self, user_obj, obj=None):
        """
        Returns permissions directly assigned to the user.
        We intentionally return an empty set — permissions come from the Role only.
        Keeping PermissionsMixin's user_permissions field empty is the design intent.
        """
        return set()

    def get_group_permissions(self, user_obj, obj=None):
        """
        Returns permissions from Django groups.
        We intentionally return an empty set — we use Roles, not Django groups.
        """
        return set()

    def get_all_permissions(self, user_obj, obj=None):
        """
        Returns the full set of permissions for this user.
        Routes through Role → UserGroup → auth.Permission.
        """
        if not user_obj.is_active or user_obj.is_anonymous:
            return set()
        # Superusers handled in has_perm() — but still return role perms here
        # for admin introspection tools
        return user_obj.get_role_permissions()

    def has_perm(self, user_obj, perm, obj=None):
        """
        The primary permission check.
        Delegates to User.has_perm() which routes through the Role chain.
        """
        if not user_obj.is_active:
            return False
        if user_obj.is_superuser:
            return True
        return perm in user_obj.get_role_permissions()

    def has_module_perms(self, user_obj, app_label):
        """
        Returns True if the user has any permission in the given app.
        Used by Django Admin to show/hide app sections.
        """
        if not user_obj.is_active:
            return False
        if user_obj.is_superuser:
            return True
        return any(
            perm.startswith(f"{app_label}.")
            for perm in user_obj.get_role_permissions()
        )