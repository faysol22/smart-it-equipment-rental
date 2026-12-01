

from rest_framework import serializers # Trigger restart

from .models import Categorie, Equipement, EquipementPhoto
class CategorieSerializer(serializers.ModelSerializer):
    class Meta:
        model = Categorie
        fields = '__all__'
class EquipementPhotoSerializer(serializers.ModelSerializer):
    image = serializers.ImageField(use_url=True) 
    class Meta:
        model = EquipementPhoto
        fields = ['id', 'image']
class EquipementSerializer(serializers.ModelSerializer):
    photos = EquipementPhotoSerializer(many=True, read_only=True)
    categorie = CategorieSerializer(read_only=True)
    categorie_id = serializers.PrimaryKeyRelatedField(
        queryset=Categorie.objects.all(),
        source='categorie',
        write_only=True,
        required=False,
        allow_null=True
    )


    user_active_location_id = serializers.SerializerMethodField()
    user_active_location_end_date = serializers.SerializerMethodField()
    total_rental_days = serializers.SerializerMethodField()
    total_rental_cycles = serializers.SerializerMethodField()
    health_score = serializers.SerializerMethodField()

    class Meta:
        model = Equipement
        fields = [
            'id', 'nom', 'description', 'marque', 'modele',
            'qrCode', 'prix', 'statut', 'visibilite',

            'valeurRemplacement', 'valeur_achat', 'dateAchat', 'derniereMaintenance',
            'compteurUtilisation', 'total_rental_days', 'total_rental_cycles',
            'health_score',
            'categorie', 'categorie_id',
            'ficheTechnique', 'ficheTechniqueFile', 'photos',
            'user_active_location_id', 'user_active_location_end_date',
        ]
    def get_qrCode(self, obj):
        request = self.context.get('request')
        if obj.qrCode:
            return request.build_absolute_uri(obj.qrCode.url)
        return None


    
    def get_user_active_location_id(self, obj):
        request = self.context.get('request')
        if not request or not hasattr(request, 'user') or not request.user.is_authenticated:
            return None

        # Admin and IT_MANAGER don't rent
        role_name = getattr(getattr(request.user, 'role', None), 'name', None)
        if role_name in ('admin', 'responsable_it'):
            return None

        # Import inside to avoid circular dependency
        from apps.location_interne.models import LocationInterne

        active_request = LocationInterne.objects.filter(
            demandeur=request.user,
            equipment=obj,
            statut__in=['approved', 'auto_approved', 'active'],
            is_prolonged=False
        ).first()

        return active_request.id if active_request else None

    def get_user_active_location_end_date(self, obj):
        request = self.context.get('request')
        if not request or not hasattr(request, 'user') or not request.user.is_authenticated:
            return None

        # Import inside to avoid circular dependency
        from apps.location_interne.models import LocationInterne

        active_request = LocationInterne.objects.filter(
            demandeur=request.user,
            equipment=obj,
            statut__in=['approved', 'auto_approved', 'active'],
            is_prolonged=False
        ).first()

        return active_request.date_fin if active_request else None

    def get_total_rental_days(self, obj):
        from apps.location_interne.models import LocationInterne
        from apps.location_externe.models import LocationExterneEquipement
        from datetime import date

        today = date.today()

        # Statuses where rental is STILL ongoing — use today as the end date
        active_statuses = ['active', 'ACTIVE', 'approved', 'auto_approved', 'VALIDEE', 'pending_return']
        # Statuses where rental is COMPLETED — use actual date_fin
        completed_statuses = ['PAYEE', 'returned', 'terminated', 'TERMINEE']

        total_days = 0

        # Internal Locations
        for loc in LocationInterne.objects.filter(
            equipment=obj,
            statut__in=active_statuses + completed_statuses
        ):
            d1 = loc.date_debut
            d2 = loc.date_fin
            if not d1:
                continue
            if loc.statut in active_statuses:
                # Real-time: count days elapsed so far
                total_days += max(0, (today - d1).days)
            elif d2:
                # Completed: use the actual rental duration
                total_days += max(0, (d2 - d1).days)

        # External Locations
        for rel in LocationExterneEquipement.objects.filter(
            equipement=obj,
            location__statut__in=active_statuses + completed_statuses
        ):
            loc = rel.location
            d1 = loc.date_debut
            d2 = loc.date_fin
            if not d1:
                continue
            if loc.statut in active_statuses:
                total_days += max(0, (today - d1).days)
            elif d2:
                total_days += max(0, (d2 - d1).days)

        return total_days

    def get_total_rental_cycles(self, obj):
        """Count completed rental sessions (internal + external) as a real usage cycle count."""
        from apps.location_interne.models import LocationInterne
        from apps.location_externe.models import LocationExterneEquipement

        completed_statuses = [
            'active', 'ACTIVE', 'pending_return', 'auto_approved', 'approved',
            'VALIDEE', 'PAYEE', 'returned', 'terminated', 'TERMINEE',
        ]

        internal_count = LocationInterne.objects.filter(
            equipment=obj,
            statut__in=completed_statuses
        ).count()

        external_count = LocationExterneEquipement.objects.filter(
            equipement=obj,
            location__statut__in=completed_statuses
        ).values('location').distinct().count()

        return internal_count + external_count

    def get_health_score(self, obj):
        """
        Score d'usure multi-facteurs (0–100). Plus le score est élevé, plus l'équipement est usé.

        Poids :
          - Âge          50 %  (5 ans → 100 %)
          - Jours loc.   20 %  (365 j → 100 %)
          - Maintenance  20 %  (6 mois sans entretien → 100 %)
          - Cycles       10 %  (20 cycles → 100 %)

        Badges : vert (<30) | orange (30–60) | rouge (>60)
        """
        from datetime import date
        today = date.today()

        # ── 1. Âge (50 %) — référence : 5 ans ─────────────────────────────────
        age_score = 0
        age_days  = 0
        if obj.dateAchat:
            age_days  = max(0, (today - obj.dateAchat).days)
            age_score = min(100, round((age_days / (5 * 365)) * 100))

        # ── 2. Jours de location (20 %) — référence : 365 j ──────────────────
        rental_days   = self.get_total_rental_days(obj)
        location_score = min(100, round((rental_days / 365) * 100))

        # ── 3. Maintenance (20 %) — référence : 6 mois sans entretien ─────────
        maintenance_score    = 0
        days_since_maint     = None
        if obj.derniereMaintenance:
            days_since_maint  = max(0, (today - obj.derniereMaintenance).days)
            maintenance_score = min(100, round((days_since_maint / 180) * 100))
        else:
            maintenance_score = 80  # jamais entretenu → mauvais signe

        # ── 4. Cycles / nouveauté (10 %) — référence : 20 cycles ─────────────
        rental_cycles  = self.get_total_rental_cycles(obj)
        nouveaute_score = min(100, round((rental_cycles / 20) * 100))

        # ── Score global ───────────────────────────────────────────────────────
        score = round(
            age_score       * 0.50 +
            location_score  * 0.20 +
            maintenance_score * 0.20 +
            nouveaute_score * 0.10
        )

        # ── Badge couleur ──────────────────────────────────────────────────────
        if score < 30:
            badge   = "vert"
            niveau  = "Excellent"
        elif score <= 60:
            badge   = "orange"
            niveau  = "Attention"
        else:
            badge   = "rouge"
            niveau  = "Critique"

        # ── Recommandations intelligentes multi-niveaux ────────────────────────
        recommendations = []

        # — Âge —
        years_old = round(age_days / 365, 1) if obj.dateAchat else None
        if age_score >= 90:
            recommendations.append({
                "type": "age",
                "priority": "haute",
                "icon": "🔴",
                "message": f"Équipement très ancien ({years_old} ans) — Planifier un remplacement immédiat.",
                "action": "Lancer un appel d'offres pour renouvellement",
            })
        elif age_score >= 60:
            recommendations.append({
                "type": "age",
                "priority": "moyenne",
                "icon": "🟡",
                "message": f"Équipement âgé ({years_old} ans) — Surveiller les défaillances.",
                "action": "Inclure dans le prochain budget de renouvellement",
            })
        elif age_score >= 40:
            recommendations.append({
                "type": "age",
                "priority": "basse",
                "icon": "🟢",
                "message": f"Âge modéré ({years_old} ans) — Continuer la surveillance normale.",
                "action": "Aucune action immédiate requise",
            })

        # — Maintenance —
        if days_since_maint is None:
            recommendations.append({
                "type": "maintenance",
                "priority": "haute",
                "icon": "🔴",
                "message": "Aucune maintenance enregistrée — Historique vierge détecté.",
                "action": "Planifier une inspection complète immédiatement",
            })
        elif days_since_maint > 365:
            recommendations.append({
                "type": "maintenance",
                "priority": "haute",
                "icon": "🔴",
                "message": f"Dernière maintenance il y a {days_since_maint} jours ({round(days_since_maint/30)} mois).",
                "action": "Maintenance corrective urgente requise",
            })
        elif days_since_maint > 180:
            recommendations.append({
                "type": "maintenance",
                "priority": "moyenne",
                "icon": "🟡",
                "message": f"Maintenance dépassée de {days_since_maint - 180} jours.",
                "action": "Planifier une maintenance préventive dans les 30 jours",
            })
        elif days_since_maint <= 30:
            recommendations.append({
                "type": "maintenance",
                "priority": "basse",
                "icon": "🟢",
                "message": f"Maintenance récente il y a {days_since_maint} jours.",
                "action": "Prochaine maintenance dans ~{} jours".format(max(0, 180 - days_since_maint)),
            })

        # — Utilisation intensive —
        if rental_days > 500:
            recommendations.append({
                "type": "utilisation",
                "priority": "haute",
                "icon": "🔴",
                "message": f"Usage intensif : {rental_days} jours de location cumulés.",
                "action": "Évaluer l'état physique complet et envisager un reconditionnement",
            })
        elif rental_days > 300:
            recommendations.append({
                "type": "utilisation",
                "priority": "moyenne",
                "icon": "🟡",
                "message": f"Usage élevé : {rental_days} jours de location — Surveiller l'usure.",
                "action": "Inspection visuelle recommandée au prochain retour",
            })

        # — Cycles —
        if rental_cycles > 30:
            recommendations.append({
                "type": "cycles",
                "priority": "moyenne",
                "icon": "🟡",
                "message": f"{rental_cycles} cycles de location — Risque élevé sur connecteurs et pièces mobiles.",
                "action": "Vérifier câbles, ports USB, charnières et batterie",
            })

        # — Recommandation globale si aucun problème —
        if not recommendations:
            recommendations.append({
                "type": "global",
                "priority": "basse",
                "icon": "✅",
                "message": "Équipement en excellent état — Aucun problème détecté.",
                "action": "Continuer la maintenance préventive planifiée",
            })

        # Recommandation principale (la plus prioritaire)
        priority_order = {"haute": 0, "moyenne": 1, "basse": 2}
        sorted_recs = sorted(recommendations, key=lambda r: priority_order.get(r["priority"], 99))
        main_recommendation = sorted_recs[0]["message"] if sorted_recs else "—"

        return {
            "score":             score,
            "niveau":            niveau,
            "badge":             badge,
            # Détails par facteur
            "age_score":         age_score,
            "location_score":    location_score,
            "maintenance_score": maintenance_score,
            "nouveaute_score":   nouveaute_score,
            # Données brutes utiles pour l'UI
            "age_jours":         age_days,
            "rental_days":       rental_days,
            "rental_cycles":     rental_cycles,
            "days_since_maint":  days_since_maint,
            # Recommandations
            "recommendation":    main_recommendation,
            "recommendations":   sorted_recs,
            "urgence":           sorted_recs[0]["priority"] if sorted_recs else "basse",
        }

class RecommendationItemSerializer(serializers.Serializer):
    equipment_id   = serializers.IntegerField()
    name           = serializers.CharField()
    category       = serializers.CharField()
    brand          = serializers.CharField()
    price_per_day  = serializers.FloatField()
    main_image_url = serializers.CharField(allow_blank=True)
    score          = serializers.FloatField()


    explanation    = serializers.CharField(allow_blank=True, required=False)


    source         = serializers.CharField()

class RecommendationsResponseSerializer(serializers.Serializer):
    recommendations = RecommendationItemSerializer(many=True)
    count           = serializers.IntegerField()


    source          = serializers.CharField()   # "cache" | "computed"
    user_has_history = serializers.BooleanField()

