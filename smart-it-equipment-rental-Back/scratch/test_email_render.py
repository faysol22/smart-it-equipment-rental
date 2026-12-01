import os
import django
import sys

# Setup Django environment
sys.path.append(r'D:\pfe_____main\pfe_final\pfe-BackFinal')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.location_externe.models import LocationExterne
from django.template.loader import render_to_string
from django.utils.html import strip_tags

def test_email_rendering():
    # Get the latest location or a dummy one
    location = LocationExterne.objects.prefetch_related('location_equipements__equipement').first()
    if not location:
        print("No location found to test.")
        return

    items = location.location_equipements.all()
    facture = getattr(location, 'facture', None)
    
    remise_valeur = 0
    if location.remise_appliquee > 0:
        montant_base = sum(item.sous_total for item in items)
        remise_valeur = (montant_base * location.remise_appliquee / 100).quantize(location.montant_ht)

    context = {
        'location': location,
        'user': location.demandeur,
        'items': items,
        'facture': facture,
        'remise_valeur': remise_valeur,
    }

    try:
        html_content = render_to_string('emails/paiement_confirmation.html', context)
        print("Template rendered successfully!")
        # Save to a file for manual inspection if needed
        with open('rendered_email_test.html', 'w', encoding='utf-8') as f:
            f.write(html_content)
        print("Rendered content saved to rendered_email_test.html")
    except Exception as e:
        print(f"Error rendering template: {e}")

if __name__ == "__main__":
    test_email_rendering()
