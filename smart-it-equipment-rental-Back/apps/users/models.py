"""
apps/users/models.py
Custom User model based on UML class diagram with OTP email verification.
Includes separate profile tables for each user type.
"""

import uuid

import random


from django.contrib.auth.models import (
    AbstractBaseUser,
    PermissionsMixin,
    BaseUserManager
)
from django.db import models
from django.utils import timezone


# ─────────────────────────────────────────────
# Permission
# Stores individual permissions (e.g. "can_view_reports")
# ─────────────────────────────────────────────

class Permission(models.Model):
    name_permission = models.CharField(max_length=100, unique=True)
    codename = models.CharField(max_length=100, unique=True)

    def __str__(self):
        return self.name_permission


# ─────────────────────────────────────────────
# Role
# Each user has one role (admin, employee, client, etc.)
# A role can have many permissions via UserGroup
# ─────────────────────────────────────────────

class Role(models.Model):
    ROLE_CHOICES = [
        ("admin", "Administrateur"),
        ("employee", "Employé"),
        ("client", "Client"),
        ("responsable_it", "Responsable IT"),
        ("technicien", "Technicien Maintenance"),
    ]
    name = models.CharField(max_length=50, unique=True, choices=ROLE_CHOICES)
    permissions = models.ManyToManyField(
        Permission,
        through="UserGroup",
        blank=True
    )

    def __str__(self):
        return self.name


# ─────────────────────────────────────────────
# UserGroup
# Junction table linking Role to Permission (many-to-many)
# ─────────────────────────────────────────────

class UserGroup(models.Model):
    role = models.ForeignKey(Role, on_delete=models.CASCADE)
    permission = models.ForeignKey(Permission, on_delete=models.CASCADE)

    class Meta:
        unique_together = ("role", "permission")


# ─────────────────────────────────────────────
# Custom User Manager
# Handles user creation logic
# ─────────────────────────────────────────────

class UserManager(BaseUserManager):

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("Email is required")
        email = self.normalize_email(email)
        # Account is inactive until email is verified
        extra_fields.setdefault("actif", False)
        extra_fields.setdefault("email_verified", False)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        # Superusers are active and verified by default
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("actif", True)
        extra_fields.setdefault("email_verified", True)
        return self.create_user(email, password, **extra_fields)


# ─────────────────────────────────────────────
# User Model (Utilisateur in UML)
# Base table for all user types
# Extended by Administrateur, Employe, Client, ResponsableIT, TechnicienMaintenance
# ─────────────────────────────────────────────

class User(AbstractBaseUser, PermissionsMixin):
    # Basic contact info

    email    = models.EmailField(unique=True)
    nom      = models.CharField(max_length=100, blank=True)
    prenom   = models.CharField(max_length=100, blank=True)
    telephone = models.CharField(max_length=20, blank=True)
    adresse  = models.TextField(blank=True)

    photo_profil = models.ImageField(upload_to="profiles/", null=True, blank=True)

    # Two-Factor Authentication fields
    two_factor_enabled = models.BooleanField(default=False)
    two_factor_secret = models.CharField(max_length=64, blank=True)
    backup_codes = models.JSONField(default=list, blank=True)

    # System fields
    date_creation = models.DateTimeField(default=timezone.now)
    actif = models.BooleanField(default=False)          # False until email is verified
    is_staff = models.BooleanField(default=False)
    is_superuser = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)

    # Role assigned to this user
    role = models.ForeignKey(
        Role, null=True, blank=True, on_delete=models.SET_NULL, related_name="users"
    )

    # Email verification via 6-digit OTP
    email_verified = models.BooleanField(default=False)         # False until OTP confirmed
    email_verification_token = models.CharField(max_length=6, blank=True)
    email_verification_sent_at = models.DateTimeField(null=True, blank=True)

    # Login security — track failed attempts and lock account if needed
    failed_login_attempts = models.PositiveSmallIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    objects = UserManager()

    def __str__(self):
        full_name = self.get_full_name()
        return full_name if full_name.strip() else self.email

    def get_full_name(self):
        """Retourne le prénom et le nom avec un espace."""
        full_name = f"{self.prenom} {self.nom}".strip()
        return full_name

    def get_short_name(self):
        """Retourne le prénom."""
        return self.prenom.strip() if self.prenom else self.email


    @property
    def is_active(self):
        """
        Maps Django's expected `is_active` → our custom `actif` field.
        Required by SimpleJWT and DRF to validate tokens.
        Without this, all authenticated API calls return 401.
        """
        return self.actif

    @is_active.setter
    def is_active(self, value):
        self.actif = value

    def get_profile(self):
        """Return the profile object matching the user type."""
        for attr in ["admin_profile", "employe_profile", "client_profile",
                     "responsable_it_profile", "technicien_profile"]:
            try:
                return getattr(self, attr)
            except Exception:
                pass
        return None

    def get_user_type(self):
        """Return the role name as a string (e.g. 'client', 'technicien')."""
        return self.role.name if self.role else None

    def get_role_permissions(self):
        """Return a set of permission strings like 'users.view_client' based on the user's role."""
        if not self.role:
            return set()
        # Fetch the linked custom permissions and format them as 'app.codename' for Django Auth
        perms = self.role.permissions.values_list('codename', flat=True)
        return {f"users.{codename}" for codename in perms}

    # ── Account Lock Methods ───────────────────

    @property
    def is_locked(self):
        """Return True if the account is currently locked."""
        return self.locked_until and timezone.now() < self.locked_until

    def increment_failed_login(self):
        """Increment failed login counter; lock account after 5 attempts for 15 minutes."""
        self.failed_login_attempts += 1
        if self.failed_login_attempts >= 5:
            from datetime import timedelta
            self.locked_until = timezone.now() + timedelta(minutes=15)
        self.save(update_fields=["failed_login_attempts", "locked_until"])

    def reset_failed_login(self):
        """Reset failed login counter and remove the lock."""
        self.failed_login_attempts = 0
        self.locked_until = None
        self.save(update_fields=["failed_login_attempts", "locked_until"])



    # ── Email OTP Methods ──────────────────────

    def generate_email_otp(self):
        """Generate a 6-digit OTP code for email verification and save it with a timestamp."""
        otp = f"{random.randint(100000, 999999)}"
        self.email_verification_token = otp
        self.email_verification_sent_at = timezone.now()
        self.save(update_fields=["email_verification_token", "email_verification_sent_at"])
        return otp


