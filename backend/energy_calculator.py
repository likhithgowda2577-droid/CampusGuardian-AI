from . import config

def calculate(appliance_statuses: dict, persons: list, elapsed_seconds: float = 1.0) -> dict:
    """Calculate energy consumption and wastage based on current statuses and actual elapsed time.
    Returns a dict with:
        total_power_watts, operating_hours,
        energy_kwh, cost, wasted_energy_kwh, wasted_cost, per_appliance dict.
    """
    hours = max(0.0, float(elapsed_seconds)) / 3600.0

    power_map = {
        "Light": config.settings.POWER_LIGHT,
        "Fan": config.settings.POWER_FAN,
        "Monitor": config.settings.POWER_MONITOR,
    }
    per_appliance = {}
    total_power = 0.0
    wasted_power = 0.0
    for name, info in appliance_statuses.items():
        power = power_map.get(name, 0)
        status = info.get('status')
        on = status == 'ON'
        total_power += power if on else 0
        # wastage if room empty
        if not persons and on:
            wasted_power += power
        per_appliance[name] = {
            "power_watts": power,
            "status": status,
            "energy_kwh": (power * hours) / 1000 if on else 0,
            "wasted": not persons and on,
        }
    energy_kwh = total_power * hours / 1000
    cost = energy_kwh * config.settings.ELECTRICITY_TARIFF
    wasted_energy_kwh = wasted_power * hours / 1000
    wasted_cost = wasted_energy_kwh * config.settings.ELECTRICITY_TARIFF
    return {
        "total_power_watts": total_power,
        "energy_kwh": round(energy_kwh, 5),
        "cost": round(cost, 2),
        "wasted_energy_kwh": round(wasted_energy_kwh, 5),
        "wasted_cost": round(wasted_cost, 2),
        "per_appliance": per_appliance,
        "hours": round(hours, 5),
    }
