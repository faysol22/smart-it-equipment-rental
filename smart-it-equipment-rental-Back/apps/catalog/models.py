# apps/catalog/models.py

from datetime import date, timedelta
from django.conf import settings
from django.db import models
from django.utils import timezone
import uuid


class Categorie(models.Model):

    nom         = models.CharField(max_length=255)
    slug        = models.SlugField(unique=True, null=True, blank=True)

    description = models.TextField(blank=True, null=True)

    class Meta:
        verbose_name_plural = "catégories"

    def __str__(self):
        return self.nom


class Equipement(models.Model):
    VISIBILITE_CHOICES = [

        ('CLIENT',   'Client'),
        ('EMPLOYEE', 'Employee'),
        ('BOTH',     'Les deux'),
    ]
    STATUT_CHOICES = [
        ('DISPONIBLE',   'Disponible'),
        ('RESERVE',      'Réservé'),
        ('EN LOCATION',  'En location'),
        ('MAINTENANCE',  'Maintenance'),
        ('HORS SERVICE', 'Hors service'),
    ]

    nom                 = models.CharField(max_length=255)
    description         = models.TextField(blank=True)
    marque              = models.CharField(max_length=100)
    modele              = models.CharField(max_length=100)
    qr_uuid             = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    qrCode              = models.ImageField(upload_to='qrcodes/', blank=True, null=True)
    prix                = models.DecimalField(max_digits=10, decimal_places=2)
    statut              = models.CharField(max_length=50, choices=STATUT_CHOICES, default='DISPONIBLE')
    visibilite          = models.CharField(max_length=10, choices=VISIBILITE_CHOICES, default='BOTH')
    valeurRemplacement  = models.FloatField(default=0)

    valeur_achat        = models.DecimalField(max_digits=10, decimal_places=2, default=0, help_text="Prix d'achat initial de l'équipement")

    dateAchat           = models.DateField(null=True, blank=True)
    derniereMaintenance = models.DateField(null=True, blank=True)
    compteurUtilisation = models.IntegerField(default=0)
    categorie           = models.ForeignKey(
        Categorie, on_delete=models.SET_NULL,
        null=True, related_name='equipements'
    )
    ficheTechnique     = models.TextField(blank=True, null=True)
    ficheTechniqueFile = models.FileField(upload_to='fiches_techniques/', blank=True, null=True)
    tags               = models.JSONField(default=list, blank=True)

    date_creation      = models.DateTimeField(auto_now_add=True)


    class Meta:
        db_table = "equipement"

    def save(self, *args, **kwargs):
        if not self.qrCode:
            self.qrCode = str(uuid.uuid4())
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.nom} ({self.modele})"

    # ── Disponibilité ─────────────────────────────────────────────────────────

    def is_available_for_period(self, start_date, end_date, exclude_request_id=None):
        """

        Retourne True si l'équipement est libre sur toute la période [start_date, end_date[.
        """
        if self.statut in ('MAINTENANCE', 'HORS SERVICE'):
            return False

        conflicting = self.location_requests.filter(
            status__in=['pending', 'approved', 'auto_approved', 'active'],
            start_date__lt=end_date,
            end_date__gt=start_date,
        )

        if exclude_request_id:
            conflicting = conflicting.exclude(id=exclude_request_id)

        return not conflicting.exists()

    def get_reservations_for_period(self, start_date, end_date):
        """Récupère les réservations pour une période donnée."""

        from apps.location_interne.models import Location
        return Location.objects.filter(
            equipment=self,
            statut__in=['pending', 'approved', 'auto_approved', 'active'],
            date_debut__lt=end_date,
            date_fin__gt=start_date,
        ).select_related('demandeur')


    def get_availability_map(self, start_date, end_date):
        """
        UC-2.3 — Source de vérité UNIQUE et SIMPLIFIÉE.
        Retourne un dictionnaire { "YYYY-MM-DD": "FREE" | "BUSY" }.
        """

        from apps.location_interne.models import Location
        
        from django.db.models import Q
        # 1. Récupérer toutes les occupations (Interne et Externe)
        occupations = Location.objects.filter(
            Q(locationinterne__equipment=self) | Q(locationexterne__equipements=self),
            statut__in=[
                'pending', 'approved', 'auto_approved', 'active', 'pending_return',
                'VALIDEE', 'ACTIVE', 'EN_ATTENTE_PAIEMENT', 'EN_ATTENTE_VALIDATION', 'EN_ATTENTE'
            ],
            date_debut__lte=end_date,
            date_fin__gte=start_date,
        ).distinct()

        res_map = {}
        
        # 2. Remplir le dictionnaire (Inclusif)
        for r in occupations:
            curr = max(r.date_debut, start_date)
            last = min(r.date_fin, end_date)

            while curr <= last:
                res_map[curr.isoformat()] = "BUSY"
                curr += timedelta(days=1)

        # 3. Ajouter Maintenance / Hors Service (Prioritaire)
        curr = start_date
        while curr <= end_date:
            iso = curr.isoformat()
            if self.statut in ('MAINTENANCE', 'HORS SERVICE'):
                res_map[iso] = "BUSY"
            elif iso not in res_map:
                res_map[iso] = "FREE"
            curr += timedelta(days=1)

        return res_map


