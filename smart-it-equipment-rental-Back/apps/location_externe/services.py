# apps/location_externe/services.py
"""
Services métier pour Sprint 4 — Location Externe.
"""
from decimal import Decimal
from django.utils import timezone
from django.core.mail import EmailMessage
from django.template.loader import render_to_string
import io
import csv


# ─────────────────────────────────────────────────────────────────────────────
# US 4.0 — Vérification disponibilité en temps réel
# ─────────────────────────────────────────────────────────────────────────────

class DisponibiliteService:
    """Vérifie la disponibilité des équipements pour une période donnée."""

    @staticmethod
    def verifier_equipements(equipement_ids, date_debut, date_fin):
        """
        Retourne un dict {equipement_id: bool} indiquant la disponibilité
        pour la période [date_debut, date_fin].
        """
        from apps.catalog.models import Equipement
        from .models import LocationExterne, LocationExterneEquipement

        result = {}
        for eq_id in equipement_ids:
            try:
                eq = Equipement.objects.get(id=eq_id)
            except Equipement.DoesNotExist:
                result[eq_id] = False
                continue

            # Hors service / maintenance
            if eq.statut in ('MAINTENANCE', 'HORS SERVICE'):
                result[eq_id] = False
                continue

            # Conflit avec une location externe existante
            conflit = LocationExterneEquipement.objects.filter(
                equipement=eq,
                location__statut__in=['EN_ATTENTE_VALIDATION', 'VALIDEE', 'ACTIVE', 'EN_ATTENTE_PAIEMENT', 'PAYEE'],
                location__date_debut__lt=date_fin,
                location__date_fin__gt=date_debut,
            ).exists()

            # Conflit avec une location interne
            from apps.location_interne.models import LocationInterne
            conflit_interne = LocationInterne.objects.filter(
                equipment=eq,
                statut__in=['pending', 'approved', 'auto_approved', 'active'],
                date_debut__lt=date_fin,
                date_fin__gt=date_debut,
            ).exists()

            result[eq_id] = not conflit and not conflit_interne

        return result


# ─────────────────────────────────────────────────────────────────────────────
# US 4.1 + 4.2 — Calcul du devis et tarification dynamique
# ─────────────────────────────────────────────────────────────────────────────

class DevisService:
    """
    US 4.1 — Calcule le devis automatique :
        tarif de base × durée × équipements + options + caution + TVA.
    US 4.2 — Applique la tarification dégressive.
    """

    TVA_DEFAULT = Decimal('2.00')
    CAUTION_RATE = Decimal('0.30')  # 30% du montant HT par défaut

    @classmethod
    def calculer(cls, location):
        """
        Recalcule et sauvegarde les montants sur l'objet LocationExterne.
        Retourne un dict résumant le devis.
        """
        from .models import TarifDynamique

        duree = location.duree_jours
        if duree <= 0:
            raise ValueError("La durée doit être d'au moins 1 jour.")

        # 1. Sous-totaux par équipement
        montant_base = Decimal('0')
        for le in location.location_equipements.select_related('equipement'):
            prix_jour = le.equipement.prix  # prix HT/jour configuré dans le catalogue
            sous_total = prix_jour * le.quantite * duree
            le.sous_total = sous_total
            le.prix_unitaire_jour = prix_jour
            le.save(update_fields=['sous_total', 'prix_unitaire_jour'])
            montant_base += sous_total

        # 2. Tarification dégressive (US 4.2)
        tarif = TarifDynamique.get_best_tarif(duree, location.date_debut)
        remise_pct = tarif.remise_pct if tarif else Decimal('0')
        location.tarif_applique = tarif
        location.remise_appliquee = remise_pct

        # 3. Calcul HT après remise
        montant_ht = montant_base * (1 - remise_pct / 100) + location.frais_livraison
        montant_tva = montant_ht * (location.taux_tva / 100)
        montant_ttc = montant_ht + montant_tva
        montant_caution = montant_ht * cls.CAUTION_RATE

        location.montant_ht      = montant_ht.quantize(Decimal('0.01'))
        location.montant_tva     = montant_tva.quantize(Decimal('0.01'))
        location.montant_ttc     = montant_ttc.quantize(Decimal('0.01'))
        location.montant_caution = montant_caution.quantize(Decimal('0.01'))

        location.save(update_fields=[
            'montant_ht', 'montant_tva', 'montant_ttc', 'montant_caution',
            'remise_appliquee', 'tarif_applique', 'updated_at',
        ])

        return {
            'montant_base_ht':  float(montant_base),
            'remise_pct':       float(remise_pct),
            'tarif_nom':        tarif.nom if tarif else None,
            'frais_livraison':  float(location.frais_livraison),
            'montant_ht':       float(montant_ht),
            'taux_tva':         float(location.taux_tva),
            'montant_tva':      float(montant_tva),
            'montant_ttc':      float(montant_ttc),
            'montant_caution':  float(montant_caution),
            'duree_jours':      duree,
        }


