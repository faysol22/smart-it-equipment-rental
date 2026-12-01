"""
apps/users/serializers.py
Serializers for User, Profile, Role, Client entities — Sprint 1
"""
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers
from .models import User, Employe, Administrateur, Client, Role, Permission


class PermissionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Permission
        fields = ["id", "name_permission", "codename"]


class RoleSerializer(serializers.ModelSerializer):
    permissions = PermissionSerializer(many=True, read_only=True)

    class Meta:
        model = Role
        fields = ["id", "name", "permissions"]


# ── User serializers ──────────────────────────────────────

class UserSerializer(serializers.ModelSerializer):
    """Read-only public representation of a user."""
    role      = serializers.SerializerMethodField()
    user_type = serializers.SerializerMethodField()

    client_score = serializers.SerializerMethodField()


    def get_role(self, obj):
        if not obj.role:
            return None
        role_map = {
            "admin":         "ADMIN",
            "employee":      "EMPLOYEE",
            "client":        "CLIENT",
            "responsable_it": "IT_MANAGER",
            "technicien":    "TECHNICIAN"
        }
        return role_map.get(obj.role.name)

    def get_user_type(self, obj):
        if hasattr(obj, "admin_profile"):      return "admin"
        if hasattr(obj, "employe_profile"):    return "employee"
        if hasattr(obj, "client_profile"):     return "client"
        return "user"


    def get_client_score(self, obj):
        if hasattr(obj, "client_profile") and obj.client_profile:
            p = obj.client_profile
            return {
                "score": p.score,
                "level": p.score_level,
                "totalRentals": p.total_rentals,
                "onTimeReturns": p.on_time_returns,
            }
        return None

    class Meta:
        model  = User
        fields = [
            "id", "email", "nom", "prenom", "telephone", "adresse", "photo_profil",
            "two_factor_enabled", "email_verified", "date_creation",
            "actif", "role", "user_type", "client_score"

        ]
        read_only_fields = ["id", "email_verified", "date_creation"]


class UserProfileUpdateSerializer(serializers.ModelSerializer):

    """US 1.6 — Update nom, prenom, telephone, adresse, photo_profil."""
    class Meta:
        model  = User
        fields = ["nom", "prenom", "telephone", "adresse", "photo_profil"]



class ChangePasswordSerializer(serializers.Serializer):
    """US 1.6 — Change password (requires old password)."""
    old_password     = serializers.CharField(write_only=True)
    new_password     = serializers.CharField(write_only=True, validators=[validate_password])
    confirm_password = serializers.CharField(write_only=True)

    def validate(self, data):
        if data["new_password"] != data["confirm_password"]:
            raise serializers.ValidationError(
                {"confirm_password": "Les mots de passe ne correspondent pas."}
            )
        return data

    def validate_old_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Ancien mot de passe incorrect.")
        return value


# ── Registration serializers ──────────────────────────────

class EmployeeRegisterSerializer(serializers.ModelSerializer):
    """
    US 1.1 — Employee created by admin.
    Supports roles: employee, responsable_it, technicien, admin
    """
    # Note: validators=[] intentionally empty — we validate in validate() below
    # so that validation errors are raised BEFORE the atomic transaction starts.
    password    = serializers.CharField(write_only=True, min_length=8)
    matricule   = serializers.CharField(write_only=True)
    departement = serializers.CharField(write_only=True)
    role_name   = serializers.ChoiceField(
        choices=["employee", "responsable_it", "technicien", "admin"],
        write_only=True,
        default="employee"
    )

    class Meta:
        model  = User
        fields = [
            "email", "nom", "prenom", "password", "telephone", "adresse",
            "matricule", "departement", "role_name"
        ]

    def validate_password(self, value):
        """Run Django's password validators and return a human-readable French error."""
        from django.contrib.auth.password_validation import validate_password as dj_validate
        from django.core.exceptions import ValidationError as DjValidationError
        try:
            dj_validate(value)
        except DjValidationError:
            raise serializers.ValidationError(
                "Le mot de passe doit contenir au moins 8 caractères, "
                "ne pas être trop simple et ne pas être entièrement numérique."
            )
        return value

    def validate_matricule(self, value):
        """Reject duplicate matricules before touching the DB in a transaction."""
        from .models import Employe, ResponsableIT, TechnicienMaintenance
        if (Employe.objects.filter(matricule=value).exists() or
                ResponsableIT.objects.filter(matricule=value).exists() or
                TechnicienMaintenance.objects.filter(matricule=value).exists()):
            raise serializers.ValidationError("Ce matricule est déjà utilisé.")
        return value

    def create(self, validated_data):
        """All validation already done in validate_*. This only writes to the DB."""
        with transaction.atomic():
            matricule   = validated_data.pop("matricule")
            departement = validated_data.pop("departement")
            role_name   = validated_data.pop("role_name", "employee")

            validated_data["email_verified"] = True
            validated_data["actif"]          = True

            if role_name == "admin":
                validated_data["is_staff"] = True

            role, _ = Role.objects.get_or_create(name=role_name)
            validated_data["role"] = role

            user = User.objects.create_user(**validated_data)

            from .models import Employe, ResponsableIT, TechnicienMaintenance, Administrateur
            if role_name == "employee":
                Employe.objects.create(
                    user=user, matricule=matricule, departement=departement
                )
            elif role_name == "responsable_it":
                ResponsableIT.objects.create(
                    user=user, matricule=matricule, departement=departement
                )
            elif role_name == "technicien":
                TechnicienMaintenance.objects.create(
                    user=user, matricule=matricule,
                    departement=departement, specialite="generale"
                )
            elif role_name == "admin":
                Administrateur.objects.create(
                    user=user, niveau_acces="normal"
                )

            return user


