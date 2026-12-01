"""apps/users/admin.py"""
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import User, Employe, Administrateur, Client, Role, Permission, UserGroup,TechnicienMaintenance



@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ("email", "actif", "email_verified", "role", "date_creation", "is_locked")
    list_filter = ("actif", "email_verified", "role", "two_factor_enabled")
    search_fields = ("email", "telephone")
    ordering = ("-date_creation",)
    readonly_fields = ("date_creation", "email_verification_token", "failed_login_attempts", "locked_until")

    fieldsets = (
        ("Identifiants", {"fields": ("email", "password")}),
        ("Informations personnelles", {"fields": ("telephone", "adresse", "photo_profil")}),
        ("Statut & Rôle", {"fields": ("actif", "email_verified", "role")}),
        ("Sécurité", {"fields": ("two_factor_enabled", "two_factor_secret", "failed_login_attempts", "locked_until")}),
        ("Django", {"fields": ("is_staff", "is_superuser", "groups", "user_permissions")}),
        ("Dates", {"fields": ("date_creation", "last_login")}),
    )
    add_fieldsets = (
        (None, {
            "classes": ("wide",),
            "fields": ("email", "password1", "password2", "role"),
        }),
    )

    def is_locked(self, obj):
        return obj.is_locked
    is_locked.boolean = True
    is_locked.short_description = "Verrouillé"

admin.site.register(TechnicienMaintenance)


@admin.register(Employe)
class EmployeAdmin(admin.ModelAdmin):
    list_display = ("user", "matricule", "departement")
    search_fields = ("user__email", "matricule", "departement")


@admin.register(Client)
class ClientAdmin(admin.ModelAdmin):
    list_display = ("user", "type_client", "verifie", "date_verification")
    list_filter = ("type_client", "verifie")
    actions = ["verify_clients"]

    @admin.action(description="Valider les clients sélectionnés")
    def verify_clients(self, request, queryset):
        from django.utils import timezone
        count = queryset.filter(verifie=False).update(
            verifie=True, date_verification=timezone.now()
        )
        self.message_user(request, f"{count} client(s) validé(s).")


@admin.register(Role)
class RoleAdmin(admin.ModelAdmin):
    list_display = ("id", "name")


@admin.register(Permission)
class PermissionAdmin(admin.ModelAdmin):

    list_display = ("id", "name_permission", "codename")