# ─────────────────────────────────────────────────────────────────────────────
# US 4.4 — Signature électronique eIDAS (simulation)
# ─────────────────────────────────────────────────────────────────────────────

class ContratService:
    """
    US 4.4 — Génération PDF contrat personnalisé + signature électronique eIDAS.
    """

    @staticmethod
    def generer_token_signature(location):
        """Génère un token de signature unique."""
        import secrets
        token = secrets.token_urlsafe(48)
        location.signature_token = token
        location.save(update_fields=['signature_token', 'updated_at'])
        return token

    @staticmethod
    def signer_contrat(location, token_fourni, signature_data=None):
        """
        Valide le token et marque le contrat comme signé (eIDAS simulation).
        Retourne (success, message).
        """
        # Check if THIS location is already signed
        if location.contrat_signe:
            return False, "Ce contrat est déjà signé."

        if location.statut != 'VALIDEE':
            return False, "La location doit être validée avant de signer le contrat."

        if not location.signature_token or location.signature_token != token_fourni:
            return False, "Token de signature invalide ou expiré."

        location.contrat_signe   = True
        location.date_signature  = timezone.now()
        location.signature_token = None   # invalidé après usage
        location.statut          = 'EN_ATTENTE_PAIEMENT'
        if signature_data:
            location.client_signature = signature_data
            
        location.save(update_fields=[
            'contrat_signe', 'date_signature', 'signature_token', 'statut', 'updated_at',
            'client_signature'
        ])

        # Mark general contract as signed on the client profile (idempotent)
        if hasattr(location.demandeur, 'client_profile') and location.demandeur.client_profile:
            location.demandeur.client_profile.contrat_general_signe = True
            location.demandeur.client_profile.save(update_fields=['contrat_general_signe'])

        return True, "Contrat signé avec succès. Veuillez procéder au paiement."


# ─────────────────────────────────────────────────────────────────────────────
# US 4.5 — Paiement en ligne
# ─────────────────────────────────────────────────────────────────────────────

