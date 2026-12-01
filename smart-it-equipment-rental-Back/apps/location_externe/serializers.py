# apps/location_externe/serializers.py
from decimal import Decimal
from rest_framework import serializers
from .models import (
    LocationExterne, LocationExterneEquipement,
    TarifDynamique, Facture, Penalite,
    ContestationPenalite, PieceJointeContestation,
    ReclamationNonLivraison,
)
from apps.catalog.models import Equipement


# ─────────────────────────────────────────────────────────────────────────────
# Équipement résumé
# ─────────────────────────────────────────────────────────────────────────────

class EquipementResumeSer(serializers.ModelSerializer):
    class Meta:
        model  = Equipement
        fields = ['id', 'nom', 'marque', 'modele', 'prix', 'statut', 'visibilite', 'qrCode', 'photos']


class LocationEquipementSer(serializers.ModelSerializer):
    equipement = EquipementResumeSer(read_only=True)

    class Meta:
        model  = LocationExterneEquipement
        fields = ['equipement', 'quantite', 'prix_unitaire_jour', 'sous_total']


# ─────────────────────────────────────────────────────────────────────────────
# US 4.0 — Création de demande
# ─────────────────────────────────────────────────────────────────────────────

class EquipementSelectionSer(serializers.Serializer):
    """Un équipement sélectionné avec sa quantité."""
    equipement_id = serializers.PrimaryKeyRelatedField(queryset=Equipement.objects.all())
    quantite      = serializers.IntegerField(min_value=1, default=1)


class LocationExterneCreateSer(serializers.Serializer):
    """US 4.0 — Soumission d'une demande de location externe."""
    equipements   = EquipementSelectionSer(many=True, min_length=1)
    date_debut    = serializers.DateField()
    date_fin      = serializers.DateField()
    frais_livraison = serializers.DecimalField(max_digits=10, decimal_places=2, default=0, required=False)

    def validate(self, data):
        if data['date_debut'] >= data['date_fin']:
            raise serializers.ValidationError("La date de fin doit être postérieure à la date de début.")
        from django.utils import timezone
        if data['date_debut'] < timezone.now().date():
            raise serializers.ValidationError("La date de début ne peut pas être dans le passé.")
        return data


# ─────────────────────────────────────────────────────────────────────────────
# Location Externe — Détail / Liste
# ─────────────────────────────────────────────────────────────────────────────

class LocationExterneDetailSer(serializers.ModelSerializer):
    location_equipements = LocationEquipementSer(many=True, read_only=True)
    client_nom  = serializers.SerializerMethodField()
    client_email = serializers.SerializerMethodField()
    client_telephone = serializers.SerializerMethodField()
    duree_jours = serializers.SerializerMethodField()
    contrat_general_signe = serializers.SerializerMethodField()
    has_unpaid_penalty = serializers.SerializerMethodField()
    photo_url = serializers.SerializerMethodField()

    class Meta:
        model  = LocationExterne
        fields = [
            'id', 'client_nom', 'client_email', 'statut',
            'date_debut', 'date_fin', 'duree_jours',
            'location_equipements',
            'montant_ht', 'taux_tva', 'montant_tva', 'montant_ttc',
            'montant_caution', 'frais_livraison', 'remise_appliquee',
            'devis_pdf',
            'contrat_signe', 'contrat_general_signe', 'date_signature', 'signature_token',
            'paiement_methode', 'caution_statut', 'date_paiement',
            'assigned_equipment_photo', 'client_telephone',
            'created_at', 'updated_at', 'has_unpaid_penalty',
            'admin_signature', 'client_signature', 'photo_url',
        ]
        read_only_fields = fields

    def get_client_nom(self, obj):
        user = obj.demandeur
        first = getattr(user, 'prenom', '') or ''
        last = getattr(user, 'nom', '') or ''
        full_name = f"{first} {last}".strip()
        return full_name if full_name else str(user)

    def get_client_email(self, obj):
        return obj.demandeur.email

    def get_client_telephone(self, obj):
        return obj.demandeur.telephone

    def get_duree_jours(self, obj):
        return obj.duree_jours

    def get_has_unpaid_penalty(self, obj):
        """Returns True if there is at least one penalty NOT in status 'SOLDEE'."""
        return obj.penalites.exclude(statut='SOLDEE').exists()

    def get_contrat_general_signe(self, obj):
        if hasattr(obj.client, 'client_profile') and obj.client.client_profile:
            return obj.client.client_profile.contrat_general_signe
        return False

    def get_photo_url(self, obj):
        request = self.context.get('request')
        first_le = obj.location_equipements.first()
        if first_le and first_le.equipement:
            photo = first_le.equipement.photos.first()
            if photo and photo.image:
                relative_url = photo.image.url
                if request:
                    return request.build_absolute_uri(relative_url)
                return f'http://localhost:8000{relative_url}'
        return None


