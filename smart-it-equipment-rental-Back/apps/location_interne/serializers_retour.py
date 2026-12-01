# ============================================================
# location_interne/serializers_retour.py  — Sprint 5
# Sérialisation du flux : scan QR → checklist → validation
# ============================================================

from rest_framework import serializers
from apps.catalog.models import RetourEquipement, RetourPhoto, Rapport, Equipement
from apps.location_interne.models import Location, LocationInterne



# ── 1. Résumé de la location chargée via QR ─────────────────
class LocationSummarySerializer(serializers.ModelSerializer):
    """
    Retourné après scan du QR code.
    Donne au Responsable IT le contexte de la location.
    Compatible Interne et Externe.
    """

    employee_name = serializers.SerializerMethodField()
    employee_email = serializers.EmailField(source='demandeur.email', read_only=True)

    equipment_nom = serializers.SerializerMethodField()
    equipment_modele = serializers.SerializerMethodField()
    equipment_id = serializers.SerializerMethodField()
    equipment_statut = serializers.SerializerMethodField()
    
    caution_montant = serializers.SerializerMethodField()
    location_type = serializers.CharField(source='type_de_location', read_only=True)
    qr_code_url = serializers.SerializerMethodField()
    equipment_photo = serializers.SerializerMethodField()

    class Meta:
        model = Location
        fields = [
            'id',
            'employee_name',
            'employee_email',
            'equipment_nom',
            'equipment_modele',
            'equipment_id',
            'equipment_statut',
            'start_date',
            'end_date',
            'status',
            'caution_montant',
            'location_type',
            'qr_code_url',
            'equipment_photo',
        ]

    def get_employee_name(self, obj):
        if not obj.demandeur: return "Inconnu"
        full_name = obj.demandeur.get_full_name()
        return full_name if full_name.strip() else obj.demandeur.email

    def _get_equipment(self, obj):
        # Pour une location interne, c'est direct
        if hasattr(obj, 'locationinterne'):
            return obj.locationinterne.equipment
        # Pour une location externe, on a besoin du contexte (l'équipement scanné)
        # On va injecter 'scanned_equipment' dans le contexte par la vue
        return self.context.get('scanned_equipment')

    def get_equipment_photo(self, obj):
        eq = self._get_equipment(obj)
        if eq and eq.photos.exists():
            request = self.context.get('request')
            photo = eq.photos.first()
            if request:
                return request.build_absolute_uri(photo.image.url)
            return photo.image.url
        return None

    def get_equipment_nom(self, obj):
        eq = self._get_equipment(obj)
        return eq.nom if eq else "—"

    def get_equipment_modele(self, obj):
        eq = self._get_equipment(obj)
        return eq.modele if eq else "—"

    def get_equipment_id(self, obj):
        eq = self._get_equipment(obj)
        return eq.id if eq else None

    def get_equipment_statut(self, obj):
        eq = self._get_equipment(obj)
        return eq.statut if eq else "INCONNU"

    def get_caution_montant(self, obj):
        if hasattr(obj, 'locationexterne'):
            return obj.locationexterne.montant_caution
        eq = self._get_equipment(obj)
        return eq.valeurRemplacement if eq else 0

    def get_qr_code_url(self, obj):
        eq = self._get_equipment(obj)
        if eq and eq.qrCode:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(eq.qrCode.url)
            return eq.qrCode.url
        return None

# ── 2. Photo du retour ───────────────────────────────────────
class RetourPhotoSerializer(serializers.ModelSerializer):
    class Meta:
        model = RetourPhoto
        fields = ['id', 'image', 'date_upload']
        read_only_fields = ['date_upload']