class PaiementService:
    """
    US 4.5 — Paiement CB (Stripe/PayPal), Virement SEPA, Prélèvement automatique.
    Gestion de la caution : blocage / pré-autorisation.
    """

    @staticmethod
    def initier_paiement_cb(location, stripe_payment_intent_id):
        """Enregistre un paiement CB initié via Stripe."""
        if not location.can_be_paid():
            raise ValueError("La location ne peut pas être payée à ce stade.")
        location.paiement_methode   = 'CB'
        location.paiement_stripe_id = stripe_payment_intent_id
        location.save(update_fields=['paiement_methode', 'paiement_stripe_id', 'updated_at'])
        return location

    @staticmethod
    def confirmer_paiement(location):
        """
        Marque la location comme payée et génère la facture.

        Business rule:
        - Si date_debut <= aujourd'hui → statut = ACTIVE (location a démarré)
        - Si date_debut > aujourd'hui  → statut = PAYEE  (location démarrera le jour J)
        """
        from django.utils import timezone as tz
        today = tz.now().date()

        # ── Déterminer le statut post-paiement ───────────────────────────
        if location.date_debut <= today:
            new_statut = 'ACTIVE'   # La période de location est déjà commencée
            for le in location.location_equipements.select_related('equipement').all():
                le.equipement.statut = 'EN LOCATION'
                le.equipement.save(update_fields=['statut'])
        else:
            new_statut = 'PAYEE'    # Payée, mais la location commence plus tard
            for le in location.location_equipements.select_related('equipement').all():
                le.equipement.statut = 'RESERVE'
                le.equipement.save(update_fields=['statut'])

        location.statut         = new_statut
        location.date_paiement  = tz.now()
        location.caution_statut = 'BLOQUE'
        location.save(update_fields=['statut', 'date_paiement', 'caution_statut', 'updated_at'])

        # Génération automatique de la facture
        FactureService.creer_facture(location)

        # Envoi direct de l'email de confirmation (sans Celery requis)
        PaiementService._envoyer_email_confirmation(location)

        # ── Notifier les Responsables IT ─────────────────────────────────
        try:
            from apps.notifications.tasks import _notifier, _get_managers
            from apps.notifications.models import NotifChannel, NotifType

            client_label = location.demandeur.get_full_name() or location.demandeur.email
            noms_eq = ', '.join(
                str(e.equipement.nom)
                for e in location.location_equipements.select_related('equipement').all()
            ) or f'Location #{location.id}'

            if new_statut == 'ACTIVE':
                titre_it  = f"✅ Paiement reçu & Location DÉMARRÉE — {client_label}"
                msg_it    = (
                    f"Le client {client_label} a payé et sa location #{location.id} est maintenant ACTIVE.\n\n"
                    f"Équipement(s) : {noms_eq}\n"
                    f"Période       : {location.date_debut} → {location.date_fin}\n"
                    f"Montant payé  : {location.montant_ttc} DT\n"
                    f"Caution       : {location.montant_caution} DT (bloquée)"
                )
            else:
                titre_it  = f"💰 Paiement reçu — Location planifiée le {location.date_debut} — {client_label}"
                msg_it    = (
                    f"Le client {client_label} a payé sa location #{location.id}.\n\n"
                    f"Équipement(s) : {noms_eq}\n"
                    f"Début prévu   : {location.date_debut}\n"
                    f"Fin prévue    : {location.date_fin}\n"
                    f"Montant payé  : {location.montant_ttc} DT\n"
                    f"Statut        : PAYÉE — deviendra ACTIVE le {location.date_debut}"
                )

            responsables = _get_managers()
            for resp in responsables:
                _notifier(
                    resp, NotifType.GENERAL, titre_it, msg_it,
                    NotifChannel.IN_APP,
                    location_id=location.id,
                    nom_equipement=noms_eq[:255],
                )
        except Exception as _notif_exc:
            import logging
            logging.getLogger(__name__).error(
                "Erreur notification IT paiement: %s", _notif_exc
            )
        # ─────────────────────────────────────────────────────────────────

        return location

    @staticmethod
    def activer_locations_payees_dues():
        """
        À appeler quotidiennement (ex: via traiter_retards).

        Recherche toutes les locations PAYÉES dont la date de début
        est aujourd'hui ou dans le passé et les passe en ACTIVE.

        Returns: nombre de locations activées.
        """
        from apps.location_externe.models import LocationExterne
        from django.utils import timezone as tz
        today = tz.now().date()

        a_activer = LocationExterne.objects.filter(
            statut='PAYEE',
            date_debut__lte=today,
        )

        count = 0
        for loc in a_activer:
            loc.statut = 'ACTIVE'
            loc.save(update_fields=['statut', 'updated_at'])

            # Mettre à jour le statut des équipements
            for le in loc.location_equipements.select_related('equipement').all():
                le.equipement.statut = 'EN LOCATION'
                le.equipement.save(update_fields=['statut'])

            count += 1

            # Notification client : ta location démarre
            try:
                from apps.notifications.tasks import _notifier, _get_managers
                from apps.notifications.models import NotifChannel, NotifType

                noms_eq = ', '.join(
                    str(e.equipement.nom)
                    for e in loc.location_equipements.select_related('equipement').all()
                ) or f'Location #{loc.id}'

                _notifier(
                    loc.demandeur,
                    NotifType.GENERAL,
                    f"🚀 Votre location démarre aujourd'hui !",
                    (
                        f"Bonjour {loc.demandeur.get_full_name() or loc.demandeur.email},\n\n"
                        f"Votre location de « {noms_eq} » commence aujourd'hui ({today}).\n"
                        f"Elle se termine le {loc.date_fin}.\n\n"
                        f"Bonne utilisation !"
                    ),
                    NotifChannel.IN_APP,
                    location_id=loc.id,
                    nom_equipement=noms_eq[:255],
                )
            except Exception:
                pass

        return count


    @staticmethod
    def _envoyer_email_confirmation(location):
        """Envoie immédiatement l'email de confirmation de paiement au client."""
        import logging
        from django.core.mail import EmailMultiAlternatives
        from django.template.loader import render_to_string
        from django.utils.html import strip_tags
        from django.conf import settings as django_settings
        from decimal import Decimal

        _logger = logging.getLogger(__name__)
        user = location.demandeur

        if not user.email:
            _logger.warning("Pas d'email pour le client #%s, email non envoyé.", user.id)
            return

        try:
            location.refresh_from_db()
            items = list(location.location_equipements.select_related('equipement').all())
            facture = getattr(location, 'facture', None)

            remise_valeur = Decimal('0')
            if location.remise_appliquee and location.remise_appliquee > 0:
                montant_base = sum(item.sous_total for item in items)
                remise_valeur = (montant_base * location.remise_appliquee / 100).quantize(Decimal('0.01'))

            context = {
                'location': location,
                'user': user,
                'items': items,
                'facture': facture,
                'remise_valeur': remise_valeur,
                'montant_ttc': location.montant_ttc,
                'montant_caution': location.montant_caution,
            }

            html_content = render_to_string('emails/paiement_confirmation.html', context)
            text_content = strip_tags(html_content)

            facture_num = facture.numero if facture else f'#{location.id}'
            sujet = f"✅ Paiement confirmé — Commande {facture_num}"

            email = EmailMultiAlternatives(
                subject=sujet,
                body=text_content,
                from_email=django_settings.EMAIL_HOST_USER,
                to=[user.email],
            )
            email.attach_alternative(html_content, "text/html")
            email.send()

            _logger.info("✅ Email confirmation envoyé à %s pour location #%s", user.email, location.id)

        except Exception as exc:
            _logger.error("❌ Erreur envoi email confirmation location #%s : %s", location.id, exc)

    @staticmethod
    def liberer_caution(location):
        """Libère la caution après retour sans incident."""
        location.caution_statut = 'LIBERE'
        location.save(update_fields=['caution_statut', 'updated_at'])

    @staticmethod
    def encaisser_caution(location):
        """Encaisse la caution en cas de dégradation/perte."""
        location.caution_statut = 'ENCAISSE'
        location.save(update_fields=['caution_statut', 'updated_at'])