# ─────────────────────────────────────────────
# Administrateur
# Profile table for admin users.
# Linked 1-to-1 with User.
# ─────────────────────────────────────────────

class Administrateur(models.Model):
    user = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name="admin_profile"
    )
    # Access level: super admin can manage other admins
    niveau_acces = models.CharField(
        max_length=20,
        choices=[("super", "Super Admin"), ("normal", "Admin Normal")],
        default="normal"
    )

    def __str__(self):
        return f"Admin: {self.user.email}"


# ─────────────────────────────────────────────
# Employe
# Profile table for standard employees.
# Fields from UML: matricule + departement
# An employee can execute (effectuer) a Location.
# ─────────────────────────────────────────────

class Employe(models.Model):
    user = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name="employe_profile"
    )
    matricule = models.CharField(max_length=50, unique=True)    # Employee ID number
    departement = models.CharField(max_length=100)              # Department name

    type_employe = models.CharField(
        max_length=20,
        choices=[
            ('permanent', 'Permanent'),
            ('temporaire', 'Temporaire'),
        ],
        default='permanent'
    )


    def __str__(self):
        return f"Employé: {self.user.email} — {self.matricule}"


# ─────────────────────────────────────────────
# Client
# Profile table for customers.
# Fields from UML: typeClient + verifie + dateVerification
# A client can make rentals (Location) and has a Score.
# ─────────────────────────────────────────────

class Client(models.Model):

    TYPE_CHOICES = [
        ("particulier", "Particulier"),      # Individual person
        ("professionnel", "Professionnel"),  # Self-employed / freelancer
        ("entreprise", "Entreprise"),        # Company
    ]
    user = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name="client_profile",
        null=True, blank=True
    )
    type_client = models.CharField(max_length=20, choices=TYPE_CHOICES)
    verifie = models.BooleanField(default=False)                    # Admin verification status
    date_verification = models.DateTimeField(null=True, blank=True) # When admin verified client


    # Supporting documents
    piece_identite = models.FileField(upload_to="documents/identity/", null=True, blank=True)
    siret = models.CharField(max_length=14, blank=True)             # French business ID
    kbis = models.FileField(upload_to="documents/kbis/", null=True, blank=True)

    
    # Platform-wide contract
    contrat_general_signe = models.BooleanField(default=False)      # True if client signed the general contract

    # Score client
    score = models.IntegerField(default=70)
    score_level = models.CharField(
        max_length=20,
        choices=[("PLATINUM", "Platine"), ("GOLD", "Or"), ("SILVER", "Argent"), ("BRONZE", "Bronze")],
        default="SILVER"
    )
    total_rentals = models.PositiveIntegerField(default=0)
    on_time_returns = models.PositiveIntegerField(default=0)


    def __str__(self):
        if self.user:
            return f"Client: {self.user.email} ({self.type_client})"
        return "Client"


# ─────────────────────────────────────────────
# ResponsableIT
# Profile table for IT managers.
# Fields from UML: matricule + departement
# Manages (gerer) Conflicts and reviews (consulter) Reports.
# ─────────────────────────────────────────────

class ResponsableIT(models.Model):
    user = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name="responsable_it_profile"
    )
    matricule = models.CharField(max_length=50, unique=True)    # Employee ID number
    departement = models.CharField(max_length=100, default="IT")

    def __str__(self):
        return f"Resp. IT: {self.user.email} — {self.matricule}"


# ─────────────────────────────────────────────
# TechnicienMaintenance
# Profile table for maintenance technicians.
# Fields from UML: matricule + departement
# Generates (generer) Reports and handles Incidents.
# ─────────────────────────────────────────────

class TechnicienMaintenance(models.Model):
    SPECIALITE_CHOICES = [
        ("mecanique", "Mécanique"),
        ("electrique", "Électrique"),
        ("hydraulique", "Hydraulique"),
        ("electronique", "Électronique"),
        ("generale", "Maintenance Générale"),
    ]

    user = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name="technicien_profile"
    )
    matricule = models.CharField(max_length=50, unique=True)        # Employee ID number
    departement = models.CharField(max_length=100, default="Maintenance")
    specialite = models.CharField(
        max_length=50, choices=SPECIALITE_CHOICES, default="generale"
    )
    disponible = models.BooleanField(default=True)  # Whether technician is available for work

    def __str__(self):
        return f"Technicien: {self.user.email} — {self.specialite}"




# ─────────────────────────────────────────────
# PasswordResetToken
# Stores temporary tokens for password reset requests.
# Token expires after 30 minutes.
# ─────────────────────────────────────────────

class PasswordResetToken(models.Model):
    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="reset_tokens"
    )
    token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    used = models.BooleanField(default=False)   # True once the token has been used

    def is_expired(self):
        """Return True if the token is older than 30 minutes."""
        from datetime import timedelta
        return timezone.now() > self.created_at + timedelta(minutes=30)

    def __str__(self):
        return f"Reset token for {self.user.email}"

