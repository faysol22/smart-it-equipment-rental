import os
import sys
import django

sys.path.append(os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.users.models import User
from apps.location_interne.models import EmployeeScore, LocationInterne, ValidationRule
from apps.location_interne.auto_validation import AutoValidationService

email = "yessinejl135@gmail.com"
try:
    user = User.objects.get(email=email)
    print(f"User found: {user.id} - {user.email}")
    
    # Check EmployeeScore
    try:
        emp_score = EmployeeScore.objects.get(employee=user)
        print(f"EmployeeScore: {emp_score.score_total} (Niveau: {emp_score.niveau})")
    except EmployeeScore.DoesNotExist:
        print("EmployeeScore: NOT FOUND")

    # Check UserScore (from scoring app)
    from apps.scoring.models import UserScore
    try:
        user_score = UserScore.objects.get(utilisateur=user)
        print(f"UserScore: {user_score.score_total} (Niveau: {user_score.niveau})")
    except UserScore.DoesNotExist:
        print("UserScore: NOT FOUND")

    # Check department
    dept = AutoValidationService.get_department(user)
    print(f"Department: '{dept}'")

    # Check ValidationRules
    rules = ValidationRule.objects.filter(is_active=True)
    print(f"Active Rules count: {rules.count()}")
    for r in rules:
        print(f" - Rule: Dept='{r.departement}', MinAuto={r.score_auto_approve_min}, MaxBlocked={r.score_blocked_max}")

    # Check latest location request
    latest_request = LocationInterne.objects.filter(demandeur=user).order_by('-created_at').first()
    if latest_request:
        print(f"Latest Request #{latest_request.id}: Status='{latest_request.statut}', AutoVal={latest_request.validation_auto}")
        # Evaluate it now
        result = AutoValidationService.evaluate(latest_request)
        print(f"Evaluation now: decision='{result.decision}', reason='{result.reason}'")
    else:
        print("No location requests found for this user.")

except User.DoesNotExist:
    print(f"User {email} NOT FOUND")
