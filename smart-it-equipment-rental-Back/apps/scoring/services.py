# apps/scoring/services.py
from django.utils import timezone
from datetime import timedelta
from django.db import models



from .models import UserScore, HistoriqueScore, AbusUtilisateur, Badge, BadgeUtilisateur

class SystemeScoringService:
    """
    Service central pour la gestion du score et de la fiabilité (UC-5)
    """

    @staticmethod

    def mettre_a_jour_apres_retour(utilisateur, type_retour, jours_retard=0, 
                                    degradation_detectee=False, 
                                    communication_proactive=False,
                                    retour_id=None):  # ✅ Nouveau paramètre
        
        score, _ = UserScore.objects.get_or_create(utilisateur=utilisateur)

        # ✅ Eviter le double calcul sur le même retour
        if retour_id:
            cache_key = f"score_calcule_retour_{retour_id}"
            from django.core.cache import cache
            if cache.get(cache_key):
                return score  # Déjà calculé
            cache.set(cache_key, True, timeout=3600) 

        
        # 1. Barème Délais (Max 40)
        if type_retour == 'anticipe':
            score.points_delais = min(40, score.points_delais + 3)
            score.retours_anticipes += 1
        elif type_retour == 'a_temps':
            score.points_delais = min(40, score.points_delais + 2)
            score.retours_a_temps += 1
        elif type_retour == 'retard':
            if jours_retard >= 3:
                score.points_delais = max(0, score.points_delais - 15)
                score.retards_3j_plus += 1
            else:
                score.points_delais = max(0, score.points_delais - 5)
                score.retards_1j += 1
        
        # 2. Barème État (Max 30)
        if degradation_detectee:
            score.points_etat = max(0, score.points_etat - 20)
            score.degradations_non_declarees += 1
        else:
            score.points_etat = min(30, score.points_etat + 1)

        # 3. Barème Fréquence (Max 20)
        score.points_frequence = min(20, score.points_frequence + 0.5)

        # 4. Barème Communication (Max 10)
        if communication_proactive:
            score.points_communication = min(10, score.points_communication + 2)

        # Recalcul du total
        score.score_total = (
            score.points_delais + score.points_etat + 
            score.points_frequence + score.points_communication
        )
        
        # M-A-J Niveau
        score.niveau = score.calculer_niveau()
        score.save()
        
        # Sauvegarde Historique
        HistoriqueScore.objects.create(score_utilisateur=score, valeur_score=score.score_total)
        
        # Actions automatiques suite au changement de score
        SystemeScoringService.verifier_comportements_abusifs(utilisateur)
        SystemeScoringService.attribuer_badges_automatiques(utilisateur)
        
        return score

    @staticmethod
    def verifier_comportements_abusifs(utilisateur):
        """
        Règles métier :
        - 3 retards en 6 mois      → Avertissement
        - 5 retards en 6 mois      → Blocage temporaire (1 mois)
        - Dégradation répétée (2+) → Blocage permanent
        """
        from django.utils import timezone
        from datetime import timedelta
        from apps.catalog.models import RetourEquipement

        score, _ = UserScore.objects.get_or_create(utilisateur=utilisateur)

        # ── Fenêtre glissante 6 mois ──────────────────────────────
        six_mois_ago = timezone.now() - timedelta(days=180)

        # Compter les retards RÉELS en BDD sur les 6 derniers mois
        # en lisant les RetourEquipement liés à cet utilisateur
        retours_recent = RetourEquipement.objects.filter(
            location__demandeur=utilisateur,
            date_retour__gte=six_mois_ago,
            valide_par__isnull=False,
        )

        retards_6mois = 0
        degradations_total = 0

        for retour in retours_recent:
            date_retour = retour.date_retour.date()
            date_fin    = retour.location.end_date
            if date_retour > date_fin:
                retards_6mois += 1
            if retour.a_degradation:
                degradations_total += 1

        # ── RÈGLE 3 : Dégradation répétée → Blocage PERMANENT ────
        if degradations_total >= 2:
            # Ne pas créer si un blocage permanent est déjà actif
            if not AbusUtilisateur.objects.filter(
                utilisateur=utilisateur,
                type_abus='blocage_perm',
                est_actif=True
            ).exists():
                # Vérifier qu'un nouveau blocage est justifié
                # (pas déjà traité pour ce même nombre de dégradations)
                dernier_blocage_perm = AbusUtilisateur.objects.filter(
                    utilisateur=utilisateur,
                    type_abus='blocage_perm',
                ).order_by('-date_debut').first()

                # Compter les dégradations APRÈS le dernier blocage levé
                date_ref = dernier_blocage_perm.date_fin if dernier_blocage_perm and dernier_blocage_perm.date_fin else None
                if date_ref:
                    degradations_nouvelles = RetourEquipement.objects.filter(
                        location__demandeur=utilisateur,
                        date_retour__gt=date_ref,
                        valide_par__isnull=False,
                        etat__in=('reparer', 'hs')
                    ).count()
                    if degradations_nouvelles < 2:
                        return "SEUIL_DEJA_TRAITE"

                AbusUtilisateur.objects.create(
                    utilisateur=utilisateur,
                    type_abus='blocage_perm',
                    raison=f"Dégradations répétées : {degradations_total} dégradation(s) constatée(s).",
                    date_fin=None,  # permanent
                )
                return "BLOCAGE_PERM"

        # ── RÈGLE 2 : 5 retards en 6 mois → Blocage TEMPORAIRE ───
        elif retards_6mois >= 5:
            if not AbusUtilisateur.objects.filter(
                utilisateur=utilisateur,
                type_abus='blocage_temp',
                est_actif=True
            ).exists():
                dernier_blocage = AbusUtilisateur.objects.filter(
                    utilisateur=utilisateur,
                    type_abus='blocage_temp',
                ).order_by('-date_debut').first()

                # Compter les retards APRÈS le dernier blocage levé
                date_ref = dernier_blocage.date_fin if dernier_blocage and dernier_blocage.date_fin else None
                if date_ref:
                    retards_nouveaux = RetourEquipement.objects.filter(
                        location__demandeur=utilisateur,
                        date_retour__gt=date_ref,
                        valide_par__isnull=False,
                    ).filter(
                        # retards uniquement
                        date_retour__date__gt=models.F('location__end_date')
                    ).count()
                    if retards_nouveaux < 5:
                        return "SEUIL_DEJA_TRAITE"

                AbusUtilisateur.objects.create(
                    utilisateur=utilisateur,
                    type_abus='blocage_temp',
                    raison=f"5 retards détectés sur les 6 derniers mois ({retards_6mois} retards).",
                    date_fin=timezone.now() + timedelta(days=30),
                )
                return "BLOCAGE_TEMP"

        # ── RÈGLE 1 : 3 retards en 6 mois → Avertissement ────────
        elif retards_6mois >= 3:
            if not AbusUtilisateur.objects.filter(
                utilisateur=utilisateur,
                type_abus='avertissement',
                est_actif=True
            ).exists():
                AbusUtilisateur.objects.create(
                    utilisateur=utilisateur,
                    type_abus='avertissement',
                    raison=f"3 retards détectés sur les 6 derniers mois ({retards_6mois} retards).",
                )
                return "AVERTISSEMENT"


        return "OK"

    @staticmethod
    def attribuer_badges_automatiques(utilisateur):
        """
        Logique d'attribution des badges (UC-5.3)
        """
        score, _ = UserScore.objects.get_or_create(utilisateur=utilisateur)

        # Badge Ponctuel
        if score.points_delais >= 30:
            SystemeScoringService._attribuer_badge(utilisateur, 'ponctuel')
        else:
            SystemeScoringService._retirer_badge(utilisateur, 'ponctuel')

        # Badge Responsable
        if score.points_etat >= 30:
            SystemeScoringService._attribuer_badge(utilisateur, 'responsable')
        else:
            SystemeScoringService._retirer_badge(utilisateur, 'responsable')

        # Badge Fidèle
        if score.points_frequence >= 15:
            SystemeScoringService._attribuer_badge(utilisateur, 'fidele')
        else:
            SystemeScoringService._retirer_badge(utilisateur, 'fidele')

    @staticmethod
    def _attribuer_badge(utilisateur, code_badge):
        # Utilisation de iexact pour éviter les soucis de casse (Ponctuel vs ponctuel)
        badge = Badge.objects.filter(nom__iexact=code_badge).first()

        if badge:
            BadgeUtilisateur.objects.get_or_create(utilisateur=utilisateur, badge=badge)

    @staticmethod

    def _retirer_badge(utilisateur, code_badge):
        """Supprime le badge si l'utilisateur ne remplit plus les conditions."""
        badge = Badge.objects.filter(nom__iexact=code_badge).first()
        if badge:
            BadgeUtilisateur.objects.filter(utilisateur=utilisateur, badge=badge).delete()

    @staticmethod
    def est_utilisateur_bloque(utilisateur):
        """Vérifie si l'utilisateur est actuellement sous le coup d'un blocage actif."""
        # ✅ FIX: On filtre par est_actif=True ET (date_fin est nulle OU date_fin dans le futur)
        # Bash el user ma yo93odch bloqué à vie ki toufa el date_fin.
        now = timezone.now()
        return AbusUtilisateur.objects.filter(
            models.Q(date_fin__isnull=True) | models.Q(date_fin__gt=now),
            utilisateur=utilisateur, 
            est_actif=True,
            type_abus__in=['blocage_temp', 'blocage_perm'] 

        ).exists()

    @staticmethod
    def get_active_abus(utilisateur):
        """Récupère le dernier enregistrement d'abus actif pour contestation."""
        return AbusUtilisateur.objects.filter(
            utilisateur=utilisateur,
            est_actif=True
        ).order_by('-date_debut').first()

    @staticmethod
    def notifier_contestation(abus):
        """
        Notifie les responsables IT lorsqu'une contestation est soumise.
        """
        from django.contrib.auth import get_user_model
        from apps.notifications.models import Notification, NotifType, NotifChannel, NotifStatus
        from django.core.mail import send_mail
        from django.conf import settings

        User = get_user_model()
        # Envoie la notification au responsable IT au lieu de l'admin
        it_managers = User.objects.filter(role__name='responsable_it')
        
        emp_name = abus.utilisateur.get_full_name() or abus.utilisateur.email
        subject = f"[IT Park] ⚖️ Contestation de blocage - {emp_name}"
        titre = "⚖️ Nouvelle contestation reçue"
        message = (
            f"L'employé {emp_name} conteste son blocage ({abus.get_type_abus_display()}).\n\n"
            f"Raison initiale : {abus.raison}\n"
            f"Message de l'employé : {abus.commentaire_contestation}\n\n"
            f"Veuillez vous connecter pour réviser cette situation."
        )

        for manager in it_managers:
            # Notif In-App
            try:
                Notification.objects.create(
                    destinataire=manager,
                    type_notif=NotifType.GENERAL,
                    canal=NotifChannel.IN_APP,
                    statut=NotifStatus.SENT,
                    sent_at=timezone.now(),
                    titre=titre,
                    message=message
                )
            except Exception as e:
                print(f"[WARN] Notif In-App manager failed: {e}")

            # Email
            try:
                send_mail(
                    subject=subject,
                    message=message,
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[manager.email],
                    fail_silently=True
                )
            except Exception as e:
                print(f"[ERROR] Email manager failed: {e}")
