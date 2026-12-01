# apps/scoring/serializers.py
from rest_framework import serializers
from .models import UserScore, HistoriqueScore, Badge, BadgeUtilisateur, AbusUtilisateur

class HistoriqueScoreSerializer(serializers.ModelSerializer):
    date = serializers.DateField(source='date_enregistrement')
    score_total = serializers.FloatField(source='valeur_score')
    class Meta:
        model = HistoriqueScore
        fields = ['date', 'score_total']

class BadgeSerializer(serializers.ModelSerializer):
    nom_display = serializers.CharField(source='get_nom_display', read_only=True)

    type = serializers.CharField(source='nom', read_only=True) # Alias pour le frontend

    class Meta:
        model = Badge
        fields = ['id', 'nom', 'nom_display', 'type', 'icone', 'description', 'conditions']


class ScoreUtilisateurSerializer(serializers.ModelSerializer):
    historique = HistoriqueScoreSerializer(many=True, read_only=True)
    badges = serializers.SerializerMethodField()
    niveau_nom = serializers.SerializerMethodField()

    class Meta:
        model = UserScore
        fields = [
            'score_total', 'points_delais', 'points_etat', 
            'points_frequence', 'points_communication', 
            'retours_a_temps', 'retours_anticipes',
            'retards_1j', 'retards_3j_plus', 'degradations_non_declarees',
            'niveau', 'niveau_nom', 'historique', 'badges',
            'date_mise_a_jour'
        ]

    # serializers.py
    def get_badges(self, obj):
        user_badges = BadgeUtilisateur.objects.filter(utilisateur=obj.utilisateur)
        result = []
        for ub in user_badges:
            result.append({
                'id': ub.badge.id,
                'nom': ub.badge.get_nom_display(),
                'type': ub.badge.nom,
                'icone': ub.badge.icone,
                'description': ub.badge.description,
                'conditions': ub.badge.conditions,
                'est_obtenu': True,
                'date_obtention': ub.date_obtention,
            })
        return result


    def get_niveau_nom(self, obj):
        mapping = {1: "Débutant", 2: "Apprenti", 3: "Confirmé", 4: "Expert"}
        return mapping.get(obj.niveau, "Inconnu")

class AbusUtilisateurSerializer(serializers.ModelSerializer):
    type_display = serializers.CharField(source='get_type_abus_display', read_only=True)

    type = serializers.CharField(source='type_abus', read_only=True) # Alias pour le frontend

    utilisateur_email = serializers.EmailField(source='utilisateur.email', read_only=True)
    utilisateur_nom = serializers.SerializerMethodField()

    class Meta:
        model = AbusUtilisateur
        fields = [

            'id', 'utilisateur_email', 'utilisateur_nom', 'type_abus', 'type',

            'type_display', 'raison', 'date_debut', 'date_fin', 
            'est_actif', 'est_en_cours', 'commentaire_contestation'
        ]

    def get_utilisateur_nom(self, obj):
        user = obj.utilisateur
        return user.get_full_name() or user.email
