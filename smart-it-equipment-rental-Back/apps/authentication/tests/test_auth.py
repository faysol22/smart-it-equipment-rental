"""
apps/authentication/tests/test_auth.py
Tests Sprint 1 — Authentification & Gestion des Utilisateurs
"""
import pytest
from django.urls import reverse
from django.utils import timezone
from datetime import timedelta
from rest_framework.test import APITestCase, APIClient
from apps.users.models import User, Role, Client


# ── Helper ────────────────────────────────────────────────────────────────────

def create_user(email="user@test.com", password="Str0ngPass!", actif=True,
                email_verified=True, role_name="client"):
    role, _ = Role.objects.get_or_create(name=role_name)
    user = User.objects.create_user(
        email=email,
        password=password,
        actif=actif,
        email_verified=email_verified,
        role=role,
    )
    return user


def create_admin(email="admin@test.com", password="Str0ngPass!"):
    role, _ = Role.objects.get_or_create(name="admin")
    user = User.objects.create_superuser(
        email=email,
        password=password,
    )
    user.role = role
    user.save()
    return user


# ── UC1 — Login ───────────────────────────────────────────────────────────────

class LoginTestCase(APITestCase):

    def setUp(self):
        self.url = reverse("auth-login")
        self.user = create_user(
            email="login@test.com",
            password="Str0ngPass!",
            actif=True,
            email_verified=True,
        )

    def test_login_success(self):
        res = self.client.post(self.url, {
            "email": "login@test.com",
            "password": "Str0ngPass!",
        })
        self.assertEqual(res.status_code, 200)
        self.assertIn("access", res.data)
        self.assertIn("refresh", res.data)

    def test_login_wrong_password(self):          # ✅ داخل الـ class
        res = self.client.post(self.url, {
            "email": "login@test.com",
            "password": "WrongPass!",
        })
        self.assertIn(res.status_code, [400, 401])

    def test_login_nonexistent_email(self):       # ✅ داخل الـ class
        res = self.client.post(self.url, {
            "email": "nobody@test.com",
            "password": "Str0ngPass!",
        })
        self.assertIn(res.status_code, [400, 401])

    def test_login_inactive_account(self):        # ✅ داخل الـ class
        self.user.actif = False
        self.user.save()
        res = self.client.post(self.url, {
            "email": "login@test.com",
            "password": "Str0ngPass!",
        })
        self.assertIn(res.status_code, [400, 401])

    def test_login_account_locked(self):          # ✅ داخل الـ class
        self.user.locked_until = timezone.now() + timedelta(minutes=30)
        self.user.save()
        res = self.client.post(self.url, {
            "email": "login@test.com",
            "password": "Str0ngPass!",
        })
        self.assertIn(res.status_code, [400, 401])

    def test_failed_logins_increment(self):       # ✅ داخل الـ class
        for _ in range(3):
            self.client.post(self.url, {
                "email": "login@test.com",
                "password": "WrongPass!",
            })
        self.user.refresh_from_db()
        self.assertGreater(self.user.failed_login_attempts, 0)


# ── UC2 — Client Registration ─────────────────────────────────────────────────

class ClientRegistrationTestCase(APITestCase):

    def setUp(self):
        self.url = reverse("client-pre-register")

    def test_register_particulier(self):
        res = self.client.post(self.url, {
            "email": "particulier@test.com",
            "password": "Str0ngPass!",
            "telephone": "0600000000",
            "adresse": "10 Rue de Paris",
        })
        self.assertEqual(res.status_code, 201)
        self.assertTrue(User.objects.filter(email="particulier@test.com").exists())

    def test_register_duplicate_email(self):
        self.client.post(self.url, {
            "email": "dup@test.com",
            "password": "Str0ngPass!",
        })
        res = self.client.post(self.url, {
            "email": "dup@test.com",
            "password": "Str0ngPass!",
        })
        self.assertEqual(res.status_code, 400)

    def test_register_missing_email(self):
        res = self.client.post(self.url, {
            "password": "Str0ngPass!",
        })
        self.assertEqual(res.status_code, 400)

    def test_register_missing_password(self):
        res = self.client.post(self.url, {
            "email": "nopass@test.com",
        })
        self.assertEqual(res.status_code, 400)

    def test_register_creates_inactive_user(self):
        self.client.post(self.url, {
            "email": "inactive@test.com",
            "password": "Str0ngPass!",
        })
        user = User.objects.get(email="inactive@test.com")
        self.assertFalse(user.actif)
        self.assertFalse(user.email_verified)


# ── OTP ───────────────────────────────────────────────────────────────────────

class OTPTestCase(APITestCase):

    def setUp(self):
        self.user = create_user(
            email="otp@test.com",
            actif=False,
            email_verified=False,
        )
        self.verify_url = reverse("verify-otp")
        self.resend_url = reverse("resend-otp")

    def test_verify_otp_success(self):
        otp = self.user.generate_email_otp()
        res = self.client.post(self.verify_url, {
            "email": "otp@test.com",
            "otp": otp,
        })
        self.assertEqual(res.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.email_verified)

    def test_verify_otp_invalid(self):
        self.user.generate_email_otp()
        res = self.client.post(self.verify_url, {
            "email": "otp@test.com",
            "otp": "000000",
        })
        self.assertEqual(res.status_code, 400)

    def test_verify_otp_expired(self):
        otp = self.user.generate_email_otp()
        self.user.email_verification_sent_at = (
            timezone.now() - timedelta(minutes=15)
        )
        self.user.save()
        res = self.client.post(self.verify_url, {
            "email": "otp@test.com",
            "otp": otp,
        })
        self.assertEqual(res.status_code, 400)

    def test_resend_otp_success(self):
        res = self.client.post(self.resend_url, {
            "email": "otp@test.com",
        })
        self.assertEqual(res.status_code, 200)

    def test_resend_otp_already_verified(self):
        self.user.email_verified = True
        self.user.save()
        res = self.client.post(self.resend_url, {
            "email": "otp@test.com",
        })
        self.assertEqual(res.status_code, 400)


