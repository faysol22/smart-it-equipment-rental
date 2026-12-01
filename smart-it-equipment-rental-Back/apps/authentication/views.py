"""
apps/authentication/views.py
All authentication endpoints — Sprint 1:
  US 1.1  POST /api/auth/login/
  US 1.2  GET  /api/auth/verify-email/<token>/
  US 1.2  POST /api/auth/resend-verification/
  US 1.3  POST /api/auth/2fa/setup/
  US 1.3  POST /api/auth/2fa/send-otp/   ← NEW: send OTP email for login
  US 1.3  POST /api/auth/2fa/enable/
  US 1.3  POST /api/auth/2fa/disable/
  US 1.4  POST /api/auth/forgot-password/
  US 1.4  POST /api/auth/reset-password/
  US 1.5  POST /api/auth/logout/
  US 1.5  POST /api/auth/logout-all/
  US 1.x  POST /api/auth/token/refresh/
"""
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError

from .serializers import (
    CustomTokenObtainPairSerializer,
    PasswordResetRequestSerializer,
    PasswordResetConfirmSerializer,
    TwoFASetupSerializer,
    TwoFAEnableSerializer,
    TwoFADisableSerializer,
    Send2FAOtpSerializer,
)
from .services import AuthService


# ── US 1.1 — Login ────────────────────────────────────────────────────────────

class LoginView(TokenObtainPairView):
    """
    POST /api/auth/login/
    Body: { "email": "...", "password": "...", "two_fa_code": "..." (if 2FA) }
    Response: { "access": "...", "refresh": "...", "user": {...} }

    When 2FA is enabled and no two_fa_code is provided:
    → 400 { "code": "2fa_required", "requires_2fa": true, "email": "..." }
    The frontend should then call POST /api/auth/2fa/send-otp/ to trigger the email.
    """
    permission_classes = [AllowAny]
    serializer_class = CustomTokenObtainPairSerializer


# ── US 1.5 — Logout ───────────────────────────────────────────────────────────

class LogoutView(APIView):
    """
    POST /api/auth/logout/
    Blacklists the refresh token, invalidating the session.
    Body: { "refresh": "<refresh_token>" }
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if not refresh_token:
            return Response(
                {"detail": "Token de rafraîchissement requis."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            token = RefreshToken(refresh_token)
            token.blacklist()
        except TokenError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)

        return Response({"detail": "Déconnexion réussie."})


class LogoutAllDevicesView(APIView):
    """
    POST /api/auth/logout-all/
    US 1.5 — Logout from ALL devices by rotating refresh tokens.
    Blacklists all outstanding tokens for the user.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        from rest_framework_simplejwt.token_blacklist.models import OutstandingToken, BlacklistedToken
        from django.utils import timezone

        tokens = OutstandingToken.objects.filter(user=request.user)
        for token in tokens:
            BlacklistedToken.objects.get_or_create(token=token)

        return Response({"detail": "Déconnecté de tous les appareils."})


# ── US 1.2 — Email Verification ───────────────────────────────────────────────

class VerifyEmailView(APIView):
    """
    GET /api/auth/verify-email/<token>/
    US 1.2 — Verify email address via link sent after registration.
    """
    permission_classes = [AllowAny]

    def get(self, request, token):
        user, error = AuthService.verify_email_token(token)
        if error and not user:
            return Response({"detail": error}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"detail": "Email vérifié avec succès. Vous pouvez maintenant vous connecter."})


class ResendVerificationEmailView(APIView):
    """
    POST /api/auth/resend-verification/
    Resend verification email (authenticated user whose email is not verified).
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user
        if user.email_verified:
            return Response({"detail": "Votre email est déjà vérifié."})

        AuthService.send_verification_email(user, request)
        return Response({"detail": "Email de vérification renvoyé."})


# ── US 1.4 — Password Reset ───────────────────────────────────────────────────

class ForgotPasswordView(APIView):
    """
    POST /api/auth/forgot-password/
    US 1.4 — Request a password reset link (sent to email if found).
    Always returns 200 to prevent user enumeration.
    Body: { "email": "..." }
    """
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        AuthService.send_password_reset_email(
            serializer.validated_data["email"], request
        )
        return Response({
            "detail": "Si cette adresse email est enregistrée, vous recevrez un lien de réinitialisation."
        })


class ResetPasswordView(APIView):
    """
    POST /api/auth/reset-password/
    US 1.4 — Confirm password reset with token.
    Body: { "token": "...", "new_password": "...", "confirm_password": "..." }
    """
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        success, message = AuthService.confirm_password_reset(
            token=serializer.validated_data["token"],
            new_password=serializer.validated_data["new_password"],
        )
        if not success:
            return Response({"detail": message}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"detail": message})


# ── US 1.3 — 2FA Management ───────────────────────────────────────────────────

class Send2FAOtpView(APIView):
    """
    POST /api/auth/2fa/send-otp/
    US 1.3 — Send a 2FA OTP code to the user's email during login.
    Called from the login page when user has 2FA enabled.
    Body: { "email": "user@example.com" }
    No authentication required (user is not yet logged in).
    """
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = Send2FAOtpSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"].lower().strip()

        from apps.users.models import User
        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            # Silent — don't reveal whether email exists
            return Response({
                "detail": "Si ce compte existe et a le 2FA activé, un code a été envoyé."
            })

        if not user.two_factor_enabled:
            return Response({
                "detail": "Le 2FA n'est pas activé pour ce compte."
            }, status=status.HTTP_400_BAD_REQUEST)

        AuthService.send_2fa_otp_email(user)

        return Response({
            "detail": f"Un code de vérification a été envoyé à {user.email}. Valable 10 minutes."
        })


class TwoFASetupView(APIView):
    """
    POST /api/auth/2fa/setup/
    US 1.3 — Initiate 2FA setup: sends OTP to user's email.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.two_factor_enabled:
            return Response(
                {"detail": "Le 2FA est déjà activé."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        data = AuthService.setup_2fa(request.user)
        return Response(data)


class TwoFAEnableView(APIView):
    """
    POST /api/auth/2fa/enable/
    US 1.3 — Confirm and enable 2FA after receiving OTP email.
    Body: { "code": "123456" }
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = TwoFAEnableSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        success, message = AuthService.enable_2fa(
            request.user, serializer.validated_data["code"]
        )
        if not success:
            return Response({"detail": message}, status=status.HTTP_400_BAD_REQUEST)

        # Generate backup codes
        backup_codes = [
            f"{__import__('secrets').token_hex(4).upper()}-{__import__('secrets').token_hex(4).upper()}"
            for _ in range(8)
        ]
        return Response({"detail": message, "backup_codes": backup_codes})


class TwoFADisableView(APIView):
    """
    POST /api/auth/2fa/disable/
    US 1.3 — Disable 2FA (requires current OTP code sent to email).
    Body: { "code": "123456" }
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = TwoFADisableSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        success, message = AuthService.disable_2fa(
            request.user, serializer.validated_data["code"]
        )
        if not success:
            return Response({"detail": message}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"detail": message})


class TwoFAStatusView(APIView):
    """GET /api/auth/2fa/status/ — Check current 2FA status."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({
            "two_factor_enabled": request.user.two_factor_enabled,
            "email": request.user.email,
        })