class LocationExterneListSer(serializers.ModelSerializer):
    client_nom  = serializers.SerializerMethodField()
    client_email = serializers.SerializerMethodField()
    duree_jours = serializers.SerializerMethodField()
    nb_equipements = serializers.SerializerMethodField()
    noms_equipements = serializers.SerializerMethodField()
    contrat_general_signe = serializers.SerializerMethodField()
    photo_url = serializers.SerializerMethodField()
    client_telephone = serializers.SerializerMethodField()
    equipements_details = serializers.SerializerMethodField()
    has_unpaid_penalty = serializers.SerializerMethodField()

    class Meta:
        model  = LocationExterne
        fields = [
            'id', 'client_nom', 'client_email', 'statut',
            'date_debut', 'date_fin', 'duree_jours',
            'nb_equipements', 'noms_equipements', 'photo_url',
            'montant_ttc', 'montant_caution',
            'contrat_signe', 'contrat_general_signe', 'date_signature',
            'paiement_methode', 'caution_statut',
            'rejection_reason',
            'assigned_equipment_photo', 'client_telephone', 'equipements_details',
            'created_at', 'has_unpaid_penalty',
            'admin_signature', 'client_signature',
        ]


    def get_client_nom(self, obj):
        user = obj.demandeur
        first = getattr(user, 'prenom', '') or ''
        last = getattr(user, 'nom', '') or ''
        full_name = f"{first} {last}".strip()
        return full_name if full_name else str(user)

    def get_client_email(self, obj):
        return obj.demandeur.email

    def get_client_telephone(self, obj):
        return obj.demandeur.telephone

    def get_duree_jours(self, obj):
        return obj.duree_jours

    def get_nb_equipements(self, obj):
        return obj.location_equipements.count()

    def get_has_unpaid_penalty(self, obj):
        """Returns True if there is at least one penalty NOT in status 'SOLDEE'."""
        return obj.penalites.exclude(statut='SOLDEE').exists()

    def get_noms_equipements(self, obj):
        return ", ".join([le.equipement.nom for le in obj.location_equipements.all()])

    def get_contrat_general_signe(self, obj):
        if hasattr(obj.client, 'client_profile') and obj.client.client_profile:
            return obj.client.client_profile.contrat_general_signe
        return False

    def get_photo_url(self, obj):
        request = self.context.get('request')
        first_le = obj.location_equipements.first()
        if first_le and first_le.equipement:
            photo = first_le.equipement.photos.first()
            if photo and photo.image:
                relative_url = photo.image.url  # e.g. /media/equipements/photo.jpg
                if request:
                    return request.build_absolute_uri(relative_url)
                # Fallback: build absolute URL manually
                return f'http://localhost:8000{relative_url}'
        return None

    def get_equipements_details(self, obj):
        request = self.context.get('request')
        res = []
        for le in obj.location_equipements.all():
            eq = le.equipement
            qr_url = None
            if eq.qrCode:
                qr_url = eq.qrCode.url
                if request:
                    qr_url = request.build_absolute_uri(qr_url)
                else:
                    qr_url = f'http://localhost:8000{qr_url}'

            # Collect all photos from the equipment DB
            photos = []
            for photo in eq.photos.all():
                if photo.image:
                    url = photo.image.url
                    if request:
                        url = request.build_absolute_uri(url)
                    else:
                        url = f'http://localhost:8000{url}'
                    photos.append(url)

            res.append({
                'id': eq.id,
                'nom': eq.nom,
                'marque': eq.marque,
                'modele': eq.modele,
                'qr_code': qr_url,
                'photos': photos,
                'quantite': le.quantite
            })
        return res


# ─────────────────────────────────────────────────────────────────────────────
# US 4.1 — Devis
# ─────────────────────────────────────────────────────────────────────────────