# ── 3. Validation du retour (POST principal Sprint 5) ────────
class ValiderRetourSerializer(serializers.Serializer):
    """
    Payload envoyé par le Responsable IT pour clôturer un retour.
    Supporte désormais les locations externes.
    """

    location_id = serializers.IntegerField(
        help_text="ID de la Location (Interne ou Externe) à clôturer"
    )

    equipment_id = serializers.IntegerField(
        required=False,
        help_text="ID de l'équipement spécifique (obligatoire pour externe)"
    )

    etat = serializers.ChoiceField(
        choices=RetourEquipement.ETAT_CHOICES,
        help_text="État constaté : bon / reparer / hs"
    )

    checklist_validation = serializers.JSONField(
        help_text="Liste [{label, ok}, ...] des points vérifiés"
    )

    caution_retenue = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Montant retenu sur la caution (0 si bon état)"
    )

    commentaire = serializers.CharField(
        required=False,
        allow_blank=True,
        default=""
    )

    # Photos uploadées (multipart)
    photos = serializers.ListField(
        child=serializers.ImageField(),
        required=False,
        default=list,
        help_text="Photos de l'état de l'équipement au retour"
    )

    def validate(self, data):
        etat = data.get('etat')
        caution = data.get('caution_retenue', 0)

        if etat in ('reparer', 'hs') and caution == 0:
            raise serializers.ValidationError(
                "Une dégradation a été constatée : le montant de caution retenu doit être > 0."
            )

        location_id = data.get('location_id')
        try:
            location = Location.objects.get(id=location_id)
        except Location.DoesNotExist:
            raise serializers.ValidationError(f"Location #{location_id} introuvable.")

        # Validation spécifique par type
        if location.type_de_location == 'interne':
            if location.statut not in ('active', 'approved', 'auto_approved', 'pending_return'):
                raise serializers.ValidationError(f"La location interne #{location_id} n'est pas active.")
        else: # externe
            if location.statut not in ('ACTIVE', 'VALIDEE', 'PAYEE', 'pending_return', 'PENDING_RETURN'):
                raise serializers.ValidationError(f"La location externe #{location_id} n'est pas dans un statut permettant le retour.")
            
            if not data.get('equipment_id'):
                raise serializers.ValidationError("L'ID de l'équipement est requis pour une location externe.")

        # Vérifier l'équipement
        eq_id = data.get('equipment_id')
        if eq_id:
            try:
                equipment = Equipement.objects.get(id=eq_id)
                data['equipment_obj'] = equipment
            except Equipement.DoesNotExist:
                raise serializers.ValidationError(f"Équipement #{eq_id} introuvable.")

        data['location'] = location
        return data


# ── 4. Détail d'un retour (GET) ──────────────────────────────
class RetourEquipementDetailSerializer(serializers.ModelSerializer):
    """Lecture complète d'un retour — utilisé pour GET /returns/{id}/"""

    photos = RetourPhotoSerializer(many=True, read_only=True)
    valide_par_name = serializers.SerializerMethodField()

    def get_valide_par_name(self, obj):
        if not obj.valide_par:
            return "Système"
        full_name = obj.valide_par.get_full_name()
        if full_name and full_name.strip():
            return full_name
        return obj.valide_par.email or obj.valide_par.username
    location_info = serializers.SerializerMethodField()
    a_degradation = serializers.BooleanField(read_only=True)

    def get_location_info(self, obj):
        # On passe l'équipement précis du retour au contexte du résumé
        serializer = LocationSummarySerializer(
            obj.location, 
            context={'scanned_equipment': obj.equipment}
        )
        return serializer.data

    class Meta:
        model = RetourEquipement
        fields = [
            'id',
            'location_info',
            'date_retour',
            'etat',
            'checklist_validation',
            'caution_retenue',
            'commentaire',
            'valide_par_name',
            'a_degradation',
            'photos',
        ]

# ── 5. Liste des rapports (GET /rapports/) ───────────────────

class RapportListSerializer(serializers.ModelSerializer):
    """
    Utilisé par RapportListView — retourne une liste légère des rapports brouillons.
    """
    equipement = serializers.CharField(
        source='retour.equipment.nom',
        read_only=True
    )
    etat_initial = serializers.CharField(
        source='retour.etat',
        read_only=True
    )

    class Meta:
        model = Rapport
        fields = ['id', 'equipement', 'etat_initial', 'date_generation']


# ── 6. Détail d'un rapport (GET /rapports/{id}/) ─────────────
class RapportDetailSerializer(serializers.ModelSerializer):
    """
    Utilisé par RapportDetailView — lecture complète pour le technicien.
    """
    equipement = serializers.CharField(
        source='retour.equipment.nom',
        read_only=True
    )
    equipement_id = serializers.IntegerField(
        source='retour.equipment.id',
        read_only=True
    )
    valeur_achat = serializers.DecimalField(
        source='retour.equipment.valeur_achat',
        max_digits=10, decimal_places=2, read_only=True
    )
    etat_initial = serializers.CharField(
        source='retour.etat',
        read_only=True
    )
    commentaire_it = serializers.CharField(
        source='retour.commentaire',
        read_only=True
    )
    total_cout_equipement = serializers.SerializerMethodField()

    def get_total_cout_equipement(self, obj):
        from apps.catalog.models import Rapport
        from django.db.models import Sum
        eq = obj.retour.equipment
        total = Rapport.objects.filter(retour__equipment=eq).aggregate(
            total=Sum('cout_intervention')
        )['total']
        return float(total or 0)

    class Meta:
        model = Rapport
        fields = [
            'id',
            'equipement',
            'equipement_id',
            'valeur_achat',
            'etat_initial',
            'commentaire_it',
            'contenu',
            'diagnostic',
            'statut',
            'nature_panne',
            'description_panne',
            'gravite',
            'actions_realisees',
            'pieces_rechange',
            'est_sous_garantie',
            'cout_intervention',
            'duree_intervention',
            'date_debut_intervention',
            'date_fin_intervention',
            'recommandation_technicien',
            'statut_apres_reparation',
            'total_cout_equipement',
        ]


