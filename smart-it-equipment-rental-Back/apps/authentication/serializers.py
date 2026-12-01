"""
apps/authentication/serializers.py
JWT + auth serializers for Sprint 1
"""
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth import authenticate
from django.utils import timezone


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    US 1.1 — Custom JWT login.
    Adds user role & type to token payload.
    Handles: account lock, email verification, 2FA challenge (email OTP).

    Login flow when 2FA is enabled:
      Step 1: POST { email, password }
              → 400 { code: "2fa_required", requires_2fa: true }
              (Frontend calls /api/auth/2fa/send-otp/ to trigger the email)
      Step 2: POST { email, password, two_fa_code: "123456" }
              → 200 { access, refresh, user }
    """

    def validate(self, attrs):
        from apps.authentication.services import AuthService

        email = attrs.get("email", "").lower().strip()
        password = attrs.get("password", "")

        # Fetch user first to check lock status
        from apps.users.models import User
        try:
            user = User.objects.select_related("role").get(email=email)
        except User.DoesNotExist:
            raise serializers.ValidationError({"detail": "Identifiants incorrects."})

        if user.is_locked:
            raise serializers.ValidationError({
                "detail": f"Compte verrouillé. Réessayez après {user.locked_until.strftime('%H:%M')}.",
                "code": "account_locked",
            })

        if not user.check_password(password):
            msg = AuthService.handle_failed_login(user)
            raise serializers.ValidationError({"detail": msg, "code": "invalid_credentials"})

        if not user.actif:
            raise serializers.ValidationError({
                "detail": "Votre compte est désactivé. Contactez l'administrateur.",
                "code": "account_inactive",
            })

        # 2FA check — email OTP
        if user.two_factor_enabled:
            two_fa_code = attrs.get("two_fa_code", "").strip()
            if not two_fa_code:
                raise serializers.ValidationError({
                    "detail": "Un code de vérification est requis. Cliquez sur « Envoyer le code » pour recevoir votre code par email.",
                    "code": "2fa_required",
                    "requires_2fa": True,
                    "email": user.email,
                })
            success, message = AuthService.verify_2fa_otp(user, two_fa_code)
            if not success:
                raise serializers.ValidationError({
                    "detail": message,
                    "code": "2fa_invalid",
                })

        # All checks passed — reset failed attempts
        user.reset_failed_login()

        data = super().validate(attrs)

        role_map = {
            "admin": "ADMIN",
            "employee": "EMPLOYEE",
            "client": "CLIENT",
            "responsable_it": "IT_MANAGER",
            "technicien": "TECHNICIAN"
        }
        mapped_role = role_map.get(user.role.name) if user.role else None

        # Enrich response with user info
        data["user"] = {
            "id": user.id,
            "email": user.email,
            "role": mapped_role,
            "email_verified": user.email_verified,
            "two_factor_enabled": user.two_factor_enabled,
        }
        return data

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        # Add custom claims
        role_map = {
            "admin": "ADMIN",
            "employee": "EMPLOYEE",
            "client": "CLIENT",
            "responsable_it": "IT_MANAGER",
            "technicien": "TECHNICIAN"
        }
        token["role"] = role_map.get(user.role.name) if user.role else None
        token["email"] = user.email
        return token

    # Allow extra field for 2FA OTP
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["two_fa_code"] = serializers.CharField(required=False, allow_blank=True)


class PasswordResetRequestSerializer(serializers.Serializer):
    """US 1.4 — Request password reset email."""
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    """US 1.4 — Confirm password reset with token."""
    token = serializers.UUIDField()
    new_password = serializers.CharField(min_length=8, write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    def validate(self, data):
        if data["new_password"] != data["confirm_password"]:
            raise serializers.ValidationError(
                {"confirm_password": "Les mots de passe ne correspondent pas."}
            )
        return data


class TwoFASetupSerializer(serializers.Serializer):
    """US 1.3 — Initiate 2FA setup (sends OTP to email)."""
    pass  # No input required


class TwoFAEnableSerializer(serializers.Serializer):
    """US 1.3 — Enable 2FA after confirming OTP from email."""
    code = serializers.CharField(min_length=6, max_length=6)


class TwoFADisableSerializer(serializers.Serializer):
    """US 1.3 — Disable 2FA (send OTP to confirm, then disable)."""
    code = serializers.CharField(min_length=6, max_length=6)


class Send2FAOtpSerializer(serializers.Serializer):
    """Send a 2FA OTP to the user's email during login."""
    email = serializers.EmailField()


class LogoutAllDevicesSerializer(serializers.Serializer):
    """US 1.5 — Logout from all devices."""
    refresh = serializers.CharField()