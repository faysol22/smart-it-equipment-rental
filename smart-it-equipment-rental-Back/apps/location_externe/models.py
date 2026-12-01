# apps/location_externe/models.py
"""
Sprint 4 — Location Externe - Parcours Client
Stories: 4.0, 4.1, 4.2, 4.4, 4.5, 4.6, 4.7, 4.9
"""
from decimal import Decimal
from django.db import models
from django.conf import settings
from django.utils import timezone
from apps.catalog.models import Equipement
from apps.location_interne.models import Location


# ─────────────────────────────────────────────────────────────────────────────
# 4.0 — Demande de location externe (Parcours Client)
# ─────────────────────────────────────────────────────────────────────────────

class LocationExterne(Location):
    """
    US 4.0 — Demande de location externe avec sélection d'équipements et dates.
    Hérite de Location (Multi-Table Inheritance).
    """

    PAIEMENT_METHODE_CHOICES = [
        ('CB',           'Carte bancaire (Stripe/PayPal)'),
        ('VIREMENT',     'Virement SEPA'),
        ('PRELEVEMENT',  'Prélèvement automatique'),
    ]

    # Property alias for legacy support in serializers
    @property
    def client(self): return self.demandeur

    @client.setter
    def client(self, value): self.demandeur = value

    # Équipements loués (plusieurs possibles — US 4.0)
    equipements = models.ManyToManyField(
        Equipement,
        through='LocationExterneEquipement',
        related_name='locations_externes',
        verbose_name='Équipements',
    )

    # ── Devis (US 4.1) ───────────────────────────────────────────────────────
    montant_ht          = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    taux_tva            = models.DecimalField(max_digits=5,  decimal_places=2, default=Decimal('2.00'))
    montant_tva         = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    montant_ttc         = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    montant_caution     = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    frais_livraison     = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    remise_appliquee    = models.DecimalField(max_digits=5,  decimal_places=2, default=0,
                                              help_text='% de remise dégressive (US 4.2)')
    devis_pdf           = models.FileField(upload_to='devis/', blank=True, null=True,
                                           verbose_name='PDF du devis (US 4.1)')

    # ── Tarification dynamique (US 4.2) ─────────────────────────────────────
    # Les règles tarifaires sont stockées dans TarifDynamique
    tarif_applique      = models.ForeignKey(
        'TarifDynamique', null=True, blank=True,
        on_delete=models.SET_NULL, related_name='locations',
        verbose_name='Tarif appliqué',
    )

    # ── Contrat électronique (US 4.4) ────────────────────────────────────────
    contrat_pdf         = models.FileField(upload_to='contrats/', blank=True, null=True,
                                           verbose_name='PDF du contrat')
    contrat_signe       = models.BooleanField(default=False, verbose_name='Contrat signé (eIDAS)')
    date_signature      = models.DateTimeField(null=True, blank=True)
    signature_token     = models.CharField(max_length=256, blank=True, null=True,
                                           verbose_name='Token de signature eIDAS')
    client_signature    = models.TextField(blank=True, null=True,
                                           verbose_name="Signature du client")

    # ── Paiement (US 4.5) ────────────────────────────────────────────────────
    paiement_methode    = models.CharField(
        max_length=20, choices=PAIEMENT_METHODE_CHOICES,
        blank=True, null=True, verbose_name='Méthode de paiement',
    )
    paiement_stripe_id  = models.CharField(max_length=255, blank=True, null=True,
                                            verbose_name='ID transaction Stripe/PayPal')
    paiement_sepa_mandat= models.CharField(max_length=255, blank=True, null=True,
                                            verbose_name='Mandat SEPA')
    caution_statut      = models.CharField(
        max_length=20,
        choices=[('NON_PRELEVE', 'Non prélevée'), ('BLOQUE', 'Bloquée'),
                 ('PREAUTHORISE', 'Pré-autorisée'), ('LIBERE', 'Libérée'),
                 ('ENCAISSE', 'Encaissée')],
        default='NON_PRELEVE', verbose_name='Statut caution',
    )
    date_paiement       = models.DateTimeField(null=True, blank=True)

    # ── Admin ─────────────────────────────────────────────────────────────────
    assigned_equipment_photo = models.ImageField(upload_to='assigned_equipments/', blank=True, null=True,
                                                verbose_name="Photo de l'équipement (validation)")
    admin_signature          = models.TextField(blank=True, null=True,
                                               verbose_name="Signature du responsable IT")
    
    notes_admin         = models.TextField(blank=True, null=True)
    validated_by        = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='locations_externes_validees',
    )
    validated_at        = models.DateTimeField(null=True, blank=True)
    rejection_reason    = models.TextField(blank=True, null=True)

    class Meta:
        verbose_name        = 'Location externe'
        verbose_name_plural = 'Locations externes'
        ordering            = ['-created_at']

    def __str__(self):
        return f'LocationExterne #{self.id} — {self.demandeur} ({self.date_debut}/{self.date_fin})'

    @property
    def duree_jours(self):
        return max(1, (self.date_fin - self.date_debut).days)

    @property
    def duree_semaines(self):
        return self.duree_jours // 7

    def calculer_devis(self):
        """
        US 4.1 — Calcul automatique du devis.
        US 4.2 — Application de la tarification dégressive.
        """
        from .services import DevisService
        return DevisService.calculer(self)

    def can_be_signed(self):
        return self.statut == 'VALIDEE' and not self.contrat_signe

    def can_be_paid(self):
        return self.contrat_signe and self.statut in ('VALIDEE', 'EN_ATTENTE_PAIEMENT')


