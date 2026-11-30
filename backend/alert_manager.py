import asyncio
import datetime
from typing import Dict, List

from . import database, config

# In‑memory map: (appliance) -> last seen ON timestamp
_last_on: Dict[str, datetime.datetime] = {}

async def process(appliance_statuses: dict, persons: List[dict], energy: dict):
    """Check for energy wastage and create alerts.
    Called each frame after detections.
    """
    now = datetime.datetime.utcnow()
    empty = len(persons) == 0
    # Record ON timestamps
    for name, info in appliance_statuses.items():
        status = info.get('status')
        if status == 'ON':
            _last_on.setdefault(name, now)
        else:
            _last_on.pop(name, None)
    # Generate alerts for appliances that have been ON for longer than ALERT_DELAY while empty
    alerts_to_create = []
    if empty:
        for name, on_time in list(_last_on.items()):
            elapsed = (now - on_time).total_seconds()
            if elapsed >= config.settings.ALERT_DELAY:
                # Build explanation
                explanation = f"Energy wastage detected because the classroom has 0 occupants while the {name.lower()} is running."
                alerts_to_create.append(
                    {
                        "appliance": name,
                        "status": "ON",
                        "occupancy": 0,
                        "timestamp": now,
                        "duration_seconds": int(elapsed),
                        "energy_wasted_kwh": energy.get('wasted_energy_kwh', 0),
                        "cost": energy.get('wasted_cost', 0),
                        "explanation": explanation,
                    }
                )
                # Reset timer to avoid duplicate alerts until status changes
                _last_on.pop(name, None)
    # Persist alerts
    if alerts_to_create:
        db = database.SessionLocal()
        for a in alerts_to_create:
            db_alert = database.Alert(
                appliance=a["appliance"],
                status=a["status"],
                occupancy=a["occupancy"],
                timestamp=a["timestamp"],
                duration_seconds=a["duration_seconds"],
                energy_wasted_kwh=a["energy_wasted_kwh"],
                cost=a["cost"],
                explanation=a["explanation"],
            )
            db.add(db_alert)
        db.commit()
        db.close()
    # Also store detection history (optional)
    db = database.SessionLocal()
    history = database.DetectionHistory(
        occupancy=len(persons),
        appliances=appliance_statuses,
        energy=energy,
    )
    db.add(history)
    db.commit()
    db.close()
    # No return value
    return
