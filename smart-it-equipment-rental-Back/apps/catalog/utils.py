from datetime import timedelta

def prochain_creneau_libre(equip, start):
    current = start

    for _ in range(365):  # max 1 an
        next_day = current + timedelta(days=1)

        if equip.is_available_for_period(current, next_day):
            return current

        current += timedelta(days=1)

    return None