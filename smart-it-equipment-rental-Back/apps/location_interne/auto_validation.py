

from django.utils import timezone
from django.core.mail import send_mail
from django.conf import settings



from .models import EmployeeScore, LocationInterne, ValidationRule

from apps.scoring.models import UserScore



class AutoValidationResult:
    DECISION_AUTO_APPROVED = 'auto_approved'
    DECISION_MANUAL_REQUIRED = 'pending'
    DECISION_BLOCKED = 'blocked'

    def __init__(self, decision, reason, score=None, niveau=None, max_duration=None):
        self.decision = decision
        self.reason = reason
        self.score = score
        self.niveau = niveau
        self.max_duration = max_duration

    @property
    def is_auto_approved(self):
        return self.decision == self.DECISION_AUTO_APPROVED

    @property
    def is_blocked(self):
        return self.decision == self.DECISION_BLOCKED

    @property
    def requires_manual(self):
        return self.decision == self.DECISION_MANUAL_REQUIRED


class AutoValidationService:

    @staticmethod

    def get_employee_score(employee) -> EmployeeScore:
        score, _ = EmployeeScore.objects.get_or_create(
            employee=employee,
            defaults={
                'score_total': 70.0,
                'score_delais': 28.0,
                'score_restitution': 21.0,
                'score_frequence': 14.0,
                'score_communication': 7.0,
                'niveau': 'bon',

            }
        )
        return score

    @staticmethod
    def get_department(employee) -> str:
        # Adapter quand le modèle Employe sera disponible
        try:
            return employee.employe_profile.departement
        except Exception:
            return ''

    @staticmethod
    def check_problematic_history(employee) -> dict:
        try:
            score = employee.score
            recent_late = score.retards_1j + score.retards_3j_plus
            undeclared = score.degradations_non_declarees
        except Exception:
            recent_late = 0
            undeclared = 0

        rejected_count = LocationInterne.objects.filter(
            demandeur=employee, statut='rejected'

        ).count()

        has_problematic = rejected_count >= 5 or undeclared >= 1 or recent_late >= 3

        return {
            'has_problematic_history': has_problematic,
            'rejected_count': rejected_count,
            'recent_late_returns': recent_late,
            'undeclared_degradations': undeclared,
        }

    @classmethod
    def evaluate(cls, location_request: LocationInterne) -> AutoValidationResult:
        employee = location_request.demandeur
        duration = location_request.duration_days
        departement = cls.get_department(employee)

        # ✅ SOURCE DE VÉRITÉ : On privilégie le UserScore du module scoring
        try:
            from apps.scoring.models import UserScore
            user_score = UserScore.objects.get(utilisateur=employee)
            score = user_score.score_total
            niveau = {4: 'excellent', 3: 'bon', 2: 'moyen', 1: 'faible'}.get(user_score.niveau, 'faible')
        except UserScore.DoesNotExist:
            score_obj = cls.get_employee_score(employee)
            score = score_obj.score_total
            niveau = score_obj.niveau

        rule = ValidationRule.get_rule_for_department(departement)
        if rule:
            score_auto_min = rule.score_auto_approve_min
            score_blocked_max = rule.score_blocked_max
            duree_max_excellent = rule.duree_max_excellent
            duree_max_bon = rule.duree_max_bon
            duree_max_moyen = rule.duree_max_moyen
        else:
            score_auto_min = 70.0
            score_blocked_max = 50.0
            duree_max_excellent = 45
            duree_max_bon = 30
            duree_max_moyen = 21

        # Règle 1 : Score faible → Blocage
        if score < score_blocked_max:
            return AutoValidationResult(
                decision=AutoValidationResult.DECISION_BLOCKED,
                reason=f"Score insuffisant ({score:.0f}/100). Entretien avec le responsable IT requis.",
                score=score, niveau=niveau
            )

        # Règle 2 : Score moyen → Manuel
        if score < score_auto_min:
            return AutoValidationResult(
                decision=AutoValidationResult.DECISION_MANUAL_REQUIRED,
                reason=f"Score moyen ({score:.0f}/100). Validation manuelle requise.",
                score=score, niveau=niveau
            )

        # Règle 3 : Historique problématique → Manuel
        history = cls.check_problematic_history(employee)
        if history['has_problematic_history']:
            reasons = []
            if history['rejected_count'] >= 5:
                reasons.append(f"{history['rejected_count']} demandes rejetées")
            if history['undeclared_degradations'] >= 1:
                reasons.append(f"{history['undeclared_degradations']} dégradation(s) non déclarée(s)")
            if history['recent_late_returns'] >= 3:
                reasons.append(f"{history['recent_late_returns']} retards récents")
            return AutoValidationResult(
                decision=AutoValidationResult.DECISION_MANUAL_REQUIRED,
                reason=f"Historique problématique: {', '.join(reasons)}.",
                score=score, niveau=niveau
            )


        # Règle 4 : Durée max selon profil (UC-5.4)
        if hasattr(employee, 'employe_profile'):
            employee_type = employee.employe_profile.type_employe
            if employee_type == 'permanent':
                limit_duration = 30
                requires_manual_validation = False

            else: # temporaire

                limit_duration = 7
                requires_manual_validation = True
            profile_name = f"Employé {employee_type}"
        elif hasattr(employee, 'client_profile'):
            employee_type = 'externe'

            limit_duration = 15 # Selon score et historique

            requires_manual_validation = True
            profile_name = "Client Externe"
        else:
            employee_type = 'inconnu'
            limit_duration = 5
            requires_manual_validation = True
            profile_name = "Utilisateur Inconnu"

        if duration > limit_duration:
            return AutoValidationResult(
                decision=AutoValidationResult.DECISION_MANUAL_REQUIRED,
                reason=f"Durée ({duration}j) dépasse le maximum pour votre profil {profile_name} ({limit_duration}j).",
                score=score, niveau=niveau, max_duration=limit_duration
            )

        if requires_manual_validation:
            return AutoValidationResult(
                decision=AutoValidationResult.DECISION_MANUAL_REQUIRED,
                reason=f"Validation manuelle requise pour le profil {profile_name}.",
                score=score, niveau=niveau
            )

        # Règle 5 : Durée max selon niveau (Legacy/Score feedback)
        # Convertir niveau string en valeur numérique pour comparaison
        niveau_val = {
            'excellent': 4,
            'bon': 3,
            'moyen': 2,
            'faible': 1
        }.get(niveau, 1)

        if niveau_val >= 4: # excellent
            max_duration = duree_max_excellent
        elif niveau_val >= 3: # bon
            max_duration = duree_max_bon
        else:
            max_duration = duree_max_moyen

        if duration > max_duration:
            return AutoValidationResult(
                decision=AutoValidationResult.DECISION_MANUAL_REQUIRED,
                reason=f"Durée ({duration}j) dépasse le max autorisé ({max_duration}j).",
                score=score, niveau=niveau, max_duration=max_duration
            )

        # Règle 5 : Tout OK → Auto approuvé
        return AutoValidationResult(
            decision=AutoValidationResult.DECISION_AUTO_APPROVED,
            reason=f"Score {niveau} ({score:.0f}/100) — validation automatique.",
            score=score, niveau=niveau, max_duration=max_duration
        )

    @classmethod

    def process(cls, location_request: LocationInterne) -> AutoValidationResult:
        result = cls.evaluate(location_request)

        if result.is_auto_approved:
            location_request.statut = 'auto_approved'
            location_request.status = 'auto_approved'  # keep child table in sync
            location_request.processed_at = timezone.now()
            location_request.save(update_fields=['statut', 'status', 'processed_at'])
            cls._notify_employee_approved(location_request, result)

        elif result.is_blocked:
            location_request.statut = 'rejected'
            location_request.status = 'rejected'  # keep child table in sync
            location_request.commentaire_refus = result.reason
            location_request.processed_at = timezone.now()
            location_request.save(update_fields=['statut', 'status', 'commentaire_refus', 'processed_at'])
            cls._notify_employee_blocked(location_request, result)

        return result

    @staticmethod
    def _notify_employee_approved(location_request, result):
        try:
            send_mail(
                subject=f"[PFE] ✅ Demande #{location_request.id} approuvée automatiquement",
                message=f"""
Bonjour,

Votre demande de location a été approuvée automatiquement.

Équipement : {location_request.equipment.nom}

Période    : {location_request.start_date} → {location_request.end_date}
Durée      : {location_request.duration_days} jour(s)
Score      : {result.score:.0f}/100 ({result.niveau})

Cordialement, Le système PFE
                """.strip(),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[location_request.demandeur.email],

                fail_silently=True,
            )
        except Exception as e:
            print(f"[ERROR] Email approbation: {e}")

    @staticmethod
    def _notify_employee_blocked(location_request, result):
        try:
            send_mail(
                subject=f"[PFE] ❌ Demande #{location_request.id} — Score insuffisant",
                message=f"""
Bonjour,

Votre demande de location a été bloquée.

Équipement   : {location_request.equipment.nom}
Score actuel : {result.score:.0f}/100
Motif        : {result.reason}

Veuillez contacter votre responsable IT.

Cordialement, Le système PFE
                """.strip(),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[location_request.demandeur.email],

                fail_silently=True,
            )
        except Exception as e:
            print(f"[ERROR] Email blocage: {e}")
