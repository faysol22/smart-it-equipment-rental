"""
Management command: backfill_compteur_utilisation
Backfills the compteurUtilisation field on Equipement
based on the actual number of validated returns in the DB.
Run with: python manage.py backfill_compteur_utilisation
"""
from django.core.management.base import BaseCommand
from django.db.models import Count

from apps.catalog.models import Equipement, RetourEquipement


class Command(BaseCommand):
    help = "Backfill compteurUtilisation from RetourEquipement history"

    def handle(self, *args, **options):
        # Count validated returns per equipment
        return_counts = (
            RetourEquipement.objects
            .values('equipment')
            .annotate(total=Count('id'))
        )

        updated = 0
        for row in return_counts:
            eq_id = row['equipment']
            total = row['total']
            try:
                eq = Equipement.objects.get(pk=eq_id)
                if eq.compteurUtilisation != total:
                    eq.compteurUtilisation = total
                    eq.save(update_fields=['compteurUtilisation'])
                    self.stdout.write(
                        self.style.SUCCESS(
                            f"  {eq.nom[:40]}: compteur → {total}"
                        )
                    )
                    updated += 1
                else:
                    self.stdout.write(f"  {eq.nom[:40]}: already {total} (no change)")
            except Equipement.DoesNotExist:
                self.stdout.write(
                    self.style.WARNING(f"  Equipment id={eq_id} not found, skipping")
                )

        # Zero-out equipment that have no returns at all
        all_eq_with_returns = {row['equipment'] for row in return_counts}
        no_return_eq = Equipement.objects.exclude(pk__in=all_eq_with_returns).filter(
            compteurUtilisation__gt=0
        )
        for eq in no_return_eq:
            eq.compteurUtilisation = 0
            eq.save(update_fields=['compteurUtilisation'])

        self.stdout.write(
            self.style.SUCCESS(
                f"\nDone! Updated {updated} equipment(s). "
                f"Reset {no_return_eq.count()} with no return history."
            )
        )