# ─────────────────────────────────────────────────────────────────────────────
# Table pivot Location ↔ Equipement
# ─────────────────────────────────────────────────────────────────────────────

class LocationExterneEquipement(models.Model):
    """Quantité et tarif unitaire pour chaque équipement d'une location externe."""
    location   = models.ForeignKey(LocationExterne, on_delete=models.CASCADE,
                                   related_name='location_equipements')
    equipement = models.ForeignKey(Equipement, on_delete=models.CASCADE)
    quantite   = models.PositiveIntegerField(default=1)
    prix_unitaire_jour = models.DecimalField(max_digits=10, decimal_places=2, default=0,
                                             verbose_name='Prix HT/jour/unité')
    sous_total  = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    class Meta:
        verbose_name = 'Équipement de location externe'
        unique_together = ('location', 'equipement')

    def __str__(self):
        return f'{self.equipement.nom} x{self.quantite} → Location #{self.location_id}'


# ─────────────────────────────────────────────────────────────────────────────
# 4.2 — Tarification dynamique dégressive
# ─────────────────────────────────────────────────────────────────────────────

class TarifDynamique(models.Model):
    """
    US 4.2 — Règles de tarification dégressive.
    - Tarif journalier de base
    - Dégressivité : -10% semaine, -20% mois
    - Yield management (ajustement selon demande)
    - Promotions saisonnières configurables
    """

    TYPE_CHOICES = [
        ('JOURNALIER',    'Journalier (base)'),
        ('SEMAINE',       'Hebdomadaire (-10 %)'),
        ('MOIS',          'Mensuel (-20 %)'),
        ('YIELD',         'Yield management'),
        ('PROMOTION',     'Promotion saisonnière'),
    ]

    nom             = models.CharField(max_length=100)
    type_tarif      = models.CharField(max_length=20, choices=TYPE_CHOICES)
    remise_pct      = models.DecimalField(max_digits=5, decimal_places=2, default=0,
                                          help_text='% de remise appliqué (ex: 10.00)')
    duree_min_jours = models.PositiveIntegerField(default=1,
                                                   help_text='Durée minimale pour appliquer ce tarif')
    duree_max_jours = models.PositiveIntegerField(null=True, blank=True)
    # Yield management : taux d'occupation déclencheur
    taux_occupation_min = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True,
                                               help_text='% occupation minimum pour déclencher (yield)')
    # Promotion saisonnière
    date_debut_promo = models.DateField(null=True, blank=True)
    date_fin_promo   = models.DateField(null=True, blank=True)
    is_active        = models.BooleanField(default=True)
    created_at       = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name        = 'Tarif dynamique'
        verbose_name_plural = 'Tarifs dynamiques'
        ordering            = ['-remise_pct']

    def __str__(self):
        return f'{self.nom} — {self.remise_pct}% de remise'

    @classmethod
    def get_best_tarif(cls, duree_jours, date_debut=None):
        """Retourne le meilleur tarif applicable pour une durée donnée."""
        from django.utils import timezone
        today = date_debut or timezone.now().date()

        qs = cls.objects.filter(is_active=True, duree_min_jours__lte=duree_jours).order_by('-remise_pct')
        for tarif in qs:
            if tarif.duree_max_jours and duree_jours > tarif.duree_max_jours:
                continue
            if tarif.type_tarif == 'PROMOTION':
                if tarif.date_debut_promo and tarif.date_fin_promo:
                    if not (tarif.date_debut_promo <= today <= tarif.date_fin_promo):
                        continue
            return tarif
        return None


