# apps/scoring/signals.py
from django.db.models.signals import post_save
from django.dispatch import receiver

from django.db import transaction
from apps.catalog.models import RetourEquipement
from .services import SystemeScoringService
from .models import UserScore


@receiver(post_save, sender=UserScore)
def synchroniser_score_location_interne(sender, instance, **kwargs):
    """
    Synchronise le UserScore (gamification) vers EmployeeScore (auto-validation).
    SCRUM-32 : Évite que le score de validation reste à 70 alors que le score réel baisse.
    """
    try:
        from apps.location_interne.models import EmployeeScore
        
        # On récupère ou crée l'EmployeeScore correspondant
        score_interne, _ = EmployeeScore.objects.get_or_create(employee=instance.utilisateur)
        
        # On injecte les points
        score_interne.score_delais = instance.points_delais
        score_interne.score_restitution = instance.points_etat
        score_interne.score_frequence = instance.points_frequence
        score_interne.score_communication = instance.points_communication
        
        # ✅ FIX: Utiliser le score_total exact du UserScore pour éviter les décalages
        score_interne.score_total = instance.score_total
        
        # On synchronise aussi les compteurs
        score_interne.retours_a_temps = instance.retours_a_temps
        score_interne.retours_anticipes = instance.retours_anticipes
        score_interne.retards_1j = instance.retards_1j
        score_interne.retards_3j_plus = instance.retards_3j_plus
        score_interne.degradations_non_declarees = instance.degradations_non_declarees
        
        # Recalcul du niveau (string) basé sur le nouveau score_total
        score_interne.niveau = score_interne.calculate_niveau()
        score_interne.save()
        
        print(f"[SYNC] Score interne synchronisé pour {instance.utilisateur.email} : {score_interne.score_total}")
    except Exception as e:
        print(f"[ERROR] Sync Score: {e}")



@receiver(post_save, sender=RetourEquipement)
def declencher_calcul_score_apres_retour(sender, instance, created, **kwargs):

    if not created:
        return

    if not instance.valide_par or not instance.etat:
        return

    # ✅ FIX CRITIQUE : on_commit garantit que le calcul se fait
    # APRÈS le commit de la transaction atomique de ValiderRetourView.
    # Sans ça, instance.location relu depuis la BDD peut être incohérent,
    # et surtout le signal peut se déclencher plusieurs fois si la
    # transaction est rejouée.
    def calculer_score():
        # Recharger depuis la BDD APRÈS le commit — données propres garanties
        try:
            retour = RetourEquipement.objects.select_related(
                'location__demandeur'
            ).get(id=instance.id)
        except RetourEquipement.DoesNotExist:
            return

        location = retour.location
        utilisateur = location.demandeur

        date_retour_reelle = retour.date_retour.date()
        date_fin_prevue = location.end_date

        jours_retard = 0
        type_retour = 'a_temps'


        if date_retour_reelle < date_fin_prevue:
            type_retour = 'anticipe'
        elif date_retour_reelle > date_fin_prevue:
            type_retour = 'retard'
            jours_retard = (date_retour_reelle - date_fin_prevue).days


        print(f"[SCORE] retour#{retour.id} etat={retour.etat} "
              f"a_degradation={retour.a_degradation} "
              f"date_retour={date_retour_reelle} end_date={date_fin_prevue} "
              f"type={type_retour}")

        try:
            SystemeScoringService.mettre_a_jour_apres_retour(
                utilisateur=utilisateur,
                type_retour=type_retour,
                jours_retard=jours_retard,
                degradation_detectee=retour.a_degradation,
                communication_proactive=False,
                retour_id=retour.id,
            )
        except Exception:
            import traceback
            traceback.print_exc()

    # ✅ Exécuter SEULEMENT après que la transaction soit committée
    transaction.on_commit(calculer_score)

