# apps/location_interne/models.py

from django.db import models
from django.conf import settings
from django.utils import timezone
from apps.catalog.models import Equipement as Equipment



class Location(models.Model):
    """
    Modèle parent pour toute location (Interne ou Externe)
    """
    STATUS_CHOICES = [
        ('pending',       'En attente'),
        ('auto_approved', 'Approuvée automatiquement'),
        ('approved',      'Approuvée'),
        ('rejected',      'Rejetée'),
        ('cancelled',     'Annulée'),
        ('active',        'En cours'),
        ('returned',      'Retournée'),
        ('pending_return','Retour en attente'),
        ('terminated',    'Terminée'),
    ]

    demandeur = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='locations_generales',
        verbose_name="Utilisateur Demandeur"
    )

    date_debut = models.DateField(verbose_name="Date de début")
    date_fin = models.DateField(verbose_name="Date de fin")
    date_retour_effectif = models.DateField(null=True, blank=True, verbose_name="Date de retour effectif")
    
    statut = models.CharField(max_length=50, choices=STATUS_CHOICES, default='pending')
    type_de_location = models.CharField(max_length=20, default='interne') # 'interne', 'externe'
    montant_total = models.FloatField(default=0.0)
    caution = models.FloatField(default=0.0)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Location"
        verbose_name_plural = "Locations"

    @property
    def start_date(self): return self.date_debut
    @start_date.setter
    def start_date(self, value): self.date_debut = value

    @property
    def end_date(self): return self.date_fin
    @end_date.setter
    def end_date(self, value): self.date_fin = value

    @property
    def duration_days(self):
        return (self.date_fin - self.date_debut).days

    @property
    def is_active(self):
        today = timezone.now().date()
        return (
            self.statut in ('approved', 'auto_approved', 'active')
            and self.date_debut <= today <= self.date_fin
        )

    @property
    def status(self): return self.statut
    @status.setter
    def status(self, value): self.statut = value


class LocationInterne(Location):
    """
    Demande de location interne — SCRUM-18
    Hérite de Location (Multi-Table Inheritance)
    """

    # équipement
    equipment = models.ForeignKey(
        Equipment,
        on_delete=models.CASCADE,

        related_name='locations_internes',
        verbose_name="Équipement"
    )
    # These columns exist in the DB and must be kept (NOT NULL in DB)
    start_date = models.DateField(verbose_name="Date de début")
    end_date   = models.DateField(verbose_name="Date de fin")
    status     = models.CharField(
        max_length=20, choices=Location.STATUS_CHOICES,
        default='pending', verbose_name="Statut (child copy)"
    )
    justification = models.TextField(blank=True, null=True, verbose_name="Justification")
    validation_auto = models.BooleanField(default=False)
    commentaire_refus = models.TextField(blank=True, null=True, verbose_name="Commentaire refus / Raison du rejet")

    # legacy validation manuelle (mapping from before)
    processed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='processed_interne_requests',
        verbose_name="Traité par"
    )
    processed_at = models.DateTimeField(null=True, blank=True)



    # prolongation
    is_prolonged = models.BooleanField(default=False, verbose_name="A été prolongée")
    original_end_date = models.DateField(
        null=True, blank=True,
        verbose_name="Date de fin originale",
        help_text="Renseignée automatiquement lors d'une prolongation"
    )





    class Meta:
        verbose_name        = "Location Interne"
        verbose_name_plural = "Locations Internes"

    def __str__(self):
        return (
            f"Loc Interne #{self.id} - {self.demandeur} → "
            f"{self.equipment} ({self.date_debut}/{self.date_fin})"
        )

    def save(self, *args, **kwargs):
        # Synchronisation automatique entre statut (parent) et status (enfant)
        if self.statut != self.status:
            # On privilégie statut s'il a changé, sinon status
            # Mais ici on va juste s'assurer qu'ils sont pareils
            # Si on vient du code, on a tendance à setter l'un ou l'autre
            # On synchronise bidirectionnellement (le dernier setté gagne en théorie, mais ici on force l'égalité)
            pass

        # Pour éviter les bugs de désynchro vus en prod (SCRUM-32)
        # On force status à suivre statut car statut est le champ "officiel" de la classe mère
        if hasattr(self, 'statut'):
            self.status = self.statut

        super().save(*args, **kwargs)

    # Alias to not break serializers directly
    @property
    def employee(self): return self.demandeur
    @employee.setter
    def employee(self, value): self.demandeur = value

    @property
    def rejection_reason(self): return self.commentaire_refus
    @rejection_reason.setter
    def rejection_reason(self, value): self.commentaire_refus = value


    # ── Activation ────────────────────────────────────────────────────────────

    def activate_if_due(self):
        """

        Met aussi à jour l'équipement en 'EN LOCATION'.
        """
        today = timezone.now().date()
        if (

            self.statut in ('approved', 'auto_approved')
            and self.date_debut <= today
            and self.date_fin > today
        ):
            self.statut = 'active'
            self.status = 'active' # Sync
            self.save(update_fields=['statut', 'status', 'updated_at'])
            

            # Synchronisation du statut de l'équipement
            self.equipment.statut = 'EN LOCATION'
            self.equipment.save(update_fields=['statut'])
            return True
        return False

    @classmethod
    def activer_locations_dues(cls):
        """
        Met à jour en masse toutes les locations dont la date est arrivée.
        Synchronise aussi le statut global des équipements.
        """
        today = timezone.now().date()


        # 1. Identifier les impacts
        impacted_requests = cls.objects.filter(
            statut__in=['approved', 'auto_approved'],
            date_debut__lte=today,
            date_fin__gte=today,
        )
        
        equipment_ids = list(impacted_requests.values_list('equipment_id', flat=True))
        

        if equipment_ids:
            Equipment.objects.filter(id__in=equipment_ids).update(statut='EN LOCATION')
        
        return impacted_requests.update(statut='active', status='active')


    # ── Autres actions ────────────────────────────────────────────────────────

    def cancel(self):
        """Annuler la demande (SCRUM-22)."""
        if self.statut in ('pending', 'approved', 'auto_approved'):
            self.statut = 'cancelled'
            self.save()
            return True
        return False

    # ✅ is_available_for_period SUPPRIMÉE ici — elle appartient à Equipement