# ─────────────────────────────────────────────────────────────────────────────
# US 4.6 — Facturation automatique
# ─────────────────────────────────────────────────────────────────────────────

class FactureService:
    """
    US 4.6 — Génération, envoi et relance des factures.
    """

    @staticmethod
    def creer_facture(location):
        """Crée et émet automatiquement la facture après paiement."""
        from .models import Facture
        from datetime import timedelta

        # Eviter les doublons
        if hasattr(location, 'facture'):
            return location.facture

        facture = Facture.objects.create(
            location      = location,
            numero        = Facture.generer_numero(),
            statut        = 'EMISE',
            montant_ht    = location.montant_ht,
            montant_tva   = location.montant_tva,
            montant_ttc   = location.montant_ttc,
            date_echeance = timezone.now().date() + timedelta(days=30),
        )
        return facture

    @staticmethod
    def marquer_payee(facture):
        facture.statut        = 'PAYEE'
        facture.date_paiement = timezone.now()
        facture.save(update_fields=['statut', 'date_paiement'])

    @staticmethod
    def envoyer_relance(facture):
        """Envoie une relance email pour facture impayée (US 4.6)."""
        from datetime import timedelta
        now = timezone.now()
        # Anti-spam : ne pas relancer plus d'une fois par semaine
        if facture.derniere_relance_at:
            if (now - facture.derniere_relance_at).days < 7:
                return False, "Relance déjà envoyée cette semaine."

        facture.statut              = 'IMPAYEE'
        facture.nb_relances         += 1
        facture.derniere_relance_at = now
        facture.save(update_fields=['statut', 'nb_relances', 'derniere_relance_at'])
        # TODO: intégrer avec un service email réel (SendGrid, etc.)
        return True, f"Relance #{facture.nb_relances} enregistrée."

    @staticmethod
    def export_csv(factures_qs):
        """
        US 4.6 — Export comptable CSV.
        Retourne un string CSV.
        """
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            'Numéro', 'Statut', 'Date émission', 'Date échéance', 'Date paiement',
            'Montant HT', 'Montant TVA', 'Montant TTC', 'Client', 'Location ID',
        ])
        for f in factures_qs.select_related('location__demandeur'):
            writer.writerow([
                f.numero,
                f.statut,
                f.date_emission.strftime('%Y-%m-%d'),
                f.date_echeance or '',
                f.date_paiement.strftime('%Y-%m-%d') if f.date_paiement else '',
                f.montant_ht,
                f.montant_tva,
                f.montant_ttc,
                str(f.location.client),
                f.location_id,
            ])
        return output.getvalue()

    @staticmethod
    def export_fec(factures_qs):
        """
        US 4.6 — Export FEC (Fichier des Écritures Comptables) simplifié.
        Format : JournalCode|JournalLib|EcritureNum|EcritureDate|CompteNum|...
        """
        output = io.StringIO()
        writer = csv.writer(output, delimiter='|')
        writer.writerow([
            'JournalCode', 'JournalLib', 'EcritureNum', 'EcritureDate',
            'CompteNum', 'CompteLib', 'Debit', 'Credit', 'EcritureLib',
        ])
        for f in factures_qs:
            date_str = f.date_emission.strftime('%Y%m%d')
            writer.writerow([
                'VT', 'Ventes', f.numero, date_str,
                '411000', 'Clients', float(f.montant_ttc), 0,
                f'Location #{f.location_id}',
            ])
            writer.writerow([
                'VT', 'Ventes', f.numero, date_str,
                '706000', 'Prestations de services', 0, float(f.montant_ht),
                f'Location #{f.location_id}',
            ])
            writer.writerow([
                'VT', 'Ventes', f.numero, date_str,
                '445710', 'TVA collectée', 0, float(f.montant_tva),
                f'TVA {f.location.taux_tva}%',
            ])
        return output.getvalue()


