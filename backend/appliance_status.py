import cv2
import numpy as np
from . import config

def _brightness(region: "np.ndarray") -> float:
    """Return average brightness (0-255) of a BGR region."""
    if region.size == 0:
        return 0.0
    gray = cv2.cvtColor(region, cv2.COLOR_BGR2GRAY)
    return float(np.mean(gray))

def classify(appliances: list, frame: "np.ndarray") -> dict:
    """Classify each detected appliance as ON/OFF.
    Returns dict mapping label to dict with bbox and status.
    Supports 'Light', 'Fan', 'Monitor' (case‑insensitive).
    """
    results = {}
    for det in appliances:
        label = det.get('label', '').lower()
        bbox = det.get('bbox')
        if not bbox:
            continue
        x1, y1, x2, y2 = bbox
        region = frame[y1:y2, x1:x2]
        if 'light' in label:
            bright = _brightness(region)
            status = 'ON' if bright >= config.settings.LIGHT_BRIGHTNESS_THRESHOLD else 'OFF'
            results['Light'] = {'bbox': bbox, 'status': status, 'brightness': bright}
        elif 'fan' in label:
            # Simple motion proxy: compute std dev of pixel intensity; higher means moving blades
            gray = cv2.cvtColor(region, cv2.COLOR_BGR2GRAY) if region.size else None
            std = float(np.std(gray)) if gray is not None else 0.0
            status = 'ON' if std >= config.settings.FAN_BRIGHTNESS_THRESHOLD else 'OFF'
            results['Fan'] = {'bbox': bbox, 'status': status, 'motion': std}
        elif 'monitor' in label:
            bright = _brightness(region)
            status = 'ON' if bright >= config.settings.MONITOR_BRIGHTNESS_THRESHOLD else 'OFF'
            results['Monitor'] = {'bbox': bbox, 'status': status, 'brightness': bright}
    return results
