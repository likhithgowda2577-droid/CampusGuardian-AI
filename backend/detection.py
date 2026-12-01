"""Detection utilities for CampusGuardian.

- Person detection using YOLOv8 pretrained model.
- Appliance detection using Roboflow API (optional)."""
import os
import json
import threading
import requests
import cv2
import numpy as np
from typing import List, Dict
from ultralytics import YOLO
from . import config

# Load YOLOv8 nano model once
_yolo_model = YOLO('yolov8n.pt')  # tiny model, fast enough for demo
_yolo_lock = threading.Lock()

def detect_people(frame: "np.ndarray") -> List[Dict]:
    """Run YOLOv8 person detection on a frame.
    Returns a list of dicts: {"bbox": [x1,y1,x2,y2], "conf": float}
    """
    with _yolo_lock:
        results = _yolo_model(frame, verbose=False)
    persons = []
    for r in results:
        for box in r.boxes:
            cls = int(box.cls)
            # class 0 in COCO is 'person'
            if cls == 0 and box.conf >= config.settings.PERSON_CONFIDENCE:
                x1, y1, x2, y2 = map(int, box.xyxy[0].tolist())
                persons.append({"bbox": [x1, y1, x2, y2], "conf": float(box.conf)})
    return persons

def _roboflow_predict(image_bytes: bytes) -> List[Dict]:
    """Call Roboflow API with image bytes. Returns list of detections.
    Expected response format follows Roboflow docs.
    """
    api_key = config.settings.ROBOFLOW_API_KEY
    model_id = config.settings.ROBOFLOW_MODEL_ID
    version = config.settings.ROBOFLOW_VERSION
    if not api_key or not model_id:
        return []
    url = f"https://detect.roboflow.com/{model_id}/{version}?api_key={api_key}&confidence={config.settings.APPLIANCE_CONFIDENCE}"
    try:
        resp = requests.post(url, files={"file": image_bytes})
        resp.raise_for_status()
        data = resp.json()
        detections = []
        for pred in data.get('predictions', []):
            detections.append({
                "label": pred.get('class'),
                "bbox": [int(pred['x'] - pred['width']/2), int(pred['y'] - pred['height']/2),
                         int(pred['x'] + pred['width']/2), int(pred['y'] + pred['height']/2)],
                "conf": pred.get('confidence', 0)
            })
        return detections
    except Exception as e:
        # Log but keep app alive
        print(f"Roboflow request failed: {e}")
        return []

def detect_appliances(frame: "np.ndarray") -> List[Dict]:
    """Detect appliances using Roboflow (if configured). Returns list of detections.
    Each detection dict contains "label" and "bbox".
    """
    if config.settings.DEMO_MODE:
        # Return demo appliances without bounding boxes (bbox set to full frame for simplicity)
        demo = []
        h, w, _ = frame.shape
        for label, cfg in config.settings.DEMO_APPLIANCES.items():
            if cfg.get('present'):
                demo.append({
                    "label": label,
                    "bbox": [0, 0, w, h],
                    "conf": 1.0,
                })
        return demo
    # Encode frame as JPEG
    ret, buf = cv2.imencode('.jpg', frame)
    if not ret:
        return []
    image_bytes = buf.tobytes()
    return _roboflow_predict(image_bytes)