# ─────────────────────────────────────────────────────────────────────────────
# US 4.7 — Pénalités
# ─────────────────────────────────────────────────────────────────────────────

class PenaliteService:
    """
    US 4.7 — Calcul et gestion des pénalités.
    """

    @staticmethod
    def creer_penalite_retard(location, jours_retard, taux_pct=Decimal('5.00')):
        """
        Crée ou met à jour une pénalité de retard (X%/jour plafonné 200%).
        Si une pénalité 'EN_ATTENTE' ou 'NOTIFIEE' existe déjà pour ce type/location, on la met à jour.
        """
        from .models import Penalite
        
        # Chercher une pénalité existante à mettre à jour
        penalite = Penalite.objects.filter(
            location=location,
            type_penalite='RETARD',
            statut__in=['EN_ATTENTE', 'NOTIFIEE']
        ).first()

        if penalite:
            # Mise à jour si le nouveau nombre de jours est supérieur
            if jours_retard > penalite.jours_retard:
                penalite.jours_retard = jours_retard
                penalite.taux_retard_pct = Decimal(str(taux_pct))
                penalite.calculer_montant_retard()
                penalite.save()
        else:
            # Création
            penalite = Penalite(
                location=location,
                type_penalite='RETARD',
                jours_retard=jours_retard,
                taux_retard_pct=Decimal(str(taux_pct)),
            )
            penalite.calculer_montant_retard()
            penalite.save()
            
        return penalite

    @staticmethod
    def creer_penalite_degradation(location, montant, description=''):
        """Crée une pénalité de dégradation et déclenche l'encaissement de la caution."""
        from .models import Penalite
        penalite = Penalite.objects.create(
            location=location,
            type_penalite='DEGRADATION',
            montant=montant,
            description=description,
        )
        PaiementService.encaisser_caution(location)
        return penalite

    @staticmethod
    def creer_penalite_perte(location, description=''):
        """Crée une pénalité de perte/vol sur la valeur de remplacement."""
        from .models import Penalite
        # Valeur de remplacement = somme des valeurRemplacement des équipements
        valeur_remplacement = sum(
            le.equipement.valeurRemplacement * le.quantite
            for le in location.location_equipements.select_related('equipement')
        )
        penalite = Penalite.objects.create(
            location=location,
            type_penalite='PERTE',
            montant=Decimal(str(valeur_remplacement)),
            description=description,
        )
        PaiementService.encaisser_caution(location)
        return penalite