class EquipementPhoto(models.Model):

    equipement  = models.ForeignKey(Equipement, on_delete=models.CASCADE, related_name='photos')
    image       = models.ImageField(upload_to='equipements/')

    date_upload = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Photo {self.id} - {self.equipement.nom}"


class RetourEquipement(models.Model):
    ETAT_CHOICES = [

        ("bon",     "Bon état"),
        ("reparer", "À réparer"),
        ("hs",      "Hors service"),
    ]

    location = models.ForeignKey(
        "location_interne.Location",
        on_delete=models.CASCADE,
        related_name="retours"
    )

    equipment = models.ForeignKey(
        "catalog.Equipement",
        on_delete=models.CASCADE,
        null=True, blank=True,
        related_name="retours"
    )

    date_retour          = models.DateTimeField(auto_now_add=True)
    etat                 = models.CharField(max_length=20, choices=ETAT_CHOICES, null=True, blank=True)
    checklist_validation = models.JSONField(null=True, blank=True)
    caution_retenue      = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    valide_par           = models.ForeignKey(

        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="retours_valides"
    )
    commentaire = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"Retour #{self.id} - Location #{self.location.id} - {self.get_etat_display()}"

    @property
    def a_degradation(self):
        return self.etat in ("reparer", "hs")


class RetourPhoto(models.Model):
    retour = models.ForeignKey(RetourEquipement, on_delete=models.CASCADE, related_name="photos")


    image  = models.ImageField(upload_to="retours/")
    date_upload = models.DateTimeField(auto_now_add=True, null=True, blank=True)



