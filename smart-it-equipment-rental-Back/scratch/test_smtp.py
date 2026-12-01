"""
Test direct email sending to verify SMTP works.
Run with: python scratch/test_smtp.py
"""
import os, sys, django
# Fix Windows console encoding
sys.stdout.reconfigure(encoding='utf-8')

sys.path.insert(0, r'D:\pfe_____main\pfe_final\pfe-BackFinal')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils.html import strip_tags

print("=== Test SMTP Settings ===")
print(f"  EMAIL_HOST      : {settings.EMAIL_HOST}")
print(f"  EMAIL_PORT      : {settings.EMAIL_PORT}")
print(f"  EMAIL_HOST_USER : {settings.EMAIL_HOST_USER}")
print(f"  EMAIL_USE_TLS   : {settings.EMAIL_USE_TLS}")
print()

from apps.location_externe.models import LocationExterne

location = LocationExterne.objects.select_related('demandeur').prefetch_related(
    'location_equipements__equipement'
).filter(statut='PAYEE').first()

if not location:
    location = LocationExterne.objects.select_related('demandeur').prefetch_related(
        'location_equipements__equipement'
    ).first()

if not location:
    print("No location found in database.")
    sys.exit(1)

print(f"Testing with location #{location.id} - client: {location.demandeur.email}")

items = list(location.location_equipements.select_related('equipement').all())
facture = getattr(location, 'facture', None)

context = {
    'location': location,
    'user': location.demandeur,
    'items': items,
    'facture': facture,
    'remise_valeur': 0,
    'montant_ttc': location.montant_ttc,
    'montant_caution': location.montant_caution,
}

try:
    html_content = render_to_string('emails/paiement_confirmation.html', context)
    text_content = strip_tags(html_content)
    print("Template rendered OK")
except Exception as e:
    print(f"Template render error: {e}")
    sys.exit(1)

print(f"\nSending email to: {location.demandeur.email}")
print("Please wait...")

try:
    email = EmailMultiAlternatives(
        subject="[TEST] Confirmation paiement - ISOLUTIONS",
        body=text_content,
        from_email=settings.EMAIL_HOST_USER,
        to=[location.demandeur.email],
    )
    email.attach_alternative(html_content, "text/html")
    email.send()
    print(f"Email sent successfully to {location.demandeur.email}!")
    print("Check your inbox (and spam folder).")
except Exception as e:
    print(f"SMTP error: {e}")
    print()
    print("Possible causes:")
    print("  1. Gmail App Password expired or invalid")
    print("  2. 2FA not enabled on Gmail account (required for App Passwords)")
    print("  3. App Password not generated correctly in Google Account settings")