# ── 7. Soumission du diagnostic (POST /rapports/{id}/diagnostic/) ──
class DiagnosticRapportSerializer(serializers.Serializer):
    """
    Payload envoyé par le Technicien pour soumettre son diagnostic.
    """
    diagnostic = serializers.CharField(
        help_text="Observations techniques du technicien"
    )
    resultat = serializers.ChoiceField(
        choices=[('bon', 'Bon'), ('reparer', 'À réparer'), ('hs', 'Hors service')],
        help_text="Conclusion du technicien : bon / reparer / hs"
    )
    cout_intervention = serializers.DecimalField(
        max_digits=10, decimal_places=2, default=0, required=False
    )
    recommandation_technicien = serializers.CharField(
        allow_blank=True, required=False, default=''
    )
    statut_apres_reparation = serializers.ChoiceField(
        choices=[('reussi', 'Réussie'), ('echoue', 'Échouée'), ('temporaire', 'Temporaire')],
        required=False, allow_null=True
    )
    # ── Nouveaux champs Sprint 9.x (Comprehensive) ──────────
    nature_panne = serializers.CharField(required=False, default='hardware')
    description_panne = serializers.CharField(allow_blank=True, required=False, default='')
    gravite = serializers.CharField(required=False, default='moyenne')
    actions_realisees = serializers.CharField(allow_blank=True, required=False, default='')
    pieces_rechange = serializers.ListField(child=serializers.DictField(), required=False, default=list)
    est_sous_garantie = serializers.BooleanField(required=False, default=False)
    duree_intervention = serializers.IntegerField(required=False, default=0)
    date_debut_intervention = serializers.DateTimeField(required=False, allow_null=True)
    date_fin_intervention = serializers.DateTimeField(required=False, allow_null=True)


# ── 8. Liste ALL rapports pour IT Manager ─────────────────────
class RapportITListSerializer(serializers.ModelSerializer):
    """
    Vue enrichie pour le Responsable IT — inclut le coût, la recommandation et l'alerte.
    """
    from django.db.models import Sum

    equipement_nom        = serializers.CharField(source='retour.equipment.nom', read_only=True)
    equipement_id         = serializers.IntegerField(source='retour.equipment.id', read_only=True)
    valeur_achat          = serializers.DecimalField(
        source='retour.equipment.valeur_achat',
        max_digits=10, decimal_places=2, read_only=True
    )
    etat_initial          = serializers.CharField(source='retour.etat', read_only=True)
    technicien_nom        = serializers.SerializerMethodField()
    total_cout_equipement = serializers.SerializerMethodField()
    seuil_alerte_pct      = serializers.SerializerMethodField()

    def get_technicien_nom(self, obj):
        if obj.technicien and obj.technicien.user:
            u = obj.technicien.user
            full = u.get_full_name()
            return full.strip() if full.strip() else u.email
        return "—"

    def get_total_cout_equipement(self, obj):
        from apps.catalog.models import Rapport
        from django.db.models import Sum
        eq = obj.retour.equipment
        total = Rapport.objects.filter(
            retour__equipment=eq
        ).aggregate(total=Sum('cout_intervention'))['total']
        return float(total or 0)

    def get_seuil_alerte_pct(self, obj):
        eq = obj.retour.equipment
        valeur = float(eq.valeur_achat or 0)
        if valeur == 0:
            return 0
        total = self.get_total_cout_equipement(obj)
        return round((total / valeur) * 100, 1)

    class Meta:
        model = Rapport
        fields = [
            'id', 'equipement_nom', 'equipement_id', 'valeur_achat',
            'etat_initial', 'statut', 'date_generation',
            'cout_intervention', 'recommandation_technicien', 'statut_apres_reparation',
            'diagnostic', 'technicien_nom',
            'total_cout_equipement', 'seuil_alerte_pct',
            'nature_panne', 'gravite', 'pieces_rechange',
            'est_sous_garantie', 'duree_intervention', 'actions_realisees',
        ]
