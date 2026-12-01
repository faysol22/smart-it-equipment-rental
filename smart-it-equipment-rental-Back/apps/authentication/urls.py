"""apps/authentication/urls.py"""
from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    LoginView,
    LogoutView,
    LogoutAllDevicesView,
    VerifyEmailView,
    ResendVerificationEmailView,
    ForgotPasswordView,
    ResetPasswordView,
    TwoFASetupView,
    TwoFAEnableView,
    TwoFADisableView,
    TwoFAStatusView,
    Send2FAOtpView,
)

urlpatterns = [
    # US 1.1 — Login
    path("login/", LoginView.as_view(), name="auth-login"),

    # Token refresh
    path("token/refresh/", TokenRefreshView.as_view(), name="token-refresh"),

    # US 1.5 — Logout
    path("logout/", LogoutView.as_view(), name="auth-logout"),
    path("logout-all/", LogoutAllDevicesView.as_view(), name="auth-logout-all"),

    # US 1.2 — Email verification
    path("verify-email/<uuid:token>/", VerifyEmailView.as_view(), name="verify-email"),
    path("resend-verification/", ResendVerificationEmailView.as_view(), name="resend-verification"),

    # US 1.4 — Password reset
    path("forgot-password/", ForgotPasswordView.as_view(), name="forgot-password"),
    path("reset-password/", ResetPasswordView.as_view(), name="reset-password"),

    # US 1.3 — 2FA (email OTP)
    path("2fa/status/", TwoFAStatusView.as_view(), name="2fa-status"),
    path("2fa/setup/", TwoFASetupView.as_view(), name="2fa-setup"),
    path("2fa/send-otp/", Send2FAOtpView.as_view(), name="2fa-send-otp"),
    path("2fa/enable/", TwoFAEnableView.as_view(), name="2fa-enable"),
    path("2fa/disable/", TwoFADisableView.as_view(), name="2fa-disable"),
]