# ─────────────────────────────────────────────────────────────────────────────
# US 4.9 — Contestation de pénalité
# ─────────────────────────────────────────────────────────────────────────────

class ContestationService:
    """
    US 4.9 — Workflow de contestation : Soumis → En analyse → Accepté/Refusé.
    """

    @staticmethod
    def soumettre(penalite, client, motif, fichiers=None):
        """Soumet une contestation avec pièces justificatives."""
        from .models import ContestationPenalite, PieceJointeContestation

        contestation = ContestationPenalite.objects.create(
            penalite=penalite,
            client=client,
            motif=motif,
            statut='SOUMIS',
        )
        penalite.statut = 'CONTESTEE'
        penalite.save(update_fields=['statut', 'updated_at'])

        if fichiers:
            for f in fichiers:
                PieceJointeContestation.objects.create(
                    contestation=contestation,
                    fichier=f,
                    nom_fichier=f.name,
                )
        return contestation

    @staticmethod
    def traiter(contestation, admin_user, decision, note=''):
        """
        Admin traite la contestation : ACCEPTE ou REFUSE.
        - Si ACCEPTE : supprime/annule la pénalité et libère la caution.
        - Si REFUSE  : notifie le client et engage le recouvrement.
        """
        if decision not in ('ACCEPTE', 'REFUSE'):
            raise ValueError("Décision invalide. Utiliser 'ACCEPTE' ou 'REFUSE'.")

        contestation.statut        = decision
        contestation.decision_note = note
        contestation.traite_par    = admin_user
        contestation.traite_at     = timezone.now()
        contestation.save()

        penalite = contestation.penalite

        if decision == 'ACCEPTE':
            penalite.statut = 'SOLDEE'
            penalite.save(update_fields=['statut', 'updated_at'])
            PaiementService.liberer_caution(penalite.location)
        else:
            penalite.statut = 'RECOUVREMENT'
            penalite.save(update_fields=['statut', 'updated_at'])

        return contestation
