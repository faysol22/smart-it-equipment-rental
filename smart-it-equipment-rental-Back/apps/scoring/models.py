# apps/scoring/models.py
from django.db import models
from django.conf import settings
from django.utils import timezone

class UserScore(models.Model):
    """
    Système de calcul automatique du score de fiabilité (UC-5.2)
    Basé sur les critères détaillés (UC-5.1)
    """
    utilisateur = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='score_fiabilite'
    )
    
    score_total = models.FloatField(default=70.0)
    
    # Détail des critères
    points_delais        = models.FloatField(default=28.0) # Max 40
    points_etat          = models.FloatField(default=21.0) # Max 30
    points_frequence     = models.FloatField(default=14.0) # Max 20
    points_communication = models.FloatField(default=7.0)  # Max 10
    
    # Statistiques (UC-5.2)
    retours_a_temps     = models.PositiveIntegerField(default=0)
    retours_anticipes   = models.PositiveIntegerField(default=0)
    retards_1j          = models.PositiveIntegerField(default=0)
    retards_3j_plus     = models.PositiveIntegerField(default=0)
    degradations_non_declarees = models.PositiveIntegerField(default=0)

    niveau = models.PositiveIntegerField(default=1) # Gamification (UC-5.3)
    date_mise_a_jour = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Score Utilisateur"
        verbose_name_plural = "Scores Utilisateurs"

    def __str__(self):
        return f"Score {self.utilisateur.email}: {self.score_total:.1f}/100"

    def calculer_niveau(self):
        # Logique de gamification simple (UC-5.3)
        if self.score_total >= 90: return 4 # Expert / Maître
        elif self.score_total >= 70: return 3 # Confirmé
        elif self.score_total >= 50: return 2 # Apprenti
        return 1 # Débutant

class HistoriqueScore(models.Model):
    """
    Stocke l'évolution du score sur 12 mois (UC-5.1)
    """
    score_utilisateur = models.ForeignKey(UserScore, on_delete=models.CASCADE, related_name='historique')
    date_enregistrement = models.DateField(default=timezone.now)
    valeur_score = models.FloatField()

    class Meta:
        ordering = ['-date_enregistrement']

class Badge(models.Model):
    """
    Badges de fidélité (UC-5.3)
    """
    NOM_CHOICES = [
        ('ponctuel',   'Ponctuel'),
        ('responsable', 'Responsable'),
        ('fidele',      'Fidèle'),
    ]
    nom = models.CharField(max_length=50, choices=NOM_CHOICES, unique=True)
    icone = models.CharField(max_length=50, help_text="Nom de l'icône Lucide")
    description = models.TextField()

    conditions = models.TextField(default="", help_text="Conditions pour obtenir ce badge")


    def __str__(self):
        return self.get_nom_display()

class BadgeUtilisateur(models.Model):
    utilisateur = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='badges')
    badge = models.ForeignKey(Badge, on_delete=models.CASCADE)
    date_obtention = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('utilisateur', 'badge')

class AbusUtilisateur(models.Model):
    """
    Détection automatique des comportements abusifs (UC-5.5)
    """
    TYPE_CHOICES = [
        ('avertissement', 'Avertissement'),
        ('blocage_temp',  'Blocage Temporaire (1 mois)'),
        ('blocage_perm',  'Blocage Permanent'),
    ]
    utilisateur = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='abus')
    type_abus = models.CharField(max_length=20, choices=TYPE_CHOICES)
    raison = models.TextField()
    commentaire_contestation = models.TextField(null=True, blank=True, help_text="Justification de l'utilisateur")
    date_debut = models.DateTimeField(auto_now_add=True)
    date_fin = models.DateTimeField(null=True, blank=True, help_text="Laisser vide pour permanent")
    est_actif = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.type_abus} - {self.utilisateur.email}"

    @property
    def est_en_cours(self):
        if not self.est_actif:
            return False
        if self.date_fin and timezone.now() > self.date_fin:
            return False
        return True
