# apps/notifications/management/commands/traiter_retards.py
"""
Management command to process all overdue rentals:
  - Sends a critical in-app notification to the client
  - Applies a financial penalty (2x daily rate for external locations)
  - Deducts 5 trust score points per late day
  - Blocks the client if score drops below 50

Usage:
  python manage.py traiter_retards
  python manage.py traiter_retards --dry-run   (preview only, no DB changes)
"""
from datetime import date
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.utils import timezone


class Command(BaseCommand):
    help = "Traite tous les retards actifs : notifications critiques + penalites + deduction score."

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Affiche les retards sans creer de notifications ni penalites.",
        )

    def handle(self, *args, **options):
        dry_run = options["dry_run"]
        today = date.today()

        if dry_run:
            self.stdout.write(self.style.WARNING("MODE DRY-RUN - aucune modification en base"))

        from apps.location_externe.models import LocationExterne
        from apps.location_interne.models import LocationInterne
        from apps.notifications.models import Notification, NotifChannel, NotifStatus, NotifType
        from apps.scoring.services import SystemeScoringService
        from apps.scoring.models import UserScore, HistoriqueScore, AbusUtilisateur

        total_notifs = 0
        total_penalites = 0
        total_blocages = 0

        # ─── 0. Activer les locations PAYÉES dont la date de début est arrivée ────
        self.stdout.write(self.style.HTTP_INFO("\n=== ACTIVATION LOCATIONS PAYÉES ==="))
        try:
            from apps.location_externe.services import PaiementService
            if not dry_run:
                nb_activees = PaiementService.activer_locations_payees_dues()
                self.stdout.write(self.style.SUCCESS(
                    f"  {nb_activees} location(s) PAYÉE(s) → ACTIVE (date_debut atteinte)"
                ))
            else:
                from apps.location_externe.models import LocationExterne
                nb_preview = LocationExterne.objects.filter(
                    statut='PAYEE', date_debut__lte=today
                ).count()
                self.stdout.write(
                    f"  [DRY-RUN] {nb_preview} location(s) seraient activées aujourd'hui."
                )
        except Exception as exc:
            self.stdout.write(self.style.ERROR(f"  ERREUR activation PAYÉES: {exc}"))

        # --- 1. Locations Externes ---
        self.stdout.write(self.style.HTTP_INFO("\n=== RETARDS EXTERNES ==="))
        overdue_ext = LocationExterne.objects.filter(
            date_fin__lt=today
        ).exclude(
            statut__in=["TERMINEE", "terminated", "returned", "RETOURNEE", "ANNULEE", "cancelled", "REJETEE", "rejected"]
        ).select_related("demandeur").prefetch_related("location_equipements__equipement")

        self.stdout.write(f"  {overdue_ext.count()} location(s) en retard trouvee(s).")

        for loc in overdue_ext:
            jours = (today - loc.date_fin).days
            client = loc.demandeur
            noms = (
                ", ".join([le.equipement.nom for le in loc.location_equipements.all()])
                or f"Location #{loc.id}"
            )

            self.stdout.write(
                f"  -> #{loc.id} | {client.email} | {jours}j retard | {noms}"
            )

            # -- Detect if a previous penalty was already paid (persistent delay) --
            from apps.location_externe.models import Penalite
            already_paid = Penalite.objects.filter(
                location=loc,
                type_penalite='RETARD',
                statut='SOLDEE'
            ).exists()

            if not dry_run:
                # -- Notification critique au client --
                notif_ctx = dict(
                    location_id=loc.id,
                    nom_equipement=noms[:255],
                    statut=NotifStatus.SENT,
                    sent_at=timezone.now(),
                    canal=NotifChannel.IN_APP,
                )
                
                notif_type_client = NotifType.RETARD_J1 if jours < 3 else (NotifType.RETARD_J3 if jours < 7 else NotifType.RETARD_J7)
                titre_client = f"RETARD CRITIQUE ({jours}j) - {noms}"
                msg_client = (
                    f"SITUATION CRITIQUE !\n\n"
                    f"Votre location de \"{noms}\" est en retard de {jours} jour(s).\n"
                    f"Date de retour prevue : {loc.date_fin}\n\n"
                    f"Des penalites financieres sont appliquees pour chaque jour de retard.\n"
                    f"Retournez l'equipement IMMEDIATEMENT pour limiter les frais."
                )

                if already_paid:
                    titre_client = f"🆕 NOUVELLE PÉNALITÉ - RETARD PERSISTANT ({jours}j)"
                    msg_client = (
                        f"ATTENTION : RETARD PERSISTANT !\n\n"
                        f"Vous avez payé votre précédente pénalité, mais l'équipement \"{noms}\" n'a TOUJOURS PAS été retourné.\n"
                        f"Une NOUVELLE pénalité de retard est en cours de calcul pour les jours supplémentaires ({jours} jours au total).\n"
                        f"Veuillez rendre le matériel sans plus attendre."
                    )

                Notification.objects.create(
                    destinataire=client,
                    type_notif=notif_type_client,
                    titre=titre_client,
                    message=msg_client,
                    **notif_ctx
                )
                total_notifs += 1

                # -- Notification aux Responsables IT / Admins (Escalade) --
                from apps.notifications.tasks import _get_managers
                managers = _get_managers()
                
                type_escalade = NotifType.RETARD_J1
                if jours >= 7: type_escalade = NotifType.RETARD_J7
                elif jours >= 3: type_escalade = NotifType.RETARD_J3
                
                titre_mgr = f"⚠️ Alerte Retard J+{jours} — {noms} ({client.email})"
                msg_mgr = (
                    f"Alerte de retard niveau {type_escalade}.\n\n"
                    f"Client : {client.email}\n"
                    f"Équipement : {noms}\n"
                    f"Retard : {jours} jours\n"
                    f"Action requise : Surveillance ou intervention procédure de recouvrement."
                )

                if already_paid:
                    titre_mgr = f"🚨 RETARD PERSISTANT (PAYÉ MAIS NON RENDU) — {client.email}"
                    msg_mgr = (
                        f"SITUATION ANORMALE : Le client {client.email} a payé sa pénalité de retard précédente "
                        f"pour \"{noms}\", mais l'équipement n'est toujours pas revenu !\n\n"
                        f"Location : #{loc.id}\n"
                        f"Retard actuel : {jours} jours (nouveaux frais générés).\n"
                        f"Action recommandée : Appel téléphonique immédiat ou mise en demeure."
                    )

                for mgr in managers:
                    Notification.objects.create(
                        destinataire=mgr,
                        type_notif=type_escalade,
                        titre=titre_mgr,
                        message=msg_mgr,
                        **notif_ctx
                    )
                    total_notifs += 1

                # -- Penalite financiere : 2x tarif journalier --
                try:
                    tarif_j = loc.montant_ht / max((loc.date_fin - loc.date_debut).days, 1)
                    montant_penalite = Decimal(str(tarif_j * 2 * jours))
                    from apps.location_externe.services import PenaliteService
                    PenaliteService.creer_penalite_retard(
                        location=loc,
                        jours_retard=jours,
                        taux_pct=float((tarif_j * 2 / max(tarif_j, Decimal("0.01"))) * 100),
                    )
                    total_penalites += 1
                    self.stdout.write(
                        self.style.SUCCESS(f"     Penalite: {montant_penalite:.2f} DT")
                    )
                except Exception as exc:
                    self.stdout.write(self.style.ERROR(f"     Penalite ERREUR: {exc}"))

                # -- Deduction score : 5 pts/jour --
                try:
                    score, _ = UserScore.objects.get_or_create(utilisateur=client)
                    deduction = min(5 * jours, score.score_total)  # ne pas passer sous 0
                    score.score_total = max(0, score.score_total - deduction)
                    score.points_delais = max(0, score.points_delais - deduction)
                    score.niveau = score.calculer_niveau()
                    score.save()
                    HistoriqueScore.objects.create(
                        score_utilisateur=score,
                        valeur_score=score.score_total,
                    )
                    self.stdout.write(
                        self.style.WARNING(
                            f"     Score: -{deduction}pts -> {score.score_total:.1f}/100"
                        )
                    )

                    # -- Blocage si score < 50 --
                    if score.score_total < 50:
                        if not AbusUtilisateur.objects.filter(
                            utilisateur=client,
                            type_abus__in=["blocage_temp", "blocage_perm"],
                            est_actif=True,
                        ).exists():
                            from datetime import timedelta
                            AbusUtilisateur.objects.create(
                                utilisateur=client,
                                type_abus="blocage_temp",
                                raison=(
                                    f"Score de confiance trop bas ({score.score_total:.1f}/100) "
                                    f"suite a {jours} jours de retard sur la location #{loc.id}."
                                ),
                                date_fin=timezone.now() + timedelta(days=30),
                            )
                            total_blocages += 1
                            self.stdout.write(
                                self.style.ERROR(
                                    f"     CLIENT BLOQUE (score={score.score_total:.1f})"
                                )
                            )
                except Exception as exc:
                    self.stdout.write(self.style.ERROR(f"     Score ERREUR: {exc}"))

        # --- 2. Locations Internes ---
        self.stdout.write(self.style.HTTP_INFO("\n=== RETARDS INTERNES ==="))
        overdue_int = LocationInterne.objects.filter(
            date_fin__lt=today
        ).exclude(
            statut__in=["returned", "terminated", "cancelled", "rejected", "RETOURNEE", "TERMINEE", "ANNULEE", "REJETEE"]
        ).select_related("demandeur", "equipment")

        self.stdout.write(f"  {overdue_int.count()} location(s) en retard trouvee(s).")

        for loc in overdue_int:
            jours = (today - loc.date_fin).days
            client = loc.demandeur
            noms = loc.equipment.nom if loc.equipment else f"Location #{loc.id}"

            self.stdout.write(
                f"  -> #{loc.id} | {client.email} | {jours}j retard | {noms}"
            )

            if not dry_run:
                # -- Notification critique à l'employé --
                notif_ctx = dict(
                    location_id=loc.id,
                    nom_equipement=noms[:255],
                    statut=NotifStatus.SENT,
                    sent_at=timezone.now(),
                    canal=NotifChannel.IN_APP,
                )

                Notification.objects.create(
                    destinataire=client,
                    type_notif=NotifType.RETARD_J1 if jours < 3 else (NotifType.RETARD_J3 if jours < 7 else NotifType.RETARD_J7),
                    titre=f"RETARD CRITIQUE ({jours}j) - {noms}",
                    message=(
                        f"SITUATION CRITIQUE !\n\n"
                        f"Vous etes en retard de {jours} jour(s) pour le retour de \"{noms}\".\n"
                        f"Date de retour prevue : {loc.date_fin}\n\n"
                        f"Veuillez retourner l'equipement IMMEDIATEMENT."
                    ),
                    **notif_ctx
                )
                total_notifs += 1

                # -- Notification aux Responsables IT (Escalade Interne) --
                from apps.notifications.tasks import _get_managers
                managers = _get_managers()
                
                type_escalade = NotifType.RETARD_J1
                if jours >= 7: type_escalade = NotifType.RETARD_J7
                elif jours >= 3: type_escalade = NotifType.RETARD_J3

                titre_mgr = f"⚠️ Retard Interne J+{jours} — {noms} ({client.email})"
                msg_mgr = (
                    f"L'employé {client.email} est en retard de {jours} jours.\n"
                    f"Équipement : {noms}\n"
                    f"Statut : {type_escalade}"
                )
                
                for mgr in managers:
                    Notification.objects.create(
                        destinataire=mgr,
                        type_notif=type_escalade,
                        titre=titre_mgr,
                        message=msg_mgr,
                        **notif_ctx
                    )
                    total_notifs += 1

                # -- Deduction score : 5 pts/jour --
                try:
                    score, _ = UserScore.objects.get_or_create(utilisateur=client)
                    deduction = min(5 * jours, score.score_total)
                    score.score_total = max(0, score.score_total - deduction)
                    score.points_delais = max(0, score.points_delais - deduction)
                    score.niveau = score.calculer_niveau()
                    score.save()
                    HistoriqueScore.objects.create(
                        score_utilisateur=score,
                        valeur_score=score.score_total,
                    )
                    self.stdout.write(
                        self.style.WARNING(
                            f"     Score: -{deduction}pts -> {score.score_total:.1f}/100"
                        )
                    )

                    if score.score_total < 50:
                        if not AbusUtilisateur.objects.filter(
                            utilisateur=client,
                            type_abus__in=["blocage_temp", "blocage_perm"],
                            est_actif=True,
                        ).exists():
                            from datetime import timedelta
                            AbusUtilisateur.objects.create(
                                utilisateur=client,
                                type_abus="blocage_temp",
                                raison=(
                                    f"Score de confiance trop bas ({score.score_total:.1f}/100) "
                                    f"suite a {jours} jours de retard sur la location #{loc.id}."
                                ),
                                date_fin=timezone.now() + timedelta(days=30),
                            )
                            total_blocages += 1
                            self.stdout.write(
                                self.style.ERROR(
                                    f"     CLIENT BLOQUE (score={score.score_total:.1f})"
                                )
                            )
                except Exception as exc:
                    self.stdout.write(self.style.ERROR(f"     Score ERREUR: {exc}"))

        # --- Resume ---
        self.stdout.write(self.style.SUCCESS(
            f"\nTermine: {total_notifs} notifications | "
            f"{total_penalites} penalites | "
            f"{total_blocages} blocages"
        ))
