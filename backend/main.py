"""
Main entry point for CampusGuardian AI backend.

Features:
- FastAPI application
- Camera lifecycle management
- YOLOv8 person and appliance detection
- MJPEG video streaming
- WebSocket live updates
- Energy calculations and alerts
- Dashboard, settings and analytics APIs
"""

import asyncio
import json
import logging

from typing import Dict, Set

import cv2

from fastapi import (
    FastAPI,
    WebSocket,
    WebSocketDisconnect,
    HTTPException,
)

from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse, Response
from pydantic import BaseModel

from . import (
    config,
    camera,
    detection,
    appliance_status,
    energy_calculator,
    alert_manager,
    database,
)


# -------------------------------------------------
# LOGGING
# -------------------------------------------------

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s - %(message)s",
)

logger = logging.getLogger(__name__)


# -------------------------------------------------
# FASTAPI APPLICATION
# -------------------------------------------------

app = FastAPI(title="CampusGuardian AI Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# -------------------------------------------------
# GLOBAL STATE
# -------------------------------------------------

latest_payload: Dict = {
    "occupancy": 0,
    "appliances": {},
    "energy": {},
    "demo_mode": config.settings.DEMO_MODE,
}

latest_frame: bytes | None = None

connected_clients: Set[WebSocket] = set()

camera_task: asyncio.Task | None = None

# Prevent simultaneous camera start/stop requests.
camera_control_lock = asyncio.Lock()


# -------------------------------------------------
# DATABASE STARTUP
# -------------------------------------------------

@app.on_event("startup")
async def startup_event():
    await database.init_db()
    logger.info("Database initialized")


# -------------------------------------------------
# HEALTH CHECK
# -------------------------------------------------

@app.get("/")
async def root():
    return {
        "application": "CampusGuardian AI",
        "status": "running",
    }


@app.get("/api/health")
async def health():
    return {"status": "ok"}


# -------------------------------------------------
# DASHBOARD
# -------------------------------------------------

@app.get("/api/dashboard")
async def get_dashboard():
    return JSONResponse(content=latest_payload)


@app.get("/api/status")
async def get_status():
    return JSONResponse(content=latest_payload)


# -------------------------------------------------
# ALERTS
# -------------------------------------------------

@app.get("/api/alerts")
async def get_alerts():

    db = database.SessionLocal()

    try:
        rows = (
            db.query(database.Alert)
            .order_by(database.Alert.timestamp.desc())
            .limit(100)
            .all()
        )

        result = []

        for r in rows:
            result.append({
                "id": r.id,
                "classroom": r.classroom,
                "appliance": r.appliance,
                "status": r.status,
                "occupancy": r.occupancy,
                "timestamp": r.timestamp.isoformat(),
                "duration_seconds": r.duration_seconds,
                "energy_wasted_kwh": r.energy_wasted_kwh,
                "cost": r.cost,
                "explanation": r.explanation,
            })

        return JSONResponse(content=result)

    finally:
        db.close()


# -------------------------------------------------
# ENERGY ANALYTICS
# -------------------------------------------------

@app.get("/api/energy")
async def get_energy():

    db = database.SessionLocal()

    try:
        rows = db.query(database.DetectionHistory).all()

        total_energy = 0.0
        total_wasted = 0.0
        total_cost = 0.0
        total_wasted_cost = 0.0

        for r in rows:

            if r.energy:

                total_energy += r.energy.get("energy_kwh", 0)
                total_wasted += r.energy.get("wasted_energy_kwh", 0)

                total_cost += r.energy.get("cost", 0)
                total_wasted_cost += r.energy.get("wasted_cost", 0)

        return JSONResponse(content={
            "total_energy_kwh": round(total_energy, 5),
            "total_wasted_kwh": round(total_wasted, 5),
            "total_cost": round(total_cost, 2),
            "total_wasted_cost": round(total_wasted_cost, 2),
        })

    finally:
        db.close()


# -------------------------------------------------
# SETTINGS
# -------------------------------------------------

class SettingsResponse(BaseModel):

    classroom_name: str = "Default Classroom"

    electricity_tariff: float = config.settings.ELECTRICITY_TARIFF

    power_light: float = config.settings.POWER_LIGHT

    power_fan: float = config.settings.POWER_FAN

    power_monitor: float = config.settings.POWER_MONITOR

    alert_delay: int = config.settings.ALERT_DELAY

    camera_index: int = config.settings.CAMERA_INDEX

    person_confidence: float = config.settings.PERSON_CONFIDENCE

    appliance_confidence: float = config.settings.APPLIANCE_CONFIDENCE


class SettingsUpdate(BaseModel):

    classroom_name: str | None = None

    electricity_tariff: float | None = None

    power_light: float | None = None

    power_fan: float | None = None

    power_monitor: float | None = None

    alert_delay: int | None = None

    camera_index: int | None = None

    person_confidence: float | None = None

    appliance_confidence: float | None = None


@app.get("/api/settings", response_model=SettingsResponse)
async def get_settings():

    return SettingsResponse()


@app.post("/api/settings")
async def update_settings(upd: SettingsUpdate):

    for field, value in upd.model_dump(exclude_unset=True).items():

        setattr(config.settings, field.upper(), value)

    return {"detail": "Settings updated"}


# -------------------------------------------------
# CAMERA FRAME READING
# -------------------------------------------------

async def read_camera_frame(cam):

    """
    Read a camera frame without blocking the FastAPI event loop.

    The camera lock prevents the capture from being released
    while a frame is being read.
    """

    async with cam.lock:

        if not cam.running.is_set():
            return None

        if cam.cap is None:
            return None

        cap = cam.cap

        ret, frame = await asyncio.to_thread(cap.read)

        if not ret:
            return None

        return frame


# -------------------------------------------------
# CAMERA START
# -------------------------------------------------

@app.post("/api/camera/start")
async def start_camera():

    global camera_task

    async with camera_control_lock:

        # Prevent duplicate background tasks.
        if camera_task is not None and not camera_task.done():

            return {
                "detail": "Camera already running",
                "running": True,
            }

        cam = camera.Camera.get()

        # Start camera.
        try:

            started = await cam.start()

        except Exception as e:

            logger.exception("Camera initialization failed")

            raise HTTPException(
                status_code=500,
                detail=f"Camera initialization failed: {str(e)}",
            )

        if not started:

            if cam.running.is_set():

                return {
                    "detail": "Camera already running",
                    "running": True,
                }

            raise HTTPException(
                status_code=503,
                detail="Unable to open camera. Check camera connection and index.",
            )

        # Start exactly one detection loop.
        camera_task = asyncio.create_task(_camera_loop())

        logger.info("Camera started successfully")

        return {
            "detail": "Camera started",
            "running": True,
        }


# -------------------------------------------------
# CAMERA STOP
# -------------------------------------------------

@app.post("/api/camera/stop")
async def stop_camera():

    global camera_task
    global latest_frame

    async with camera_control_lock:

        cam = camera.Camera.get()

        if not cam.running.is_set() and cam.cap is None:

            return {
                "detail": "Camera already stopped",
                "running": False,
            }

        # Signal the detection loop to stop.
        cam.running.clear()

        # Wait for the detection loop to finish before
        # releasing the camera resource.
        if camera_task is not None:

            try:

                await camera_task

            except asyncio.CancelledError:

                logger.info("Camera task cancelled")

            except Exception:

                logger.exception("Error while stopping camera task")

            finally:

                camera_task = None

        # Release the actual VideoCapture resource.
        await cam.stop()

        latest_frame = None

        logger.info("Camera stopped and resources released")

        return {
            "detail": "Camera stopped",
            "running": False,
        }


# -------------------------------------------------
# YOLO DETECTION
# -------------------------------------------------

def run_detection(frame):

    """
    Run YOLO detection outside the FastAPI event loop.
    """

    persons = detection.detect_people(frame)

    appliances = detection.detect_appliances(frame)

    return persons, appliances


# -------------------------------------------------
# BACKGROUND CAMERA LOOP
# -------------------------------------------------

async def _camera_loop():

    global latest_payload
    global latest_frame

    cam = camera.Camera.get()

    frame_count = 0
    failed_reads = 0

    frame_skip = max(1, config.settings.FRAME_SKIP)

    logger.info("Camera detection loop started")

    try:

        while cam.running.is_set():

            frame = await read_camera_frame(cam)

            # Handle failed camera reads.
            if frame is None:

                failed_reads += 1

                if failed_reads >= 50:

                    logger.error(
                        "Camera stopped responding after repeated failed reads"
                    )

                    break

                await asyncio.sleep(0.1)

                continue

            failed_reads = 0

            frame_count += 1

            # Process only selected frames.
            if frame_count % frame_skip != 0:

                continue

            # -----------------------------------------
            # YOLO DETECTION
            # -----------------------------------------

            persons, appliances = await asyncio.to_thread(
                run_detection,
                frame,
            )

            if not cam.running.is_set():
                break

            # -----------------------------------------
            # APPLIANCE STATUS
            # -----------------------------------------

            statuses = appliance_status.classify(
                appliances,
                frame,
            )

            # -----------------------------------------
            # ENERGY CALCULATION
            # -----------------------------------------

            energy = energy_calculator.calculate(
                statuses,
                persons,
            )

            # -----------------------------------------
            # ALERT PROCESSING
            # -----------------------------------------

            await alert_manager.process(
                statuses,
                persons,
                energy,
            )

            # -----------------------------------------
            # DASHBOARD PAYLOAD
            # -----------------------------------------

            payload = {
                "occupancy": len(persons),
                "appliances": statuses,
                "energy": energy,
                "demo_mode": config.settings.DEMO_MODE,
            }

            latest_payload = payload

            # -----------------------------------------
            # ENCODE FRAME FOR VIDEO STREAM
            # -----------------------------------------

            ret_enc, buffer = cv2.imencode(
                ".jpg",
                frame,
            )

            if ret_enc:

                latest_frame = buffer.tobytes()

            # -----------------------------------------
            # WEBSOCKET BROADCAST
            # -----------------------------------------

            await _broadcast(
                json.dumps(payload)
            )

            await asyncio.sleep(0)

    except asyncio.CancelledError:

        logger.info("Camera detection loop cancelled")

        raise

    except Exception:

        logger.exception("Unexpected error in camera detection loop")

    finally:

        # Release camera if the loop exits unexpectedly.
        cam.running.clear()

        try:

            await cam.stop()

        except Exception:

            logger.exception("Failed to release camera after loop exit")

        latest_frame = None

        logger.info("Camera detection loop exited")


# -------------------------------------------------
# MJPEG VIDEO STREAM
# -------------------------------------------------

@app.get("/video")
async def video_stream():

    cam = camera.Camera.get()

    # Do not create a stream if the camera is stopped.
    if not cam.running.is_set():

        return Response(
            status_code=204,
        )

    async def frame_generator():

        try:

            while cam.running.is_set():

                frame = latest_frame

                if frame is not None:

                    yield (
                        b"--frame\r\n"
                        b"Content-Type: image/jpeg\r\n"
                        b"Content-Length: "
                        + str(len(frame)).encode()
                        + b"\r\n\r\n"
                        + frame
                        + b"\r\n"
                    )

                await asyncio.sleep(0.05)

        except asyncio.CancelledError:

            logger.info("MJPEG client disconnected")

            raise

        finally:

            logger.info("MJPEG stream closed")

    return StreamingResponse(
        frame_generator(),
        media_type="multipart/x-mixed-replace; boundary=frame",
    )


# -------------------------------------------------
# WEBSOCKET BROADCAST
# -------------------------------------------------

async def _broadcast(message: str):

    dead_clients = []

    for ws in list(connected_clients):

        try:

            await ws.send_text(message)

        except Exception:

            dead_clients.append(ws)

    for ws in dead_clients:

        connected_clients.discard(ws)

        logger.info("Removed disconnected WebSocket client")


# -------------------------------------------------
# WEBSOCKET ENDPOINT
# -------------------------------------------------

@app.websocket("/ws/updates")
async def websocket_endpoint(ws: WebSocket):

    await ws.accept()

    connected_clients.add(ws)

    logger.info("WebSocket client connected")

    try:

        while True:

            await ws.receive_text()

    except WebSocketDisconnect:

        logger.info("WebSocket client disconnected")

    except Exception:

        logger.exception("WebSocket connection error")

    finally:

        connected_clients.discard(ws)


# -------------------------------------------------
# APPLICATION SHUTDOWN
# -------------------------------------------------

@app.on_event("shutdown")
async def shutdown_event():

    global camera_task
    global latest_frame

    logger.info("Shutting down CampusGuardian AI backend")

    cam = camera.Camera.get()

    cam.running.clear()

    if camera_task is not None:

        try:

            await camera_task

        except asyncio.CancelledError:

            pass

        except Exception:

            logger.exception("Error stopping camera task during shutdown")

        camera_task = None

    await cam.stop()

    latest_frame = None

    logger.info("Backend shutdown complete")