class DevisResultatSer(serializers.Serializer):
    """Résultat du calcul automatique du devis (US 4.1)."""
    montant_base_ht = serializers.FloatField()
    remise_pct      = serializers.FloatField()
    tarif_nom       = serializers.CharField(allow_null=True)
    frais_livraison = serializers.FloatField()
    montant_ht      = serializers.FloatField()
    taux_tva        = serializers.FloatField()
    montant_tva     = serializers.FloatField()
    montant_ttc     = serializers.FloatField()
    montant_caution = serializers.FloatField()
    duree_jours     = serializers.IntegerField()


# ─────────────────────────────────────────────────────────────────────────────
# US 4.2 — Tarification dynamique
# ─────────────────────────────────────────────────────────────────────────────

class TarifDynamiqueSer(serializers.ModelSerializer):
    class Meta:
        model  = TarifDynamique
        fields = '__all__'


# ─────────────────────────────────────────────────────────────────────────────
# US 4.4 — Signature contrat
# ─────────────────────────────────────────────────────────────────────────────

class SignatureContratSer(serializers.Serializer):
    token = serializers.CharField(max_length=256)
    signature_data = serializers.CharField(required=False, allow_blank=True)


# ─────────────────────────────────────────────────────────────────────────────
# US 4.5 — Paiement
# ─────────────────────────────────────────────────────────────────────────────

class InitierPaiementSer(serializers.Serializer):
    methode           = serializers.ChoiceField(choices=['CB', 'VIREMENT', 'PRELEVEMENT'])
    stripe_payment_id = serializers.CharField(required=False, allow_blank=True)
    mandat_sepa       = serializers.CharField(required=False, allow_blank=True)


# ─────────────────────────────────────────────────────────────────────────────
# US 4.6 — Facture
# ─────────────────────────────────────────────────────────────────────────────

class FactureSer(serializers.ModelSerializer):
    client_nom = serializers.SerializerMethodField()

    class Meta:
        model  = Facture
        fields = [
            'id', 'numero', 'statut',
            'montant_ht', 'montant_tva', 'montant_ttc',
            'date_emission', 'date_echeance', 'date_paiement',
            'nb_relances', 'derniere_relance_at',
            'pdf_url', 'client_nom', 'location_id',
        ]
        read_only_fields = fields

    def get_client_nom(self, obj):
        user = obj.location.demandeur if hasattr(obj.location, 'demandeur') else obj.location.client.user
        first = getattr(user, 'prenom', '') or ''
        last = getattr(user, 'nom', '') or ''
        full_name = f"{first} {last}".strip()
        return full_name if full_name else str(user)


# ─────────────────────────────────────────────────────────────────────────────
# US 4.7 — Pénalités
# ─────────────────────────────────────────────────────────────────────────────

class PenaliteSer(serializers.ModelSerializer):
    client_nom = serializers.SerializerMethodField()
    client_email = serializers.SerializerMethodField()

    date_fin = serializers.DateField(source='location.date_fin', read_only=True)

    recu_url = serializers.SerializerMethodField()

    class Meta:
        model  = Penalite
        fields = [
            'id', 'location_id', 'client_nom', 'client_email', 'type_penalite', 'statut',
            'jours_retard', 'taux_retard_pct',
            'montant', 'montant_plafond',
            'description', 'created_at', 'date_fin', 'recu_url'
        ]
        read_only_fields = ['montant', 'montant_plafond', 'created_at', 'date_fin', 'recu_url']

    def get_recu_url(self, obj):
        if not obj.fichier_recu:
            return None
        request = self.context.get('request')
        if request:
            return request.build_absolute_uri(obj.fichier_recu.url)
        return f"http://localhost:8000{obj.fichier_recu.url}"

    def get_client_nom(self, obj):
        user = obj.location.demandeur if hasattr(obj.location, 'demandeur') else getattr(obj.location, 'client', None)
        if hasattr(user, 'user'): user = user.user
        if not user: return ''
        first = getattr(user, 'prenom', '') or ''
        last = getattr(user, 'nom', '') or ''
        full_name = f"{first} {last}".strip()
        return full_name if full_name else str(user)

    def get_client_email(self, obj):
        user = obj.location.demandeur if hasattr(obj.location, 'demandeur') else getattr(obj.location, 'client', None)
        if hasattr(user, 'user'): user = user.user
        if not user: return ''
        return getattr(user, 'email', '')


