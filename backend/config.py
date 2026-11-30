import os
from dotenv import load_dotenv

load_dotenv()

class Settings:
    # Server
    HOST: str = os.getenv('HOST', '0.0.0.0')
    PORT: int = int(os.getenv('PORT', '8000'))

    # Camera
    CAMERA_INDEX: int = int(os.getenv('CAMERA_INDEX', '0'))
    FRAME_SKIP: int = int(os.getenv('FRAME_SKIP', '5'))  # process every n-th frame

    # Detection thresholds
    PERSON_CONFIDENCE: float = float(os.getenv('PERSON_CONFIDENCE', '0.5'))
    APPLIANCE_CONFIDENCE: float = float(os.getenv('APPLIANCE_CONFIDENCE', '0.5'))

    # Roboflow configuration (optional)
    ROBOFLOW_API_KEY: str = os.getenv('ROBOFLOW_API_KEY', '')
    ROBOFLOW_MODEL_ID: str = os.getenv('ROBOFLOW_MODEL_ID', '')
    ROBOFLOW_VERSION: str = os.getenv('ROBOFLOW_VERSION', '1')

    # Power ratings (Watts)
    POWER_LIGHT: float = float(os.getenv('POWER_LIGHT', '40'))
    POWER_FAN: float = float(os.getenv('POWER_FAN', '75'))
    POWER_MONITOR: float = float(os.getenv('POWER_MONITOR', '100'))

    # Tariff (currency per kWh)
    ELECTRICITY_TARIFF: float = float(os.getenv('ELECTRICITY_TARIFF', '5'))

    # Alert delay (seconds)
    ALERT_DELAY: int = int(os.getenv('ALERT_DELAY', '60'))

    # Brightness thresholds for on/off detection (used only for real detections)
    LIGHT_BRIGHTNESS_THRESHOLD: int = int(os.getenv('LIGHT_BRIGHTNESS_THRESHOLD', '150'))
    FAN_BRIGHTNESS_THRESHOLD: int = int(os.getenv('FAN_BRIGHTNESS_THRESHOLD', '30'))
    MONITOR_BRIGHTNESS_THRESHOLD: int = int(os.getenv('MONITOR_BRIGHTNESS_THRESHOLD', '120'))

    # Demo mode flag – true when Roboflow credentials are missing
    @property
    def DEMO_MODE(self) -> bool:
        return not (self.ROBOFLOW_API_KEY and self.ROBOFLOW_MODEL_ID)

    # Default demo appliances (presence & status) – can be overridden via an API endpoint later
    DEMO_APPLIANCES: dict = {
        "Light": {"present": True, "status": "OFF"},
        "Fan": {"present": True, "status": "OFF"},
        "Monitor": {"present": True, "status": "OFF"},
    }

settings = Settings()