# ── Password Reset ────────────────────────────────────────────────────────────

class PasswordResetTestCase(APITestCase):

    def setUp(self):
        self.user = create_user(email="reset@test.com")
        self.request_url = reverse("password-reset-request")
        self.verify_url  = reverse("password-reset-verify")
        self.confirm_url = reverse("password-reset-confirm")

    def test_forgot_password_always_200(self):
        res = self.client.post(self.request_url, {
            "email": "nonexistent@test.com",
        })
        self.assertEqual(res.status_code, 200)

    def test_forgot_password_existing_email(self):
        res = self.client.post(self.request_url, {
            "email": "reset@test.com",
        })
        self.assertEqual(res.status_code, 200)

    def test_reset_password_valid_flow(self):
        self.client.post(self.request_url, {"email": "reset@test.com"})
        self.user.refresh_from_db()
        otp = self.user.email_verification_token
        res = self.client.post(self.verify_url, {
            "email": "reset@test.com",
            "otp": otp,
        })
        self.assertEqual(res.status_code, 200)
        res = self.client.post(self.confirm_url, {
            "email": "reset@test.com",
            "new_password": "NewStr0ng!Pass",
            "confirm_password": "NewStr0ng!Pass",
        })
        self.assertEqual(res.status_code, 200)

    def test_reset_password_mismatch(self):
        self.client.post(self.request_url, {"email": "reset@test.com"})
        self.user.refresh_from_db()
        otp = self.user.email_verification_token
        self.client.post(self.verify_url, {
            "email": "reset@test.com",
            "otp": otp,
        })
        res = self.client.post(self.confirm_url, {
            "email": "reset@test.com",
            "new_password": "NewStr0ng!Pass",
            "confirm_password": "DifferentPass!",
        })
        self.assertEqual(res.status_code, 400)

    def test_reset_password_short_password(self):
        res = self.client.post(self.confirm_url, {
            "email": "reset@test.com",
            "new_password": "123",
            "confirm_password": "123",
        })
        self.assertEqual(res.status_code, 400)


# ── Logout ────────────────────────────────────────────────────────────────────

class LogoutTestCase(APITestCase):

    def setUp(self):
        self.user = create_user(email="logout@test.com")
        self.logout_url  = reverse("auth-logout")
        self.refresh_url = reverse("token-refresh")
        login = self.client.post(reverse("auth-login"), {
            "email": "logout@test.com",
            "password": "Str0ngPass!",
        })
        self.access  = login.data["access"]
        self.refresh = login.data["refresh"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.access}")

    def test_logout_blacklists_token(self):
        res = self.client.post(self.logout_url, {
            "refresh": self.refresh,
        })
        self.assertEqual(res.status_code, 200)

    def test_refresh_after_logout_fails(self):
        self.client.post(self.logout_url, {"refresh": self.refresh})
        res = self.client.post(self.refresh_url, {"refresh": self.refresh})
        self.assertEqual(res.status_code, 401)


# ── Profile ───────────────────────────────────────────────────────────────────

class ProfileTestCase(APITestCase):

    def setUp(self):
        self.user = create_user(email="profile@test.com")
        self.me_url       = reverse("user-me")
        self.password_url = reverse("change-password")
        login = self.client.post(reverse("auth-login"), {
            "email": "profile@test.com",
            "password": "Str0ngPass!",
        })
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login.data['access']}"
        )

    def test_get_profile(self):
        res = self.client.get(self.me_url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["email"], "profile@test.com")

    def test_update_telephone(self):
        res = self.client.patch(self.me_url, {"telephone": "0699999999"})
        self.assertEqual(res.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.telephone, "0699999999")

    def test_change_password_success(self):
        res = self.client.post(self.password_url, {
            "old_password": "Str0ngPass!",
            "new_password": "NewStr0ng!123",
            "confirm_password": "NewStr0ng!123",
        })
        self.assertEqual(res.status_code, 200)

    def test_change_password_wrong_old(self):
        res = self.client.post(self.password_url, {
            "old_password": "WrongOld!",
            "new_password": "NewStr0ng!123",
            "confirm_password": "NewStr0ng!123",
        })
        self.assertEqual(res.status_code, 400)


# ── Admin User Management ─────────────────────────────────────────────────────

class AdminUserManagementTestCase(APITestCase):

    def setUp(self):
        self.admin = create_admin(email="superadmin@test.com")
        self.list_url = reverse("admin-user-list")
        login = self.client.post(reverse("auth-login"), {
            "email": "superadmin@test.com",
            "password": "Str0ngPass!",
        })
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login.data['access']}"
        )

    def test_admin_list_users(self):
        res = self.client.get(self.list_url)
        self.assertEqual(res.status_code, 200)

    def test_admin_deactivate_user(self):
        user = create_user(email="target@test.com")
        url  = reverse("admin-user-detail", kwargs={"pk": user.pk})
        res  = self.client.patch(url, {"actif": False})
        self.assertEqual(res.status_code, 200)
        user.refresh_from_db()
        self.assertFalse(user.actif)

    def test_non_admin_cannot_list_users(self):
        regular = create_user(email="regular@test.com")
        login   = self.client.post(reverse("auth-login"), {
            "email": "regular@test.com",
            "password": "Str0ngPass!",
        })
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login.data['access']}"
        )
        res = self.client.get(self.list_url)
        self.assertEqual(res.status_code, 403)