class EmployeeScore(models.Model):
    """Score de fiabilité de l'employé (SCRUM-19)."""
    NIVEAU_CHOICES = [
        ('excellent', 'Excellent (90-100)'),
        ('bon',       'Bon (70-89)'),
        ('moyen',     'Moyen (50-69)'),
        ('faible',    'Faible (<50)'),
    ]

    employee = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='score',
        verbose_name="Employé"
    )

    score_total         = models.FloatField(default=70.0)
    score_delais        = models.FloatField(default=28.0)
    score_restitution   = models.FloatField(default=21.0)
    score_frequence     = models.FloatField(default=14.0)
    score_communication = models.FloatField(default=7.0)
    niveau              = models.CharField(max_length=20, choices=NIVEAU_CHOICES, default='bon')

    retours_a_temps            = models.PositiveIntegerField(default=0)
    retours_anticipes          = models.PositiveIntegerField(default=0)
    retards_1j                 = models.PositiveIntegerField(default=0)
    retards_3j_plus            = models.PositiveIntegerField(default=0)
    incidents_declares         = models.PositiveIntegerField(default=0)
    degradations_non_declarees = models.PositiveIntegerField(default=0)

    last_calculated = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Score employé"

    def __str__(self):
        return f"Score {self.employee}: {self.score_total:.1f}/100 ({self.niveau})"

    def calculate_niveau(self):
        if self.score_total >= 90:   return 'excellent'
        elif self.score_total >= 70: return 'bon'
        elif self.score_total >= 50: return 'moyen'
        return 'faible'

    def recalculate(self):
        self.score_total = (
            self.score_delais + self.score_restitution +
            self.score_frequence + self.score_communication
        )
        self.niveau = self.calculate_niveau()
        self.save()

    def apply_return_on_time(self):
        self.score_delais = min(40, self.score_delais + 2)
        self.retours_a_temps += 1
        self.recalculate()

    def apply_early_return(self):
        self.score_delais = min(40, self.score_delais + 3)
        self.retours_anticipes += 1
        self.recalculate()

    def apply_late_return(self, days_late):
        if days_late == 1:
            self.score_delais = max(0, self.score_delais - 5)
            self.retards_1j += 1
        else:
            self.score_delais = max(0, self.score_delais - 15)
            self.retards_3j_plus += 1
        self.recalculate()

    def apply_undeclared_degradation(self):
        self.score_restitution = max(0, self.score_restitution - 20)
        self.degradations_non_declarees += 1
        self.recalculate()

    def apply_proactive_declaration(self):
        self.score_communication = min(10, self.score_communication + 2)
        self.recalculate()



class ValidationRule(models.Model):
    """Règles de validation configurables par département (SCRUM-19)."""

    departement            = models.CharField(max_length=100, blank=True, default='')
    score_auto_approve_min = models.FloatField(default=70.0)
    score_blocked_max      = models.FloatField(default=50.0)
    duree_max_excellent    = models.PositiveIntegerField(default=45)
    duree_max_bon          = models.PositiveIntegerField(default=30)
    duree_max_moyen        = models.PositiveIntegerField(default=21)
    is_active              = models.BooleanField(default=True)
    created_at             = models.DateTimeField(auto_now_add=True)
    updated_at             = models.DateTimeField(auto_now=True)


    class Meta:
        verbose_name = "Règle de validation"

    def __str__(self):
        dept = self.departement or "Tous"
        return f"Règle [{dept}] — Auto si score >= {self.score_auto_approve_min}"

    @classmethod
    def get_rule_for_department(cls, departement):
        rule = cls.objects.filter(
            departement__iexact=departement, is_active=True
        ).first()

        if rule:
            return rule
        return cls.objects.filter(departement='', is_active=True).first()


