import datetime
from typing import Dict, List, Tuple

from . import database, config

# In-memory map: (camera_id, appliance) -> last seen ON timestamp
_last_on: Dict[Tuple[str, str], datetime.datetime] = {}


async def process(
    appliance_statuses: dict,
    persons: List[dict],
    energy: dict,
    camera_id: str = "default",
    classroom_name: str = "Default Classroom",
):
    """Check for energy wastage and create alerts independently per camera/classroom."""
    now = datetime.datetime.utcnow()
    empty = len(persons) == 0

    for name, info in appliance_statuses.items():
        key = (camera_id, name)
        status = info.get("status")
        if status == "ON":
            _last_on.setdefault(key, now)
        else:
            _last_on.pop(key, None)

    alerts_to_create = []
    if empty:
        for (cam_key, name), on_time in list(_last_on.items()):
            if cam_key != camera_id:
                continue
            elapsed = (now - on_time).total_seconds()
            if elapsed >= config.settings.ALERT_DELAY:
                explanation = (
                    f"Energy wastage detected in {classroom_name} because occupancy is 0 "
                    f"while the {name.lower()} is running."
                )
                alerts_to_create.append(
                    {
                        "classroom": classroom_name,
                        "appliance": name,
                        "status": "ON",
                        "occupancy": 0,
                        "timestamp": now,
                        "duration_seconds": int(elapsed),
                        "energy_wasted_kwh": energy.get("wasted_energy_kwh", 0),
                        "cost": energy.get("wasted_cost", 0),
                        "explanation": explanation,
                    }
                )
                _last_on.pop((cam_key, name), None)

    db = database.SessionLocal()
    try:
        for a in alerts_to_create:
            db_alert = database.Alert(
                classroom=a["classroom"],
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

        history = database.DetectionHistory(
            occupancy=len(persons),
            appliances=appliance_statuses,
            energy=energy,
        )
        db.add(history)
        db.commit()
    finally:
        db.close()