class ClientRegisterSerializer(serializers.ModelSerializer):
    """US 1.2 — Client registration with identity verification."""
    password       = serializers.CharField(write_only=True, validators=[validate_password])
    type_client    = serializers.ChoiceField(choices=Client.TYPE_CHOICES, write_only=True)
    piece_identite = serializers.FileField(required=False, write_only=True)
    siret          = serializers.CharField(required=False, allow_blank=True, write_only=True)
    kbis           = serializers.FileField(required=False, write_only=True)

    class Meta:
        model  = User
        fields = [
            "email", "password", "telephone", "adresse",
            "type_client", "piece_identite", "siret", "kbis",
        ]

    def validate(self, data):
        t = data.get("type_client")
        if t == "professionnel" and not data.get("siret"):
            raise serializers.ValidationError({"siret": "SIRET requis pour un professionnel."})
        if t in ("professionnel", "entreprise") and not data.get("kbis"):
            raise serializers.ValidationError({"kbis": "KBIS requis pour ce type de client."})
        return data

    def create(self, validated_data):
        type_client    = validated_data.pop("type_client")
        piece_identite = validated_data.pop("piece_identite", None)
        siret          = validated_data.pop("siret", "")
        kbis           = validated_data.pop("kbis", None)

        role, _ = Role.objects.get_or_create(name="client")
        validated_data["role"] = role

        user = User.objects.create_user(**validated_data)

        Client.objects.create(
            user=user,
            type_client=type_client,
            piece_identite=piece_identite,
            siret=siret,
            kbis=kbis,
        )
        return user


# ── Admin user management serializers ────────────────────

class ClientProfileReadOnlySerializer(serializers.ModelSerializer):
    piece_identite = serializers.SerializerMethodField()
    kbis           = serializers.SerializerMethodField()

    def _build_url(self, file_field):
        """Return the relative path of the file (e.g. 'documents/identity/foo.pdf').
        The frontend constructs the full URL using BACKEND_URL + /media/ + path."""
        if not file_field:
            return None
        # file_field.name is the relative path stored in the DB
        return str(file_field) if file_field else None

    def get_piece_identite(self, obj):
        return self._build_url(obj.piece_identite)

    def get_kbis(self, obj):
        return self._build_url(obj.kbis)

    class Meta:
        model  = Client
        fields = [
            "id", "type_client", "verifie", "date_verification",
            "piece_identite", "siret", "kbis"
        ]


class AdminUserListSerializer(serializers.ModelSerializer):
    """US 1.7 — Admin: list & manage users."""
    role_name      = serializers.CharField(source="role.name", read_only=True)
    user_type      = serializers.SerializerMethodField()
    client_profile = ClientProfileReadOnlySerializer(read_only=True)
    adresse        = serializers.CharField(read_only=True)

    class Meta:
        model  = User
        fields = [

            "id", "email", "nom", "prenom", "telephone", "adresse", "email_verified",

            "actif", "role_name", "user_type", "date_creation",
            "failed_login_attempts", "locked_until", "client_profile",
        ]

    def get_user_type(self, obj):
        if hasattr(obj, "admin_profile"):   return "admin"
        if hasattr(obj, "employe_profile"): return "employee"
        if hasattr(obj, "client_profile"):  return "client"
        return "user"


class AdminUserUpdateSerializer(serializers.ModelSerializer):
    """Admin: update user info and role/status."""
    role_id = serializers.PrimaryKeyRelatedField(
        queryset=Role.objects.all(), source="role", required=False
    )
    # Extra fields for employee profiles
    matricule   = serializers.CharField(required=False, write_only=True)
    departement = serializers.CharField(required=False, write_only=True)

    class Meta:
        model  = User
        fields = ["email", "nom", "prenom", "telephone", "adresse", "actif", "role_id", "matricule", "departement"]

    def update(self, instance, validated_data):
        matricule   = validated_data.pop("matricule", None)
        departement = validated_data.pop("departement", None)
        
        # Update user fields
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        # Update profile fields if they exist
        profile = None
        if hasattr(instance, 'employe_profile'):
            profile = instance.employe_profile
        elif hasattr(instance, 'responsable_it_profile'):
            profile = instance.responsable_it_profile
        elif hasattr(instance, 'technicien_profile'):
            profile = instance.technicien_profile
        
        if profile:
            if matricule:   profile.matricule   = matricule
            if departement: profile.departement = departement
            profile.save()

        return instance


# ── Client verification (admin) ───────────────────────────

class ClientVerificationSerializer(serializers.ModelSerializer):
    """US 1.7 — Admin validates client account."""
    class Meta:
        model        = Client
        fields       = ["verifie", "date_verification"]
        read_only_fields = ["date_verification"]


# ── Two Factor Authentication ─────────────────────────────

class TwoFactorSetupSerializer(serializers.Serializer):
    secret  = serializers.CharField(read_only=True)
    qr_code = serializers.CharField(read_only=True)


class TwoFactorVerifySerializer(serializers.Serializer):
    token = serializers.CharField(max_length=6)


class BackupCodeSerializer(serializers.Serializer):
    backup_code = serializers.CharField(max_length=20)