# ─────────────────────────────────────────────────────────────────────────────
# 4.6 — Facturation automatique
# ─────────────────────────────────────────────────────────────────────────────

class Facture(models.Model):
    """
    US 4.6 — Facturation automatique.
    - Numérotation séquentielle conforme
    - Envoi auto email avec PDF
    - Relances auto en cas d'impayé
    - Export comptable (CSV, FEC)
    """

    STATUT_CHOICES = [
        ('BROUILLON',  'Brouillon'),
        ('EMISE',      'Émise'),
        ('ENVOYEE',    'Envoyée'),
        ('PAYEE',      'Payée'),
        ('IMPAYEE',    'Impayée'),
        ('ANNULEE',    'Annulée'),
    ]

    location    = models.OneToOneField(
        LocationExterne, on_delete=models.CASCADE,
        related_name='facture', verbose_name='Location',
    )
    numero      = models.CharField(max_length=30, unique=True, verbose_name='Numéro de facture')
    statut      = models.CharField(max_length=20, choices=STATUT_CHOICES, default='BROUILLON')

    # Montants (copiés depuis le devis au moment de l'émission)
    montant_ht      = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    montant_tva     = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    montant_ttc     = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    pdf_url     = models.FileField(upload_to='factures/', blank=True, null=True)
    date_echeance = models.DateField(null=True, blank=True, verbose_name="Date d'échéance")
    date_emission = models.DateTimeField(auto_now_add=True)
    date_paiement = models.DateTimeField(null=True, blank=True)

    # Relances (US 4.6)
    nb_relances         = models.PositiveIntegerField(default=0)
    derniere_relance_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name        = 'Facture'
        verbose_name_plural = 'Factures'
        ordering            = ['-date_emission']

    def __str__(self):
        return f'Facture {self.numero} — {self.statut}'

    @classmethod
    def generer_numero(cls):
        """Numérotation séquentielle conforme : FACT-YYYYMM-XXXX."""
        from django.utils import timezone
        now = timezone.now()
        prefix = now.strftime('FACT-%Y%m-')
        last = cls.objects.filter(numero__startswith=prefix).order_by('-numero').first()
        if last:
            seq = int(last.numero.split('-')[-1]) + 1
        else:
            seq = 1
        return f'{prefix}{seq:04d}'


# ─────────────────────────────────────────────────────────────────────────────
# 4.7 — Pénalités (retards, dégradations, pertes)
# ─────────────────────────────────────────────────────────────────────────────

class Penalite(models.Model):
    """
    US 4.7 — Gestion des pénalités.
    - Pénalités retard : X%/jour plafonné 200%
    - Dégradation : déduction caution
    - Perte/vol : facturation valeur remplacement
    - Workflow de recouvrement
    """

    TYPE_CHOICES = [
        ('RETARD',      'Retard de restitution'),
        ('DEGRADATION', 'Dégradation'),
        ('PERTE',       'Perte / Vol'),
        ('AUTRE',       'Autre'),
    ]
    STATUT_CHOICES = [
        ('EN_ATTENTE',  'En attente'),
        ('NOTIFIEE',    'Notifiée au client'),
        ('CONTESTEE',   'Contestée'),
        ('ACCEPTEE',    'Acceptée'),
        ('RECOUVREMENT','En recouvrement'),
        ('SOLDEE',      'Soldée'),
    ]

    location      = models.ForeignKey(
        LocationExterne, on_delete=models.CASCADE,
        related_name='penalites', verbose_name='Location',
    )
    type_penalite = models.CharField(max_length=20, choices=TYPE_CHOICES)
    statut        = models.CharField(max_length=20, choices=STATUT_CHOICES, default='EN_ATTENTE')

    # Retard
    jours_retard  = models.PositiveIntegerField(default=0)
    taux_retard_pct = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('5.00'),
                                           help_text='% par jour de retard')
    # Montant calculé
    montant       = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    montant_plafond = models.DecimalField(max_digits=12, decimal_places=2, default=0,
                                          help_text='Plafond 200% du montant HT')

    description   = models.TextField(blank=True)
    created_by    = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True,
        related_name='penalites_creees',
    )
    created_at    = models.DateTimeField(auto_now_add=True)
    updated_at    = models.DateTimeField(auto_now=True)
    fichier_recu  = models.FileField(upload_to='recus_penalites/', blank=True, null=True, verbose_name="Reçu de Paiement")

    class Meta:
        verbose_name        = 'Pénalité'
        verbose_name_plural = 'Pénalités'
        ordering            = ['-created_at']

    def __str__(self):
        return f'Pénalité {self.type_penalite} — Location #{self.location_id} — {self.montant}€'

    def calculer_montant_retard(self):
        """US 4.7 — Calcule la pénalité de retard selon la formule : (Prix TTC / durée en jours) * jours_retard * (taux_retard_pct / 100)"""
        if self.type_penalite != 'RETARD':
            return
        
        montant_ttc = self.location.montant_ttc
        duree_jours = self.location.duree_jours
        
        if duree_jours and duree_jours > 0:
            prix_par_jour = montant_ttc / duree_jours
        else:
            prix_par_jour = montant_ttc

        taux_multiplicateur = Decimal(str(self.taux_retard_pct)) / 100
        montant_brut = prix_par_jour * self.jours_retard * taux_multiplicateur
        
        # Le plafond n'est plus appliqué par défaut pour correspondre à la formule métier
        self.montant = montant_brut
        self.montant_plafond = montant_brut

        # Note: do NOT call self.save() here — caller is responsible for saving.


