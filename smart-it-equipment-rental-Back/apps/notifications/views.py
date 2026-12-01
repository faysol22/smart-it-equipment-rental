# apps/notifications/views.py
from decimal import Decimal
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Notification, NotificationPreference, NotifStatus, NotifType
from .serializers import (
    MarkReadSerializer,
    NotificationPreferenceSerializer,
    NotificationSerializer,
)


# ─── Helpers permissions ──────────────────────────────────────────────────────

def _is_admin(user):
    return user.role and user.role.name == "admin"


def _is_responsable_it(user):
    return user.role and user.role.name == "responsable_it"


def _is_technicien(user):
    return user.role and user.role.name == "technicien"


# ═══════════════════════════════════════════════════════════
# MES NOTIFICATIONS
# ═══════════════════════════════════════════════════════════

class MesNotificationsView(APIView):
    """
    GET /api/notifications/mes/

    Cycle de vie :
      archive=false → Actives  : notifs non lues  +  notifs lues cette session (is_archived=False)
      archive=true  → Archive  : notifs lues sessions précédentes (is_archived=True)

    À chaque appel archive=false :
      1. On retourne ce qui reste (non lues + lues cette session/précédentes non archivées)
      2. On marque comme lues les notifs non encore lues (pour effacer le badge)
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Always return all non-archived notifications (YouTube-style persistent history)
        # Notifications are never auto-archived or auto-marked-read on fetch
        qs = Notification.objects.filter(
            destinataire=request.user,
            is_archived=False,
        ).exclude(statut='FAILED')

        # Optional type filter
        type_notif = request.query_params.get("type_notif")
        if type_notif:
            qs = qs.filter(type_notif=type_notif)

        # Pagination
        page = int(request.query_params.get("page", 1))
        per_page = int(request.query_params.get("per_page", 50))
        start = (page - 1) * per_page
        total = qs.count()
        results = list(qs[start: start + per_page])



        unread = Notification.non_lues_count(request.user)

        return Response({
            "count": total,
            "unread": unread,
            "results": NotificationSerializer(results, many=True).data,
        })


class MarkReadView(APIView):
    """
    POST /api/notifications/mark-read/
    Marque comme lues SANS archiver — elles restent visibles dans la liste (YouTube-style).
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        ser = MarkReadSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data

        qs = Notification.objects.filter(destinataire=request.user)
        if d.get("mark_all"):
            updated = qs.exclude(statut=NotifStatus.READ).update(
                statut=NotifStatus.READ,
                lu=True,
                read_at=timezone.now(),
                # is_archived reste False — les notifs restent visibles
            )
        else:
            ids = d.get("notification_ids", [])
            updated = qs.filter(id__in=ids).update(
                statut=NotifStatus.READ,
                lu=True,
                read_at=timezone.now(),
                # is_archived reste False — les notifs restent visibles
            )

        return Response({"marked_read": updated})


# ═══════════════════════════════════════════════════════════
# SCRUM-58 : TABLEAU DE BORD RETARDS (Responsable IT)
# ═══════════════════════════════════════════════════════════

class RetardDashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not (_is_responsable_it(request.user) or _is_admin(request.user)):
            return Response(
                {"detail": "Accès réservé au Responsable IT."},
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            from apps.location_interne.models import LocationInterne
            from apps.location_externe.models import LocationExterne
            from datetime import date

            aujourd_hui = date.today()
            
            # ── 1. Retards Internes (Employés) ──
            # On exclut ce qui est déjà rendu ou annulé
            retards_int = LocationInterne.objects.filter(
                date_fin__lt=aujourd_hui
            ).exclude(
                statut__in=["returned", "terminated", "cancelled", "rejected", "RETOURNEE", "TERMINEE", "ANNULEE", "REJETEE"]
            ).select_related("demandeur", "equipment")

            # ── 2. Retards Externes (Clients) ──
            retards_ext = LocationExterne.objects.filter(
                date_fin__lt=aujourd_hui
            ).exclude(
                statut__in=["TERMINEE", "terminated", "returned", "RETOURNEE", "ANNULEE", "cancelled", "REJETEE", "rejected"]
            ).select_related("demandeur").prefetch_related("location_equipements__equipement")

            data = []
            
            # Traitement Internes
            for loc in retards_int:
                jr = (aujourd_hui - loc.date_fin).days
                # Pas de pénalité financière pour les employés, mais suivi du retard
                montant_retard = Decimal('0')

                data.append({
                    "location_id": loc.id,
                    "type": "INTERNE",
                    "employee_email": loc.demandeur.email,
                    "equipment": loc.equipment.nom if loc.equipment else "Inconnu",
                    "end_date": loc.date_fin,
                    "jours_retard": jr,
                    "montant_retard": float(montant_retard),
                    "niveau_alerte": (
                        "CRITIQUE" if jr >= 7
                        else "ESCALADE" if jr >= 3
                        else "ALERTE"
                    ),
                })

            # Traitement Externes
            for loc in retards_ext:
                jr = (aujourd_hui - loc.date_fin).days
                eq_names = ", ".join([le.equipement.nom for le in loc.location_equipements.all()]) or "Équipements externes"
                
                # Pénalité : 2x tarif journalier (cohérent avec traiter_retards.py)
                duree_initiale = max((loc.date_fin - loc.date_debut).days, 1)
                tarif_j = loc.montant_ht / Decimal(str(duree_initiale))
                montant_retard = tarif_j * Decimal('2.0') * Decimal(str(jr))

                data.append({
                    "location_id": loc.id,
                    "type": "EXTERNE",
                    "employee_email": loc.demandeur.email,
                    "equipment": eq_names,
                    "end_date": loc.date_fin,
                    "jours_retard": jr,
                    "montant_retard": float(montant_retard),
                    "niveau_alerte": (
                        "CRITIQUE" if jr >= 7
                        else "ESCALADE" if jr >= 3
                        else "ALERTE"
                    ),
                })

            data.sort(key=lambda x: x["jours_retard"], reverse=True)

            return Response({
                "total_retards": len(data),
                "critiques_j7": sum(1 for d in data if d["jours_retard"] >= 7),
                "escalades_j3": sum(1 for d in data if 3 <= d["jours_retard"] < 7),
                "alertes_j1": sum(1 for d in data if d["jours_retard"] < 3),
                "retards": data,
            })

        except Exception as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ═══════════════════════════════════════════════════════════
# SCRUM-59 : NOTIFICATIONS TECHNICIEN
# ═══════════════════════════════════════════════════════════

class TechNotificationsView(APIView):
    permission_classes = [IsAuthenticated]

    TECH_TYPES = [
        NotifType.TECH_CONTROLE,
        NotifType.TECH_MAINTENANCE,
        NotifType.TECH_RETOUR,
    ]

    def get(self, request):
        if not _is_technicien(request.user):
            return Response(
                {"detail": "Accès réservé aux techniciens."},
                status=status.HTTP_403_FORBIDDEN,
            )

        archive = request.query_params.get("archive", "false").lower() == "true"

        base_qs = Notification.objects.filter(
            destinataire=request.user,
            type_notif__in=self.TECH_TYPES,
        )

        if archive:
            qs = base_qs.filter(statut=NotifStatus.READ, is_archived=True)
        else:
            # On ne fait plus d'auto-archivage pour garder l'historique visible
            qs = base_qs.filter(is_archived=False)

        results = list(qs[:50])

        if not archive and results:
            ids = [n.id for n in results if n.statut != NotifStatus.READ]
            if ids:
                Notification.objects.filter(id__in=ids).update(
                    statut=NotifStatus.READ,
                    lu=True,
                    read_at=timezone.now(),
                    # is_archived reste False
                )
                for n in results:
                    if n.id in ids:
                        n.statut = NotifStatus.READ
                        n.lu = True

        return Response({
            "count": qs.count(),
            "unread": Notification.non_lues_count(request.user),
            "archive": archive,
            "results": NotificationSerializer(results, many=True).data,
        })


# ═══════════════════════════════════════════════════════════
# SCRUM-60 : HISTORIQUE NOTIFICATIONS (Admin)
# ═══════════════════════════════════════════════════════════

class HistoriqueNotificationsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not _is_admin(request.user):
            return Response(
                {"detail": "Accès réservé à l'administrateur."},
                status=status.HTTP_403_FORBIDDEN,
            )

        qs = Notification.objects.select_related("destinataire")

        user_id = request.query_params.get("user_id")
        type_notif = request.query_params.get("type_notif")
        statut_f = request.query_params.get("statut")
        canal = request.query_params.get("canal")
        date_from = request.query_params.get("date_from")
        date_to = request.query_params.get("date_to")
        search = request.query_params.get("search")

        if user_id:
            qs = qs.filter(destinataire_id=user_id)
        if type_notif:
            qs = qs.filter(type_notif=type_notif)
        if statut_f:
            qs = qs.filter(statut=statut_f)
        if canal:
            qs = qs.filter(canal=canal)
        if date_from:
            qs = qs.filter(created_at__date__gte=date_from)
        if date_to:
            qs = qs.filter(created_at__date__lte=date_to)
        if search:
            qs = qs.filter(
                Q(titre__icontains=search)
                | Q(message__icontains=search)
                | Q(destinataire__email__icontains=search)
                | Q(nom_equipement__icontains=search)
            )

        total = qs.count()
        par_type = {i["type_notif"]: i["nb"] for i in qs.values("type_notif").annotate(nb=Count("id"))}
        par_statut = {i["statut"]: i["nb"] for i in qs.values("statut").annotate(nb=Count("id"))}
        par_canal = {i["canal"]: i["nb"] for i in qs.values("canal").annotate(nb=Count("id"))}

        page = int(request.query_params.get("page", 1))
        per_page = int(request.query_params.get("per_page", 20))
        start = (page - 1) * per_page
        results = qs[start: start + per_page]

        return Response({
            "total": total,
            "par_statut": par_statut,
            "par_type": par_type,
            "par_canal": par_canal,
            "results": NotificationSerializer(results, many=True).data,
        })


# ═══════════════════════════════════════════════════════════
# PRÉFÉRENCES UTILISATEUR
# ═══════════════════════════════════════════════════════════

class PreferencesView(APIView):
    permission_classes = [IsAuthenticated]

    def _get_or_create_prefs(self, user):
        prefs, _ = NotificationPreference.objects.get_or_create(user=user)
        return prefs

    def get(self, request):
        return Response(NotificationPreferenceSerializer(
            self._get_or_create_prefs(request.user)
        ).data)

    def put(self, request):
        prefs = self._get_or_create_prefs(request.user)
        ser = NotificationPreferenceSerializer(prefs, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)


# ═══════════════════════════════════════════════════════════
# BADGE COUNT
# ═══════════════════════════════════════════════════════════

class UnreadCountView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({"unread": Notification.non_lues_count(request.user)})