# ─────────────────────────────────────────────────────────────────────────────
# US 4.x — Génération d'Avoir (Remboursement)
# ─────────────────────────────────────────────────────────────────────────────

class AvoirService:
    """
    Service pour générer des factures de remboursement (Avoirs) en PDF.
    """

    @staticmethod
    def generer_pdf(reclamation):
        """
        Génère un PDF d'avoir pour une réclamation résolue.
        """
        from reportlab.lib.pagesizes import A4
        from reportlab.pdfgen import canvas
        from reportlab.lib import colors
        from django.core.files.base import ContentFile
        import io

        buffer = io.BytesIO()
        p = canvas.Canvas(buffer, pagesize=A4)
        width, height = A4

        # --- En-tête ---
        p.setFont("Helvetica-Bold", 20)
        p.drawString(50, height - 50, "AVOIR / REMBOURSEMENT")
        
        p.setFont("Helvetica", 10)
        p.drawString(50, height - 70, f"Réclamation : #{reclamation.id}")
        p.drawString(50, height - 85, f"Date d'émission : {timezone.now().strftime('%d/%m/%Y')}")
        
        # --- Société ---
        p.setFont("Helvetica-Bold", 12)
        p.drawString(400, height - 50, "IT PARK")
        p.setFont("Helvetica", 9)
        p.drawString(400, height - 65, "Technopole El Ghazala")
        p.drawString(400, height - 78, "Ariana, Tunisie")
        p.drawString(400, height - 91, "Contact: contact@itpark.tn")

        # --- Client ---
        p.setStrokeColor(colors.lightgrey)
        p.line(50, height - 110, width - 50, height - 110)
        
        p.setFont("Helvetica-Bold", 11)
        p.drawString(50, height - 130, "DESTINATAIRE")
        p.setFont("Helvetica", 10)
        client = reclamation.client
        nom_client = f"{getattr(client, 'prenom', '')} {getattr(client, 'nom', '')}".strip() or client.email
        p.drawString(50, height - 145, nom_client)
        p.drawString(50, height - 158, client.email)

        # --- Détails Location ---
        p.setFont("Helvetica-Bold", 11)
        p.drawString(50, height - 200, "DÉTAILS DE LA LOCATION")
        p.setFont("Helvetica", 10)
        p.drawString(50, height - 215, f"Location ID : #{reclamation.location_id}")
        p.drawString(50, height - 228, f"Période : {reclamation.location.date_debut} au {reclamation.location.date_fin}")
        
        # --- Détails Remboursement ---
        p.setFillColor(colors.whitesmoke)
        p.rect(50, height - 350, width - 100, 100, fill=1, stroke=0)
        p.setFillColor(colors.black)
        
        p.setFont("Helvetica-Bold", 12)
        p.drawString(70, height - 280, "OBJET DU REMBOURSEMENT")
        p.setFont("Helvetica", 10)
        type_label = dict(reclamation.TYPE_CHOICES).get(reclamation.type_reclamation, reclamation.type_reclamation)
        p.drawString(70, height - 300, f"Motif : {type_label}")
        if reclamation.jours_non_livres > 0:
            p.drawString(70, height - 315, f"Impact : {reclamation.jours_non_livres} jour(s) non livrés")

        # --- Montant ---
        p.setFont("Helvetica-Bold", 16)
        p.setFillColor(colors.red)
        montant = reclamation.montant_rembourse or 0
        p.drawString(width - 250, height - 335, f"MONTANT À REMBOURSER : {montant:.2f} DT")
        
        # --- Signature ---
        p.setFillColor(colors.black)
        p.setFont("Helvetica-Oblique", 9)
        p.drawString(50, 100, "Note Admin : " + (reclamation.note_admin[:100] if reclamation.note_admin else "N/A"))
        
        p.line(50, 80, width - 50, 80)
        p.setFont("Helvetica", 8)
        p.drawCentredString(width/2, 60, "Ce document constitue une preuve de remboursement validée par l'administration IT Park.")

        p.showPage()
        p.save()

        filename = f"avoir_{reclamation.id}_{timezone.now().strftime('%Y%m%d')}.pdf"
        reclamation.fichier_avoir.save(filename, ContentFile(buffer.getvalue()))
        return True