# ─────────────────────────────────────────────────────────────────────────────
# 4.9 — Contestation de pénalité
# ─────────────────────────────────────────────────────────────────────────────

class ContestationPenalite(models.Model):
    """
    US 4.9 — Formulaire de contestation avec justificatif.
    - Upload documents/preuves
    - Workflow : Soumis → En analyse → Accepté/Refusé
    - Notification décision finale
    """

    STATUT_CHOICES = [
        ('SOUMIS',      'Soumis'),
        ('EN_ANALYSE',  'En analyse'),
        ('ACCEPTE',     'Accepté'),
        ('REFUSE',      'Refusé'),
    ]

    penalite      = models.ForeignKey(
        Penalite, on_delete=models.CASCADE,
        related_name='contestations', verbose_name='Pénalité contestée',
    )
    client        = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='contestations',
    )
    statut        = models.CharField(max_length=20, choices=STATUT_CHOICES, default='SOUMIS')
    motif         = models.TextField(verbose_name='Motif de contestation')
    decision_note = models.TextField(blank=True, null=True, verbose_name='Note de décision admin')

    traite_par    = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='contestations_traitees',
    )
    traite_at     = models.DateTimeField(null=True, blank=True)
    created_at    = models.DateTimeField(auto_now_add=True)
    updated_at    = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name        = 'Contestation de pénalité'
        verbose_name_plural = 'Contestations de pénalités'
        ordering            = ['-created_at']

    def __str__(self):
        return f'Contestation #{self.id} — Pénalité #{self.penalite_id} — {self.statut}'


class PieceJointeContestation(models.Model):
    """Documents/preuves uploadés pour une contestation (US 4.9)."""
    contestation = models.ForeignKey(
        ContestationPenalite, on_delete=models.CASCADE,
        related_name='pieces_jointes',
    )
    fichier      = models.FileField(upload_to='contestations/')
    nom_fichier  = models.CharField(max_length=255)
    uploaded_at  = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'PJ {self.nom_fichier} — Contestation #{self.contestation_id}'
# ─────────────────────────────────────────────────────────────────────────────
# Contrat électronique (US 4.4)
# ─────────────────────────────────────────────────────────────────────────────

class Contrat(models.Model):
    
    STATUT_CHOICES = [
        ('EN_ATTENTE',  'En attente de signature'),
        ('SIGNE',       'Signé'),
        ('EXPIRE',      'Expiré'),
        ('ANNULE',      'Annulé'),
    ]

    location              = models.OneToOneField(
        LocationExterne,
        on_delete=models.CASCADE,
        related_name='contrat',
        verbose_name='Location externe',
    )
    template              = models.CharField(
        max_length=100,
        default='contrat_standard',
        verbose_name='Template utilisé',
    )
    signature_electronique = models.TextField(
        blank=True, null=True,
        verbose_name='Signature électronique (eIDAS)',
    )
    date_signature        = models.DateTimeField(
        null=True, blank=True,
        verbose_name='Date de signature',
    )
    url_archive           = models.FileField(
        upload_to='contrats/archives/',
        blank=True, null=True,
        verbose_name='Archive PDF signé',
    )
    valide                = models.BooleanField(
        default=False,
        verbose_name='Contrat valide',
    )
    statut                = models.CharField(
        max_length=20,
        choices=STATUT_CHOICES,
        default='EN_ATTENTE',
    )
    token_signature       = models.CharField(
        max_length=256,
        blank=True, null=True,
        verbose_name='Token de signature',
    )
    created_at            = models.DateTimeField(auto_now_add=True)
    updated_at            = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name        = 'Contrat'
        verbose_name_plural = 'Contrats'
        ordering            = ['-created_at']

    def __str__(self):
        return f'Contrat #{self.id} — Location #{self.location_id} — {self.statut}'

    def signer(self, signature: str, token: str):
        """Marque le contrat comme signé."""
        from django.utils import timezone
        self.signature_electronique = signature
        self.token_signature        = token
        self.date_signature         = timezone.now()
        self.valide                 = True
        self.statut                 = 'SIGNE'
        self.save()

    def est_signe(self):
        return self.valide and self.statut == 'SIGNE'


