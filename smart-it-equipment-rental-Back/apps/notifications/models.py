# apps/notifications/models.py
from django.db import models
from django.conf import settings

from django.utils import timezone


# Choix

class NotifType(models.TextChoices):
    #  Expiration location
    EXPIRATION_48H = "EXPIRATION_48H", "Expiration 48h avant"
    EXPIRATION_24H = "EXPIRATION_24H", "Expiration 24h avant"
    EXPIRATION_JOUR = "EXPIRATION_JOUR", "Expiration Jour J"
    #  Retard retour
    RETARD_J1 = "RETARD_J1", "Retard – Jour 1"
    RETARD_J3 = "RETARD_J3", "Retard – Jour 3 (Escalade Resp. IT)"
    RETARD_J7 = "RETARD_J7", "Retard – Jour 7 (Escalade Manager)"
    #  Technicien
    TECH_CONTROLE = "TECH_CONTROLE", "Nouveau contrôle à effectuer"
    TECH_MAINTENANCE = "TECH_MAINTENANCE", "Maintenance planifiée proche"
    TECH_RETOUR = "TECH_RETOUR", "Équipement retourné – diagnostic"
    # Général
    GENERAL = "GENERAL", "Général"


class NotifChannel(models.TextChoices):
    IN_APP = "IN_APP", "In-App"
    EMAIL = "EMAIL", "Email"
    SMS = "SMS", "SMS"
    PUSH = "PUSH", "Push"


class NotifStatus(models.TextChoices):
    PENDING = "PENDING", "En attente"
    SENT = "SENT", "Envoyé"
    DELIVERED = "DELIVERED", "Livré"
    READ = "READ", "Lu"
    FAILED = "FAILED", "Échoué"


# ─── Notification ─────────────────────────────────────────────────────────────

class Notification(models.Model):
    """
    Log unique de toutes les notifications — couvre SCRUM-57/58/59/60.
    Remplace l'ancien modèle simplifié (message + type + lu).

    Cycle de vie :
      statut = PENDING/SENT/DELIVERED  →  notif non lue
      statut = READ, is_archived=False →  notif lue CETTE session (visible dans Actives)
      statut = READ, is_archived=True  →  notif archivée (visible dans Archive)

    Le passage is_archived False→True se fait :
      - automatiquement au DÉBUT de la prochaine visite (auto_archive_previous_reads)
      - manuellement via "Tout archiver"
    """

    # Destinataire
    destinataire = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
        verbose_name="Destinataire",
    )

    # Contenu
    titre = models.CharField(max_length=255, verbose_name="Titre")
    message = models.TextField(verbose_name="Message")

    # Classification
    type_notif = models.CharField(
        max_length=20,
        choices=NotifType.choices,
        default=NotifType.GENERAL,
        verbose_name="Type",
    )
    canal = models.CharField(
        max_length=10,
        choices=NotifChannel.choices,
        default=NotifChannel.IN_APP,
        verbose_name="Canal",
    )
    statut = models.CharField(
        max_length=10,
        choices=NotifStatus.choices,
        default=NotifStatus.PENDING,
        verbose_name="Statut",
    )

    # ── NOUVEAU : séparation lu / archivé ─────────────────────────────────────
    # is_archived=False + statut=READ  → lu cette session, encore visible dans Actives
    # is_archived=True  + statut=READ  → archivé, visible dans Archive uniquement
    is_archived = models.BooleanField(
        default=False,
        verbose_name="Archivé",
        db_index=True,
    )

    # Contexte métier (SCRUM-57/58 : équipement, date, lieu)
    location_id = models.IntegerField(null=True, blank=True, verbose_name="ID Location")
    nom_equipement = models.CharField(max_length=255, blank=True, verbose_name="Équipement")
    date_retour = models.DateField(null=True, blank=True, verbose_name="Date retour prévue")
    nom_localisation = models.CharField(max_length=255, blank=True, verbose_name="Localisation")

    # Champ de compatibilité — conservé pour ne pas casser l'existant
    lu = models.BooleanField(default=False, verbose_name="Lu (legacy)")

    # Horodatages
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="Créé le")
    sent_at = models.DateTimeField(null=True, blank=True, verbose_name="Envoyé le")
    read_at = models.DateTimeField(null=True, blank=True, verbose_name="Lu le")

    # Gestion erreurs / retry
    error_message = models.TextField(blank=True)
    retry_count = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Notification"
        verbose_name_plural = "Notifications"
        indexes = [
            models.Index(fields=["destinataire", "statut"]),
            models.Index(fields=["destinataire", "is_archived"]),
            models.Index(fields=["type_notif", "created_at"]),
        ]

    def __str__(self):
        return f"[{self.get_type_notif_display()}] → {self.destinataire} ({self.statut})"

    # ── Helpers ───────────────────────────────────────────────────────────────

    def marquer_lu(self):
        """Marque comme lu SANS archiver — reste visible dans Actives cette session."""
        if self.statut != NotifStatus.READ:
            self.statut = NotifStatus.READ
            self.lu = True
            self.read_at = timezone.now()
            self.save(update_fields=["statut", "lu", "read_at"])

    def archiver(self):
        """Force l'archivage immédiat."""
        self.is_archived = True
        fields = ["is_archived"]
        if self.statut != NotifStatus.READ:
            self.statut = NotifStatus.READ
            self.lu = True
            self.read_at = timezone.now()
            fields += ["statut", "lu", "read_at"]
        self.save(update_fields=fields)

    @property
    def is_read(self):
        return self.statut == NotifStatus.READ

    @classmethod
    def non_lues_count(cls, user):
        """Badge cloche = notifs pas encore lues (PENDING / SENT / DELIVERED)."""
        return cls.objects.filter(
            destinataire=user,
            statut__in=[NotifStatus.PENDING, NotifStatus.SENT, NotifStatus.DELIVERED],
        ).count()

    @classmethod
    def auto_archive_previous_reads(cls, user):
        """
        Appelé au DÉBUT de chaque visite sur la page Notifications.
        Archive toutes les notifs lues lors d'une session PRÉCÉDENTE
        (read_at existe mais n'est pas dans les dernières 5 minutes).
        → Elles quittent Actives et passent dans Archive.
        """
        cutoff = timezone.now() - timezone.timedelta(minutes=5)
        cls.objects.filter(
            destinataire=user,
            statut=NotifStatus.READ,
            is_archived=False,
            read_at__lt=cutoff,        # lues il y a plus de 5 min = session précédente
        ).update(is_archived=True)


# Préférences utilisateur

class NotificationPreference(models.Model):
    """
    Préférences de canal et de type pour chaque utilisateur.
    Créée automatiquement à la création du User (signal).
    """
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notification_preferences",
    )

    # Canaux actifs
    email_enabled = models.BooleanField(default=True)
    push_enabled = models.BooleanField(default=True)
    sms_enabled = models.BooleanField(default=False)

    # Catégories
    alertes_expiration = models.BooleanField(default=True)
    alertes_retard = models.BooleanField(default=True)
    alertes_tech = models.BooleanField(default=True)

    class Meta:
        verbose_name = "Préférence Notification"

    def __str__(self):
        return f"Prefs notif de {self.user.email}"
