"""apps/users/urls.py"""

from django.urls import path
from .views import (
    MeView,
    ChangePasswordView,

    AdminUserListView,
    AdminUserDetailView,
    AdminEmployeeCreateView,
    AdminClientVerifyView,
    AdminUnlockUserView,
    RoleListView,
    ResendOTPView,
    VerifyOTPView,
    
    ClientPreRegisterView,
    ClientCompleteProfileView,
    PasswordResetRequestView,
    PasswordResetVerifyOTPView,
    PasswordResetConfirmView,
)

urlpatterns = [

    # ── US 1.6 — Own profile ─────────────────────────────
    path("me/", MeView.as_view(), name="user-me"),
    path("me/change-password/", ChangePasswordView.as_view(), name="change-password"),
    path("verify-otp/", VerifyOTPView.as_view(), name="verify-otp"),
    path("resend-otp/", ResendOTPView.as_view(), name="resend-otp"),

    # ── US 1.2 — Client registration ─────────────────────

     path("password-reset/request/",    PasswordResetRequestView.as_view(),    name="password-reset-request"),
    path("password-reset/verify-otp/", PasswordResetVerifyOTPView.as_view(),  name="password-reset-verify"),
    path("password-reset/confirm/",    PasswordResetConfirmView.as_view(),    name="password-reset-confirm"),

    # ── Two-step registration (الجديد) ───────────────────
    path("pre-register/",     ClientPreRegisterView.as_view(),     name="client-pre-register"),

    path("complete-profile/", ClientCompleteProfileView.as_view(), name="client-complete-profile"),

    # ── US 1.7 — Admin user management ───────────────────
    path("admin/users/", AdminUserListView.as_view(), name="admin-user-list"),
    path("admin/users/<int:pk>/", AdminUserDetailView.as_view(), name="admin-user-detail"),
    path("admin/users/<int:pk>/unlock/", AdminUnlockUserView.as_view(), name="admin-unlock-user"),
    path("admin/employees/", AdminEmployeeCreateView.as_view(), name="admin-employee-create"),
    path("admin/clients/<int:pk>/verify/", AdminClientVerifyView.as_view(), name="admin-client-verify"),

    # ── Roles ────────────────────────────────────────────
    path("roles/", RoleListView.as_view(), name="role-list"),

]

