from django.db import migrations, models
import django.db.models.deletion

class Migration(migrations.Migration):

    dependencies = [
        ('catalog', '0001_initial'),
        ('location_interne', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='retourequipement',
            name='location',
            field=models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='retours', to='location_interne.location'),
        ),
    ]
