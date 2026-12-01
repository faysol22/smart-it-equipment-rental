"""
apps/authentication/services.py
Business logic for Sprint 1 authentication features:
  - Email verification
  - Password reset (15min expiry)
  - 2FA via Email OTP (6-digit code, 10min expiry)
  - Session/token invalidation
"""
import random
import io
import base64
from django.core.mail import send_mail
from django.conf import settings
from django.utils import timezone


class AuthService:

    # ── Email Verification (US 1.2) ───────────────────────────────────────────

    @staticmethod
    def send_verification_email(user, request=None):
        """Send email with verification link. Token valid 24h."""
        base_url = (
            f"{request.scheme}://{request.get_host()}"
            if request else "http://localhost:8000"
        )
        verify_url = f"{base_url}/api/auth/verify-email/{user.email_verification_token}/"

        user.email_verification_sent_at = timezone.now()
        user.save(update_fields=["email_verification_sent_at"])

        send_mail(
            subject="Vérifiez votre adresse email — Plateforme Location",
            message=(
                f"Bonjour,\n\n"
                f"Cliquez sur le lien suivant pour vérifier votre email (valable 24h) :\n"
                f"{verify_url}\n\n"
                f"Si vous n'êtes pas à l'origine de cette demande, ignorez cet email."
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )

    @staticmethod
    def verify_email_token(token):
        """
        US 1.2 — Verify email token.
        Returns (user, error_message).
        """
        from apps.users.models import User
        from datetime import timedelta

        try:
            user = User.objects.get(email_verification_token=token)
        except User.DoesNotExist:
            return None, "Token invalide."

        if user.email_verified:
            return user, "Email déjà vérifié."

        expiry = user.email_verification_sent_at + timedelta(
            hours=settings.EMAIL_VERIFICATION_EXPIRY_HOURS
        )
        if timezone.now() > expiry:
            return None, "Token expiré. Demandez un nouveau lien de vérification."

        user.email_verified = True
        user.save(update_fields=["email_verified"])
        return user, None

    # ── Password Reset (US 1.4) ───────────────────────────────────────────────

    @staticmethod
    def send_password_reset_email(email, request=None):
        """
        US 1.4 — Send password reset link (valid 15 min).
        Returns True if email was found, False otherwise (always returns True
        to avoid user enumeration).
        """
        from apps.users.models import User, PasswordResetToken

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return  # Silent — don't reveal if email exists

        # Invalidate previous unused tokens
        PasswordResetToken.objects.filter(user=user, used=False).update(used=True)

        token_obj = PasswordResetToken.objects.create(user=user)

        base_url = (
            f"{request.scheme}://{request.get_host()}"
            if request else "http://localhost:8000"
        )
        reset_url = f"{base_url}/api/auth/reset-password/{token_obj.token}/"

        send_mail(
            subject="Réinitialisation de votre mot de passe",
            message=(
                f"Bonjour,\n\n"
                f"Vous avez demandé à réinitialiser votre mot de passe.\n"
                f"Cliquez sur ce lien (valable {settings.PASSWORD_RESET_LINK_EXPIRY_MINUTES} minutes) :\n"
                f"{reset_url}\n\n"
                f"Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.\n"
                f"Votre mot de passe ne sera pas modifié."
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )

    @staticmethod
    def confirm_password_reset(token, new_password):
        """
        US 1.4 — Confirm password reset with token.
        Returns (success: bool, message: str).
        """
        from apps.users.models import PasswordResetToken
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError

        try:
            token_obj = PasswordResetToken.objects.select_related("user").get(
                token=token, used=False
            )
        except PasswordResetToken.DoesNotExist:
            return False, "Token invalide ou déjà utilisé."

        if token_obj.is_expired():
            return False, "Token expiré. Veuillez faire une nouvelle demande."

        user = token_obj.user
        try:
            validate_password(new_password, user)
        except ValidationError as e:
            return False, " ".join(e.messages)

        user.set_password(new_password)
        user.save(update_fields=["password"])
        token_obj.used = True
        token_obj.save(update_fields=["used"])

        # Notify user
        send_mail(
            subject="Mot de passe modifié",
            message="Votre mot de passe a été modifié avec succès. Si ce n'est pas vous, contactez le support immédiatement.",
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=True,
        )
        return True, "Mot de passe réinitialisé avec succès."

    # ── 2FA via Email OTP (US 1.3) ────────────────────────────────────────────

    @staticmethod
    def send_2fa_otp_email(user):
        """
        Generate a 6-digit OTP, store it in two_factor_secret with timestamp,
        and send it to the user's email. Valid for 10 minutes.
        Returns the OTP (for testing/logging only — never expose in API response).
        """
        otp = f"{random.randint(100000, 999999)}"
        # Reuse two_factor_secret to store the OTP code temporarily
        user.two_factor_secret = otp
        user.email_verification_sent_at = timezone.now()  # reuse timestamp field
        user.save(update_fields=["two_factor_secret", "email_verification_sent_at"])

        send_mail(
            subject="Votre code de vérification — IT Park",
            message=(
                f"Bonjour,\n\n"
                f"Votre code de vérification à deux facteurs est :\n\n"
                f"    {otp}\n\n"
                f"Ce code est valable 10 minutes.\n\n"
                f"Si vous n'avez pas tenté de vous connecter, changez immédiatement votre mot de passe."
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
        return otp

    @staticmethod
    def verify_2fa_otp(user, code):
        """
        Verify the email OTP code for 2FA login.
        Returns (success: bool, message: str).
        OTP expires after 10 minutes.
        """
        from datetime import timedelta

        if not user.two_factor_secret or not user.email_verification_sent_at:
            return False, "Aucun code envoyé. Veuillez demander un nouveau code."

        # Check expiry (10 minutes)
        expiry = user.email_verification_sent_at + timedelta(minutes=10)
        if timezone.now() > expiry:
            return False, "Code expiré. Veuillez demander un nouveau code."

        if user.two_factor_secret != code.strip():
            return False, "Code invalide."

        # Invalidate the OTP after use
        user.two_factor_secret = ""
        user.save(update_fields=["two_factor_secret"])

        return True, "Code vérifié."

    @staticmethod
    def setup_2fa(user):
        """
        US 1.3 — Enable 2FA for the user (email OTP mode).
        Sends an OTP to confirm setup.
        """
        AuthService.send_2fa_otp_email(user)
        return {
            "detail": f"Un code de vérification a été envoyé à {user.email}. Entrez-le pour activer le 2FA.",
            "email": user.email,
        }

    @staticmethod
    def enable_2fa(user, code):
        """US 1.3 — Enable 2FA after verifying the setup OTP."""
        success, message = AuthService.verify_2fa_otp(user, code)
        if not success:
            return False, message
        user.two_factor_enabled = True
        user.save(update_fields=["two_factor_enabled"])
        return True, "Authentification à deux facteurs activée."

    @staticmethod
    def disable_2fa(user, code):
        """US 1.3 — Disable 2FA after verifying current OTP."""
        success, message = AuthService.verify_2fa_otp(user, code)
        if not success:
            return False, message
        user.two_factor_enabled = False
        user.two_factor_secret = ""
        user.save(update_fields=["two_factor_enabled", "two_factor_secret"])
        return True, "Authentification à deux facteurs désactivée."

    # ── Login security ────────────────────────────────────────────────────────

    @staticmethod
    def handle_failed_login(user):
        """Increment failed login counter and lock if threshold reached."""
        user.increment_failed_login()
        remaining = max(0, settings.MAX_LOGIN_ATTEMPTS - user.failed_login_attempts)
        if user.is_locked:
            return f"Compte verrouillé pour {settings.LOCKOUT_DURATION_MINUTES} minutes."
        return f"Identifiants incorrects. {remaining} tentative(s) restante(s)."