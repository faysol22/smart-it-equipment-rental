"""
apps/users/views.py
Views for user management — Sprint 1
"""
import random
from datetime import timedelta

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone
from rest_framework import generics, status, permissions
from rest_framework.parsers import MultiPartParser, FormParser   # ✅ إصلاح الـ parser
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.views import APIView
from .permissions import IsAdmin;

from .models import User, Client, Role
from .serializers import (
    UserSerializer,
    UserProfileUpdateSerializer,
    ChangePasswordSerializer,
    EmployeeRegisterSerializer,
    ClientRegisterSerializer,
    AdminUserListSerializer,
    AdminUserUpdateSerializer,
    ClientVerificationSerializer,
    RoleSerializer,
)
from .permissions import IsAdmin, IsOwnerOrAdmin



# ── US 1.6 — Profile ─────────────────────────────────────────────────────────

class MeView(generics.RetrieveUpdateAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        if self.request.method in ("PUT", "PATCH"):
            return UserProfileUpdateSerializer
        return UserSerializer

    def get_object(self):
        return self.request.user

    def update(self, request, *args, **kwargs):
        kwargs["partial"] = True
        return super().update(request, *args, **kwargs)


class ChangePasswordView(APIView):
    """POST /api/users/me/change-password/"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        return Response({"detail": "Mot de passe modifié avec succès."})


# ── US 1.2 — Client Registration ─────────────────────────────────────────────

class ClientPreRegisterView(APIView):
    """
    POST /api/users/pre-register/

    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email     = request.data.get("email")
        password  = request.data.get("password")
        nom       = request.data.get("nom", "").strip()
        prenom    = request.data.get("prenom", "").strip()

        telephone = request.data.get("telephone", "")
        adresse   = request.data.get("adresse", "")

        if not email or not password:
            return Response(
                {"detail": "Email et mot de passe sont requis."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not nom or not prenom:
            return Response(
                {"detail": "Nom et prénom sont requis."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if User.objects.filter(email=email).exists():
            return Response(
                {"detail": "Un compte avec cet email existe déjà."},
                status=status.HTTP_400_BAD_REQUEST
            )

        role = Role.objects.filter(name="client").first()

        user = User.objects.create_user(
            email     = email,
            password  = password,
            nom       = nom,
            prenom    = prenom,

            telephone = telephone,
            adresse   = adresse,
            actif     = False,
            role      = role,
        )

        otp_code = user.generate_email_otp()

        send_mail(
            subject        = "Votre code de vérification — IT Park",
            message        = (
                f"Bonjour {prenom} {nom},\n\n"

                f"Votre code de vérification est : {otp_code}\n\n"
                f"Ce code expire dans 10 minutes.\n\n"
                f"Si vous n'avez pas créé de compte, ignorez cet email."
            ),

            from_email     = settings.DEFAULT_FROM_EMAIL,
            recipient_list = [user.email],
            fail_silently  = False,

        )

        return Response(
            {"detail": "Compte créé. Vérifiez votre email pour le code OTP."},
            status=status.HTTP_201_CREATED
        )


class ClientCompleteProfileView(APIView):
    """
    POST /api/users/complete-profile/
    الخطوة 3 — إضافة نوع العميل والوثائق بعد التحقق من OTP
    Body (multipart): { email, type_client, siret?, piece_identite?, kbis? }
    """
    permission_classes = [permissions.AllowAny]
    parser_classes     = [MultiPartParser, FormParser]   # ✅ الإصلاح الرئيسي

    def post(self, request):
        email       = request.data.get("email")
        type_client = request.data.get("type_client")

        if not email or not type_client:
            return Response(
                {"detail": "Email et type_client sont requis."},
                status=status.HTTP_400_BAD_REQUEST
            )

        valid_types = ["particulier", "professionnel", "entreprise"]
        if type_client not in valid_types:
            return Response(
                {"detail": f"type_client doit être: {', '.join(valid_types)}."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "Utilisateur introuvable."},
                status=status.HTTP_404_NOT_FOUND
            )

        # التأكد من التحقق من OTP أولاً
        if not user.email_verified:
            return Response(
                {"detail": "Email non vérifié. Veuillez vérifier votre OTP d'abord."},
                status=status.HTTP_403_FORBIDDEN
            )

        # التأكد من عدم وجود ملف عميل مسبقاً
        if hasattr(user, "client_profile"):
            return Response(
                {"detail": "Profil client déjà complété."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # إنشاء ملف العميل — الحساب يبقى غير مفعّل حتى موافقة الأدمين
        Client.objects.create(
            user           = user,
            type_client    = type_client,
            siret          = request.data.get("siret", ""),
            piece_identite = request.FILES.get("piece_identite"),
            kbis           = request.FILES.get("kbis"),
            verifie        = False,   # ✅ ينتظر موافقة الأدمين
        )

        # الحساب يبقى غير مفعّل حتى موافقة الأدمين
        user.actif = False
        user.save(update_fields=["actif"])

        # إرسال إيميل للعميل بأن طلبه قيد المراجعة
        send_mail(

            subject        = "Demande reçue — IT Park",
            message        = (
                f"Bonjour,\n\n"
                f"Nous avons bien reçu votre demande d'inscription.\n"
                f"Notre équipe va examiner vos documents et vous informer "
                f"par email dès que votre compte sera validé.\n\n"
                f"Merci pour votre confiance.\n\n"
                f"— L'équipe IT Park"
            ),
            from_email     = settings.DEFAULT_FROM_EMAIL,
            recipient_list = [user.email],
            fail_silently  = True,

        )

        return Response(
            {"detail": "Profil soumis. Vous recevrez un email après validation par notre équipe."},
            status=status.HTTP_200_OK
        )


# ── التحقق من OTP ─────────────────────────────────────────────────────────────

class VerifyOTPView(APIView):
    """
    POST /api/users/verify-otp/
    Body: { "email": "...", "otp": "123456" }
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = request.data.get("email")
        otp   = request.data.get("otp")

        if not email or not otp:
            return Response(
                {"detail": "Email et OTP sont requis."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "Utilisateur introuvable."},
                status=status.HTTP_404_NOT_FOUND
            )

        if user.email_verified:
            return Response(
                {"detail": "Ce compte est déjà vérifié."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not user.email_verification_sent_at or \
           timezone.now() > user.email_verification_sent_at + timedelta(minutes=10):
            return Response(
                {"detail": "OTP expiré. Veuillez demander un nouveau code."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if user.email_verification_token != otp:
            return Response(
                {"detail": "OTP invalide."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # ✅ التحقق من الإيميل فقط — الحساب يبقى غير مفعّل حتى موافقة الأدمين
        user.email_verified            = True
        user.actif                     = False   # ينتظر الأدمين
        user.email_verification_token  = ""
        user.save(update_fields=["email_verified", "actif", "email_verification_token"])

        return Response(
            {"detail": "Email vérifié ✅. Complétez votre profil pour finaliser l'inscription."},
            status=status.HTTP_200_OK
        )


# ── إعادة إرسال OTP ───────────────────────────────────────────────────────────

class ResendOTPView(APIView):
    """
    POST /api/users/resend-otp/
    Body: { "email": "..." }
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = request.data.get("email")

        if not email:
            return Response(
                {"detail": "Email est requis."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "Utilisateur introuvable."},
                status=status.HTTP_404_NOT_FOUND
            )

        if user.email_verified:
            return Response(
                {"detail": "Ce compte est déjà vérifié."},
                status=status.HTTP_400_BAD_REQUEST
            )

        otp_code = user.generate_email_otp()

        send_mail(

            subject        = "Votre nouveau code de vérification — IT Park",
            message        = (
                f"Bonjour {user.email},\n\n"
                f"Votre nouveau code de vérification est : {otp_code}\n\n"
                f"Ce code expire dans 10 minutes."
            ),
            from_email     = settings.DEFAULT_FROM_EMAIL,
            recipient_list = [user.email],
            fail_silently  = False,

        )

        return Response(
            {"detail": "Un nouveau code a été envoyé à votre email."},
            status=status.HTTP_200_OK
        )


# ── US 1.7 — Admin: إدارة المستخدمين ────────────────────────────────────────

class AdminUserListView(generics.ListAPIView):
    """GET /api/users/admin/users/"""
    permission_classes = [IsAdmin]
    serializer_class   = AdminUserListSerializer

    def get_queryset(self):
        qs     = User.objects.select_related("role").prefetch_related("client_profile").order_by("-date_creation")
        role   = self.request.query_params.get("role")
        actif  = self.request.query_params.get("actif")
        search = self.request.query_params.get("search")

        if role:
            qs = qs.filter(role__name=role)
        if actif is not None:
            qs = qs.filter(actif=actif.lower() == "true")
        if search:
            qs = qs.filter(email__icontains=search)
        return qs


class AdminUserDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET   /api/users/admin/users/<id>/
    PATCH /api/users/admin/users/<id>/
    """
    permission_classes = [IsAdmin]
    queryset           = User.objects.select_related("role")

    def get_serializer_class(self):
        if self.request.method in ("PUT", "PATCH"):
            return AdminUserUpdateSerializer
        return AdminUserListSerializer

    def update(self, request, *args, **kwargs):
        kwargs["partial"] = True
        return super().update(request, *args, **kwargs)


class AdminEmployeeCreateView(generics.CreateAPIView):
    """POST /api/users/admin/employees/"""
    permission_classes = [IsAdmin]
    serializer_class   = EmployeeRegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            {"detail": f"Compte employé créé pour {user.email}."},
            status=status.HTTP_201_CREATED,
        )


class AdminClientVerifyView(APIView):
    """
    POST /api/users/admin/clients/<id>/verify/
    US 1.7 — الأدمين يوافق أو يرفض طلب العميل ويرسل إيميل
    Body: { "action": "approve" | "reject", "reason": "..." (اختياري للرفض) }
    """
    permission_classes = [IsAdmin]   # غيّرها لـ IsAdmin في الإنتاج

    def post(self, request, pk):
        try:
            client = Client.objects.select_related("user").get(pk=pk)
        except Client.DoesNotExist:
            return Response({"detail": "Client introuvable."}, status=404)

        action = request.data.get("action", "approve")  # approve | reject
        reason = request.data.get("reason", "")

        if action == "approve":
            # ✅ الموافقة على الطلب
            client.verifie          = True
            client.date_verification = timezone.now()
            client.save(update_fields=["verifie", "date_verification"])

            client.user.actif = True
            client.user.save(update_fields=["actif"])

            # ✅ إيميل الترحيب

            send_mail(

                subject        = "🎉 Compte approuvé — Bienvenue sur IT Park !",
                message        = (
                    f"Bonjour,\n\n"
                    f"Félicitations ! Votre compte a été approuvé par notre équipe.\n\n"
                    f"Vous pouvez maintenant vous connecter et accéder à toutes "
                    f"les fonctionnalités de la plateforme IT Park.\n\n"
                    f"👉 Connectez-vous ici : http://localhost:5173/login\n\n"
                    f"Bienvenue parmi nous !\n\n"
                    f"— L'équipe IT Park"
                ),

                from_email     = settings.DEFAULT_FROM_EMAIL,
                recipient_list = [client.user.email],
                fail_silently  = False,

            )

            return Response({
                "detail": f"Client {client.user.email} approuvé et activé. Email envoyé."
            })

        elif action == "reject":
            # ❌ رفض الطلب
            client.verifie = False
            client.save(update_fields=["verifie"])

            client.user.actif = False
            client.user.save(update_fields=["actif"])

            # ❌ إيميل الرفض
            reason_text = f"\n\nMotif : {reason}" if reason else ""

            send_mail(

                subject        = "Demande refusée — IT Park",
                message        = (
                    f"Bonjour,\n\n"
                    f"Après examen de votre dossier, nous avons le regret de vous informer "
                    f"que votre demande d'accès à la plateforme IT Park a été refusée."
                    f"{reason_text}\n\n"
                    f"Si vous pensez qu'il s'agit d'une erreur ou si vous souhaitez "
                    f"soumettre de nouveaux documents, veuillez nous contacter à : "
                    f"{settings.DEFAULT_FROM_EMAIL}\n\n"
                    f"— L'équipe IT Park"
                ),
                from_email     = settings.DEFAULT_FROM_EMAIL,
                recipient_list = [client.user.email],
                fail_silently  = False,

            )

            return Response({
                "detail": f"Client {client.user.email} refusé. Email de notification envoyé."
            })

        else:
            return Response(
                {"detail": "Action invalide. Utilisez 'approve' ou 'reject'."},
                status=status.HTTP_400_BAD_REQUEST
            )


class AdminUnlockUserView(APIView):
    """POST /api/users/admin/users/<id>/unlock/"""
    permission_classes = [IsAdmin]

    def post(self, request, pk):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({"detail": "Utilisateur introuvable."}, status=404)

        user.reset_failed_login()
        return Response({"detail": f"Compte de {user.email} déverrouillé."})


# ── Roles ─────────────────────────────────────────────────────────────────────

class RoleListView(generics.ListAPIView):
    """GET /api/users/roles/"""
    permission_classes = [IsAdmin]
    serializer_class   = RoleSerializer
    queryset           = Role.objects.prefetch_related("permissions")


# ── Password Reset ────────────────────────────────────────────────────────────

class PasswordResetRequestView(APIView):
    """
    POST /api/users/password-reset/request/
    Body: { "email": "..." }
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = request.data.get("email")

        if not email:
            return Response(
                {"detail": "Email est requis."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "Si cet email existe, un code vous sera envoyé."},
                status=status.HTTP_200_OK
            )

        otp_code = user.generate_email_otp()


        send_mail(

            subject        = "Réinitialisation de mot de passe — IT Park",
            message        = (
                f"Bonjour {user.email},\n\n"
                f"Votre code de réinitialisation est : {otp_code}\n\n"
                f"Ce code expire dans 10 minutes.\n\n"
                f"Si vous n'avez pas demandé de réinitialisation, ignorez cet email."
            ),

            from_email     = settings.DEFAULT_FROM_EMAIL,
            recipient_list = [user.email],
            fail_silently  = False,

        )

        return Response(
            {"detail": "Si cet email existe, un code vous sera envoyé."},
            status=status.HTTP_200_OK
        )


class PasswordResetVerifyOTPView(APIView):
    """
    POST /api/users/password-reset/verify-otp/
    Body: { "email": "...", "otp": "123456" }
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = request.data.get("email")
        otp   = request.data.get("otp")

        if not email or not otp:
            return Response(
                {"detail": "Email et OTP sont requis."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "Utilisateur introuvable."},
                status=status.HTTP_404_NOT_FOUND
            )

        if not user.email_verification_sent_at or \
           timezone.now() > user.email_verification_sent_at + timedelta(minutes=10):
            return Response(
                {"detail": "OTP expiré. Veuillez demander un nouveau code."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if user.email_verification_token != otp:
            return Response(
                {"detail": "OTP invalide."},
                status=status.HTTP_400_BAD_REQUEST
            )

        user.email_verification_token = ""
        user.save(update_fields=["email_verification_token"])

        return Response(
            {"detail": "OTP vérifié. Vous pouvez maintenant réinitialiser votre mot de passe."},
            status=status.HTTP_200_OK
        )


class PasswordResetConfirmView(APIView):
    """
    POST /api/users/password-reset/confirm/
    Body: { "email": "...", "new_password": "...", "confirm_password": "..." }
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email            = request.data.get("email")
        new_password     = request.data.get("new_password")
        confirm_password = request.data.get("confirm_password")

        if not email or not new_password or not confirm_password:
            return Response(
                {"detail": "Tous les champs sont requis."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if new_password != confirm_password:
            return Response(
                {"detail": "Les mots de passe ne correspondent pas."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if len(new_password) < 8:
            return Response(
                {"detail": "Le mot de passe doit contenir au moins 8 caractères."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "Utilisateur introuvable."},
                status=status.HTTP_404_NOT_FOUND
            )

        if user.email_verification_token != "":
            return Response(
                {"detail": "Veuillez d'abord vérifier votre OTP."},
                status=status.HTTP_403_FORBIDDEN
            )

        user.set_password(new_password)
        user.save(update_fields=["password"])

        return Response(
            {"detail": "Mot de passe réinitialisé avec succès."},
            status=status.HTTP_200_OK
        )