class Rapport(models.Model):
    STATUT_CHOICES = [
        ("brouillon", "Brouillon"),
        ("en_cours",  "En cours"),
        ("soumis",    "Soumis"),
        ("valide",    "Validé"),
        ("rejete",    "Rejeté"),
    ]
    RESULTAT_CHOICES = [
        ("bon",     "Bon état"),
        ("reparer", "À réparer"),
        ("hs",      "Hors service"),
    ]

    retour             = models.OneToOneField(RetourEquipement, on_delete=models.CASCADE, related_name="rapport")
    diagnostic         = models.TextField(blank=True, null=True)
    resultat           = models.CharField(max_length=20, choices=RESULTAT_CHOICES, null=True, blank=True)
    contenu            = models.TextField()
    date_generation    = models.DateTimeField(auto_now_add=True)
    statut             = models.CharField(max_length=20, choices=STATUT_CHOICES, default="brouillon")

    # ── Champs ajoutés Sprint 9.x (Comprehensive Report) ──────────────────────
    NATURE_PANNE_CHOICES = [
        ("hardware", "Matériel (Hardware)"),
        ("software", "Logiciel (Software)"),
        ("network",  "Réseau (Network)"),
        ("autre",    "Autre"),
    ]
    GRAVITE_CHOICES = [
        ("basse",    "Basse"),
        ("moyenne",  "Moyenne"),
        ("critique", "Critique / Urgente"),
    ]
    STATUT_REPARATION_CHOICES = [
        ("reussi",    "Réussie (Opérationnel)"),
        ("echoue",    "Échouée (Irréparable)"),
        ("temporaire","Temporaire (Solution provisoire)"),
    ]

    nature_panne               = models.CharField(max_length=20, choices=NATURE_PANNE_CHOICES, default="hardware")
    description_panne          = models.TextField(blank=True, null=True, help_text="Description du problème rapporté")
    gravite                    = models.CharField(max_length=20, choices=GRAVITE_CHOICES, default="moyenne")
    
    actions_realisees          = models.TextField(blank=True, null=True, help_text="Détails des actions effectuées")
    pieces_rechange            = models.JSONField(default=list, blank=True, help_text="Liste des pièces : [{'nom': '', 'sn': ''}]")
    est_sous_garantie          = models.BooleanField(default=False)
    
    cout_intervention          = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        help_text="Coût total (Pièces + MO)"
    )
    duree_intervention         = models.PositiveIntegerField(default=0, help_text="Durée en minutes")
    
    date_debut_intervention    = models.DateTimeField(null=True, blank=True)
    date_fin_intervention      = models.DateTimeField(null=True, blank=True)

    recommandation_technicien  = models.TextField(
        blank=True, null=True,
        help_text="Avis du technicien sur l'obsolescence / remplacement"
    )
    statut_apres_reparation    = models.CharField(
        max_length=20, choices=STATUT_REPARATION_CHOICES,
        blank=True, null=True
    )

    technicien         = models.ForeignKey(
        "users.TechnicienMaintenance",
        on_delete=models.SET_NULL, null=True,
        related_name="rapports"
    )


    responsable_it = models.ForeignKey(
    "users.ResponsableIT",          # ← whatever your IT manager model is called
    on_delete=models.SET_NULL, null=True,
    related_name="rapports_a_valider"
)

    def __str__(self):
        return f"Rapport #{self.id} - Retour #{self.retour.id} [{self.statut}]"


class DiagnosticPhoto(models.Model):
    rapport = models.ForeignKey(Rapport, on_delete=models.CASCADE, related_name="diagnostic_photos")

    image   = models.ImageField(upload_to="diagnostics/")
    type    = models.CharField(max_length=10, choices=[("avant", "Avant"), ("apres", "Après")])



class MaintenancePeriod(models.Model):
    """Période de maintenance planifiée sur un équipement."""

    equipement = models.ForeignKey(
        Equipement, on_delete=models.CASCADE,
        related_name='maintenance_periods'
    )
    date_debut = models.DateField()

    date_fin   = models.DateField()
    motif      = models.CharField(max_length=255, blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL, null=True, blank=True,
        related_name='maintenances_planifiees'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'maintenance_period'
        ordering = ['date_debut']

    def __str__(self):
        return f"Maintenance {self.equipement.nom} : {self.date_debut} → {self.date_fin}"

    @property
    def est_active(self):
        today = date.today()
        return self.date_debut <= today <= self.date_fin

# ── Recommandations Personnalisées (UC-2.4) ──────────────────────────────────





class UserInteraction(models.Model):
    """
    Nouveau modèle pour le système de recommandation KNN.
   
    """
    INTERACTION_CHOICES = [
        ('vue',         'Vue'),
        ('reservation', 'Réservation'),
        ('location',    'Location'),
    ]

    user             = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="user_knn_interactions")
    equipment        = models.ForeignKey(Equipement, on_delete=models.CASCADE, related_name="user_knn_interactions")
    interaction_type = models.CharField(max_length=20, choices=INTERACTION_CHOICES)
    timestamp        = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "user_interaction"
        verbose_name = "Interaction KNN"
        verbose_name_plural = "Interactions KNN"

    def __str__(self):
        return f"{self.user.email} - {self.equipment.nom} ({self.interaction_type})"