# ─────────────────────────────────────────────────────────────────────────────
# US 4.x — Génération de Reçu (Pénalité)
# ─────────────────────────────────────────────────────────────────────────────

class RecuPenaliteService:
    """
    Service pour générer des reçus de paiement de pénalités en PDF.
    """

    @staticmethod
    def generer_pdf(penalite):
        """
        Génère un PDF de reçu pour une pénalité soldée.
        """
        from reportlab.lib.pagesizes import A4
        from reportlab.pdfgen import canvas
        from reportlab.lib import colors
        from django.core.files.base import ContentFile
        import io

        buffer = io.BytesIO()
        p = canvas.Canvas(buffer, pagesize=A4)
        width, height = A4

        # --- En-tête ---
        p.setFont("Helvetica-Bold", 20)
        p.drawString(50, height - 50, "REÇU DE PAIEMENT — PÉNALITÉ")
        
        p.setFont("Helvetica", 10)
        p.drawString(50, height - 70, f"Référence : #{penalite.id}")
        p.drawString(50, height - 85, f"Date de paiement : {timezone.now().strftime('%d/%m/%Y')}")
        
        # --- Société ---
        p.setFont("Helvetica-Bold", 12)
        p.drawString(400, height - 50, "IT PARK")
        p.setFont("Helvetica", 9)
        p.drawString(400, height - 65, "Technopole El Ghazala")
        p.drawString(400, height - 78, "Ariana, Tunisie")

        # --- Client ---
        p.setStrokeColor(colors.lightgrey)
        p.line(50, height - 110, width - 50, height - 110)
        
        p.setFont("Helvetica-Bold", 11)
        p.drawString(50, height - 130, "CLIENT")
        p.setFont("Helvetica", 10)
        client = penalite.location.demandeur
        nom_client = f"{getattr(client, 'prenom', '')} {getattr(client, 'nom', '')}".strip() or client.email
        p.drawString(50, height - 145, nom_client)
        p.drawString(50, height - 158, client.email)

        # --- Détails Pénalité ---
        p.setFont("Helvetica-Bold", 11)
        p.drawString(50, height - 200, "DÉTAILS DE LA PÉNALITÉ")
        p.setFont("Helvetica", 10)
        type_label = dict(penalite.TYPE_CHOICES).get(penalite.type_penalite, penalite.type_penalite)
        p.drawString(50, height - 215, f"Type : {type_label}")
        p.drawString(50, height - 228, f"Location associée : #{penalite.location_id}")
        if penalite.type_penalite == 'RETARD':
            p.drawString(50, height - 241, f"Jours de retard : {penalite.jours_retard}")

        # --- Montant ---
        p.setFillColor(colors.whitesmoke)
        p.rect(50, height - 350, width - 100, 60, fill=1, stroke=0)
        p.setFillColor(colors.black)
        
        p.setFont("Helvetica-Bold", 16)
        p.drawString(70, height - 320, "MONTANT PAYÉ")
        p.setFont("Helvetica-Bold", 20)
        p.setFillColor(colors.darkgreen)
        p.drawString(width - 250, height - 325, f"{penalite.montant:.2f} DT")
        
        # --- Pied de page ---
        p.setFillColor(colors.black)
        p.line(50, 100, width - 50, 100)
        p.setFont("Helvetica-Oblique", 8)
        p.drawCentredString(width/2, 80, "Merci pour votre règlement. Ce document vaut preuve de paiement.")

        p.showPage()
        p.save()

        filename = f"recu_penalite_{penalite.id}_{timezone.now().strftime('%Y%m%d')}.pdf"
        penalite.fichier_recu.save(filename, ContentFile(buffer.getvalue()))
        return True