class PenaliteRetardCreateSer(serializers.Serializer):
    location_id  = serializers.IntegerField()
    jours_retard = serializers.IntegerField(min_value=1)
    taux_pct     = serializers.DecimalField(max_digits=5, decimal_places=2, default=Decimal('5.00'))


class PenaliteAutreCreateSer(serializers.Serializer):
    location_id      = serializers.IntegerField()
    type_penalite    = serializers.ChoiceField(choices=['DEGRADATION', 'PERTE', 'AUTRE'])
    montant          = serializers.DecimalField(max_digits=12, decimal_places=2, required=False)
    description      = serializers.CharField(required=False, allow_blank=True)


# ─────────────────────────────────────────────────────────────────────────────
# US 4.9 — Contestation
# ─────────────────────────────────────────────────────────────────────────────

class PieceJointeSer(serializers.ModelSerializer):
    class Meta:
        model  = PieceJointeContestation
        fields = ['id', 'fichier', 'nom_fichier', 'uploaded_at']


class ContestationSer(serializers.ModelSerializer):
    pieces_jointes = PieceJointeSer(many=True, read_only=True)
    client_nom     = serializers.SerializerMethodField()

    class Meta:
        model  = ContestationPenalite
        fields = [
            'id', 'penalite_id', 'client_nom', 'statut',
            'motif', 'decision_note',
            'traite_at', 'pieces_jointes', 'created_at',
        ]
        read_only_fields = ['statut', 'decision_note', 'traite_at', 'created_at']

    def get_client_nom(self, obj):
        user = obj.client
        first = getattr(user, 'prenom', '') or ''
        last = getattr(user, 'nom', '') or ''
        full_name = f"{first} {last}".strip()
        return full_name if full_name else str(user)


class ContestationCreateSer(serializers.Serializer):
    penalite_id = serializers.IntegerField()
    motif       = serializers.CharField(min_length=20)


class ContestationDecisionSer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=['ACCEPTE', 'REFUSE'])
    note     = serializers.CharField(required=False, allow_blank=True)


# ─────────────────────────────────────────────────────────────────────────────
# US 4.0 — Vérification disponibilité
# ─────────────────────────────────────────────────────────────────────────────

class CheckDisponibiliteSer(serializers.Serializer):
    equipement_ids = serializers.ListField(
        child=serializers.IntegerField(), min_length=1,
    )
    date_debut = serializers.DateField()
    date_fin   = serializers.DateField()

    def validate(self, data):
        if data['date_debut'] >= data['date_fin']:
            raise serializers.ValidationError("date_fin doit être postérieure à date_debut.")
        return data


# ─────────────────────────────────────────────────────────────────────────────
# US 4.x — Réclamation non-livraison
# ─────────────────────────────────────────────────────────────────────────────

class ReclamationSer(serializers.ModelSerializer):
    client_nom   = serializers.SerializerMethodField()
    client_email = serializers.SerializerMethodField()
    location_id  = serializers.IntegerField(source='location.id', read_only=True)

    avoir_url    = serializers.SerializerMethodField()

    class Meta:
        model  = ReclamationNonLivraison
        fields = [
            'id', 'location_id', 'client_nom', 'client_email',
            'type_reclamation', 'jours_non_livres', 'montant_reclame',
            'commentaire', 'statut', 'note_admin',
            'decision', 'montant_rembourse', 'traite_at',
            'avoir_url', 'created_at', 'updated_at',
        ]
        read_only_fields = fields

    def get_avoir_url(self, obj):
        if not obj.fichier_avoir:
            return None
        request = self.context.get('request')
        if request:
            return request.build_absolute_uri(obj.fichier_avoir.url)
        return f"http://localhost:8000{obj.fichier_avoir.url}"

    def get_client_nom(self, obj):
        user = obj.client
        if not user:
            return 'Client inconnu'
        first = getattr(user, 'prenom', '') or ''
        last  = getattr(user, 'nom', '') or ''
        full  = f"{first} {last}".strip()
        return full if full else str(user)

    def get_client_email(self, obj):
        return getattr(obj.client, 'email', '') if obj.client else ''