# ─────────────────────────────────────────────────────────────────────────────
# US 4.x — Réclamation de non-livraison
# ─────────────────────────────────────────────────────────────────────────────

class ReclamationNonLivraison(models.Model):
    """
    Enregistre une réclamation client pour non-livraison partielle ou totale.
    """
    TYPE_CHOICES = [
        ('REMBOURSEMENT_JOURS', 'Remboursement des jours perdus'),
        ('PROLONGATION', 'Prolongation de la location'),
        ('ANNULATION_TOTALE', 'Annulation + remboursement total'),
    ]
    STATUT_CHOICES = [
        ('SOUMISE',   'Soumise'),
        ('EN_COURS',  'En cours de traitement'),
        ('RESOLUE',   'Résolue'),
        ('REJETEE',   'Rejetée'),
    ]
    DECISION_CHOICES = [
        ('REMBOURSEMENT_PARTIEL', 'Remboursement partiel'),
        ('REMBOURSEMENT_TOTAL',   'Remboursement total'),
        ('PROLONGATION',          'Prolongation accordée'),
        ('ANNULATION',            'Annulation + remboursement'),
        ('REFUSE',                'Refusée'),
    ]

    location          = models.ForeignKey(
        LocationExterne,
        on_delete=models.CASCADE,
        related_name='reclamations_non_livraison',
    )
    client            = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='reclamations_non_livraison',
    )
    type_reclamation  = models.CharField(max_length=40, choices=TYPE_CHOICES)
    jours_non_livres  = models.PositiveIntegerField(default=0)
    montant_reclame   = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    commentaire       = models.TextField(blank=True, default='')
    statut            = models.CharField(max_length=20, choices=STATUT_CHOICES, default='SOUMISE')

    # ── Decision admin ────────────────────────────────────────────────────────
    decision          = models.CharField(max_length=30, choices=DECISION_CHOICES, blank=True, null=True)
    montant_rembourse = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    note_admin        = models.TextField(blank=True, default='')
    traite_par        = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='reclamations_traitees',
    )
    traite_at         = models.DateTimeField(null=True, blank=True)
    fichier_avoir     = models.FileField(upload_to='avoirs/', blank=True, null=True, verbose_name="Avoir / Facture Remboursement")

    created_at        = models.DateTimeField(auto_now_add=True)
    updated_at        = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Réclamation non-livraison'

    def __str__(self):
        return f'Réclamation #{self.id} — Location #{self.location_id} — {self.statut}'


# ─────────────────────────────────────────────────────────────────────────────
# US 4.6+ — Demande de prolongation (workflow approbation)
# ─────────────────────────────────────────────────────────────────────────────

class DemandeProlongation(models.Model):
    """
    Demande de prolongation soumise par le client.
    Le Responsable IT (IT Manager) doit valider ou refuser avant que
    la date_fin de la LocationExterne soit effectivement modifiée.
    """
    STATUT_CHOICES = [
        ('EN_ATTENTE', 'En attente'),
        ('ACCEPTEE',   'Acceptée'),
        ('REFUSEE',    'Refusée'),
    ]

    location = models.ForeignKey(
        LocationExterne,
        on_delete=models.CASCADE,
        related_name='demandes_prolongation',
        verbose_name='Location concernée',
    )
    nouvelle_date_fin = models.DateField(
        verbose_name='Nouvelle date de fin souhaitée',
    )
    statut = models.CharField(
        max_length=20, choices=STATUT_CHOICES, default='EN_ATTENTE',
    )
    motif = models.TextField(
        blank=True, null=True,
        verbose_name='Motif / commentaire client',
    )

    # ── Traitement admin ────────────────────────────────────────────────────
    traite_par = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name='prolongations_traitees',
    )
    traite_at  = models.DateTimeField(null=True, blank=True)
    note_admin = models.TextField(
        blank=True, null=True,
        verbose_name='Note admin (motif acceptation/refus)',
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name        = 'Demande de prolongation'
        verbose_name_plural = 'Demandes de prolongation'
        ordering            = ['-created_at']

    def __str__(self):
        return f'Prolongation #{self.id} — Location #{self.location_id} — {self.statut}'