"""
Main entry point for CampusGuardian AI backend.

Features:
- FastAPI application
- Multi-camera lifecycle management (up to multiple simultaneous USB/integrated cameras)
- YOLOv8 person and appliance detection
- Independent MJPEG video streaming per camera
- Independent & aggregated WebSocket live updates
- Per-classroom energy calculations and alerts
- Dashboard, settings and analytics APIs
"""

import asyncio
import json
import logging
import time
from typing import Any, Dict, Optional, Set

import cv2
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response, StreamingResponse
from pydantic import BaseModel

from . import (
    alert_manager,
    appliance_status,
    camera,
    config,
    database,
    detection,
    energy_calculator,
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

connected_clients: Set[WebSocket] = set()


def _build_aggregated_payload() -> Dict[str, Any]:
    """Aggregate live telemetry across all configured camera sessions."""
    mgr = camera.CameraManager.get()
    sessions = mgr.list_sessions()

    total_occupancy = 0
    total_power_watts = 0.0
    total_energy_kwh = 0.0
    total_cost = 0.0
    total_wasted_kwh = 0.0
    total_wasted_cost = 0.0

    combined_appliances: Dict[str, Dict[str, Any]] = {}
    combined_per_appliance: Dict[str, Dict[str, Any]] = {}

    for s in sessions:
        if not s.get("connected"):
            continue
        total_occupancy += int(s.get("occupancy", 0))
        energy = s.get("energy") or {}
        total_power_watts += float(energy.get("total_power_watts", 0.0))
        total_energy_kwh += float(energy.get("energy_kwh", 0.0))
        total_cost += float(energy.get("cost", 0.0))
        total_wasted_kwh += float(energy.get("wasted_energy_kwh", 0.0))
        total_wasted_cost += float(energy.get("wasted_cost", 0.0))

        for name, info in (s.get("appliances") or {}).items():
            prev = combined_appliances.get(name)
            status = info.get("status", "OFF")
            if prev is None or status == "ON":
                combined_appliances[name] = {"status": status}

        for name, p_info in (energy.get("per_appliance") or {}).items():
            prev_p = combined_per_appliance.get(name)
            if prev_p is None:
                combined_per_appliance[name] = {
                    "power_watts": float(p_info.get("power_watts", 0.0)),
                    "status": p_info.get("status", "OFF"),
                    "energy_kwh": float(p_info.get("energy_kwh", 0.0)),
                    "wasted": bool(p_info.get("wasted", False)),
                }
            else:
                if p_info.get("status") == "ON":
                    prev_p["status"] = "ON"
                prev_p["energy_kwh"] += float(p_info.get("energy_kwh", 0.0))
                prev_p["wasted"] = prev_p["wasted"] or bool(p_info.get("wasted", False))

    return {
        "occupancy": total_occupancy,
        "appliances": combined_appliances,
        "energy": {
            "total_power_watts": round(total_power_watts, 2),
            "energy_kwh": round(total_energy_kwh, 5),
            "cost": round(total_cost, 2),
            "wasted_energy_kwh": round(total_wasted_kwh, 5),
            "wasted_cost": round(total_wasted_cost, 2),
            "per_appliance": combined_per_appliance,
        },
        "demo_mode": config.settings.DEMO_MODE,
        "cameras": sessions,
    }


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
    return JSONResponse(content=_build_aggregated_payload())


@app.get("/api/status")
async def get_status():
    return JSONResponse(content=_build_aggregated_payload())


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
        result = [
            {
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
            }
            for r in rows
        ]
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

        return JSONResponse(
            content={
                "total_energy_kwh": round(total_energy, 5),
                "total_wasted_kwh": round(total_wasted, 5),
                "total_cost": round(total_cost, 2),
                "total_wasted_cost": round(total_wasted_cost, 2),
            }
        )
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
# YOLO DETECTION
# -------------------------------------------------

def run_detection(frame):
    """Run YOLO person detection and appliance detection outside the event loop."""
    persons = detection.detect_people(frame)
    appliances = detection.detect_appliances(frame)
    return persons, appliances


def _encode_jpeg(frame) -> Optional[bytes]:
    ret_enc, buffer = cv2.imencode(".jpg", frame)
    if ret_enc:
        return buffer.tobytes()
    return None


# -------------------------------------------------
# WEBSOCKET BROADCAST HELPERS
# -------------------------------------------------

async def _broadcast_set(clients: Set[WebSocket], message: str):
    dead_clients = []
    for ws in list(clients):
        try:
            await ws.send_text(message)
        except Exception:
            dead_clients.append(ws)
    for ws in dead_clients:
        clients.discard(ws)


async def _broadcast(message: str):
    await _broadcast_set(connected_clients, message)


# -------------------------------------------------
# PER-CAMERA BACKGROUND LOOP
# -------------------------------------------------

async def _camera_loop(session: camera.CameraSession):
    frame_count = 0
    failed_reads = 0
    frame_skip = max(1, config.settings.FRAME_SKIP)

    logger.info(
        "Camera detection loop started for %s (%s, index=%s)",
        session.camera_id,
        session.classroom_name,
        session.camera_index,
    )

    try:
        while session.running.is_set():
            frame = await session.read()

            if frame is None:
                failed_reads += 1
                if failed_reads >= 50:
                    session.last_error = "Camera stopped responding after repeated failed reads"
                    logger.error(
                        "Camera %s stopped responding after repeated failed reads",
                        session.camera_id,
                    )
                    break
                await asyncio.sleep(0.05)
                continue

            failed_reads = 0
            frame_count += 1

            # Encode latest frame for smooth MJPEG streaming even on skipped detection frames
            jpg = await asyncio.to_thread(_encode_jpeg, frame)
            if jpg is not None:
                session.latest_frame = jpg

            if frame_count % frame_skip != 0:
                await asyncio.sleep(0.01)
                continue

            persons, appliances = await asyncio.to_thread(run_detection, frame)
            if not session.running.is_set():
                break

            statuses = appliance_status.classify(appliances, frame)

            # Actual elapsed seconds for independent energy calculation
            now_mono = time.monotonic()
            if session.last_calc_time is None:
                elapsed_seconds = 1.0
            else:
                elapsed_seconds = min(max(now_mono - session.last_calc_time, 0.05), 10.0)
            session.last_calc_time = now_mono

            energy = energy_calculator.calculate(
                statuses,
                persons,
                elapsed_seconds=elapsed_seconds,
            )

            session.total_energy_kwh += float(energy.get("energy_kwh", 0.0))
            session.total_wasted_kwh += float(energy.get("wasted_energy_kwh", 0.0))
            session.total_cost += float(energy.get("cost", 0.0))
            session.total_wasted_cost += float(energy.get("wasted_cost", 0.0))

            await alert_manager.process(
                statuses,
                persons,
                energy,
                camera_id=session.camera_id,
                classroom_name=session.classroom_name,
            )

            session_payload = {
                "camera_id": session.camera_id,
                "camera_index": session.camera_index,
                "classroom_name": session.classroom_name,
                "device_name": session.device_name,
                "connected": True,
                "occupancy": len(persons),
                "appliances": statuses,
                "energy": energy,
                "total_energy_kwh": round(session.total_energy_kwh, 5),
                "total_wasted_kwh": round(session.total_wasted_kwh, 5),
                "total_cost": round(session.total_cost, 2),
                "total_wasted_cost": round(session.total_wasted_cost, 2),
                "demo_mode": config.settings.DEMO_MODE,
            }
            session.latest_payload = session_payload

            # Broadcast to per-camera subscribers and global dashboard subscribers
            await _broadcast_set(session.ws_clients, json.dumps(session_payload))
            await _broadcast(json.dumps(_build_aggregated_payload()))

            await asyncio.sleep(0)

    except asyncio.CancelledError:
        logger.info("Camera loop cancelled for %s", session.camera_id)
        raise
    except Exception:
        logger.exception("Unexpected error in camera loop for %s", session.camera_id)
    finally:
        session.running.clear()
        try:
            await session.stop()
        except Exception:
            logger.exception("Failed to release camera %s after loop exit", session.camera_id)

        await _broadcast_set(session.ws_clients, json.dumps(session.to_summary()))
        await _broadcast(json.dumps(_build_aggregated_payload()))
        logger.info("Camera detection loop exited for %s", session.camera_id)


async def _connect_session(session: camera.CameraSession) -> Dict[str, Any]:
    async with session.control_lock:
        if session.task is not None and not session.task.done():
            return {
                "detail": "Camera already connected",
                "running": True,
                "camera": session.to_summary(),
            }

        try:
            started = await session.start()
        except Exception as e:
            logger.exception("Camera initialization failed for %s", session.camera_id)
            raise HTTPException(
                status_code=500,
                detail=f"Camera initialization failed: {str(e)}",
            )

        if not started and not session.running.is_set():
            raise HTTPException(
                status_code=503,
                detail=session.last_error
                or f"Unable to open camera index {session.camera_index}.",
            )

        session.task = asyncio.create_task(_camera_loop(session))
        logger.info("Camera %s connected", session.camera_id)
        await _broadcast(json.dumps(_build_aggregated_payload()))
        return {
            "detail": "Camera connected",
            "running": True,
            "camera": session.to_summary(),
        }


async def _disconnect_session(session: camera.CameraSession) -> Dict[str, Any]:
    async with session.control_lock:
        if not session.running.is_set() and session.cap is None:
            return {
                "detail": "Camera already disconnected",
                "running": False,
                "camera": session.to_summary(),
            }

        session.running.clear()

        if session.task is not None:
            try:
                await session.task
            except asyncio.CancelledError:
                pass
            except Exception:
                logger.exception("Error stopping camera task for %s", session.camera_id)
            finally:
                session.task = None

        await session.stop()
        await _broadcast_set(session.ws_clients, json.dumps(session.to_summary()))
        await _broadcast(json.dumps(_build_aggregated_payload()))
        logger.info("Camera %s disconnected and released", session.camera_id)
        return {
            "detail": "Camera disconnected",
            "running": False,
            "camera": session.to_summary(),
        }


# -------------------------------------------------
# MULTI-CAMERA MANAGEMENT ENDPOINTS
# -------------------------------------------------

class AddCameraRequest(BaseModel):
    camera_index: int
    classroom_name: str
    device_name: str = ""


@app.get("/api/cameras/discover")
async def discover_cameras():
    mgr = camera.CameraManager.get()
    devices = await mgr.discover_cameras()
    return {"cameras": devices}


@app.get("/api/cameras")
async def list_cameras():
    mgr = camera.CameraManager.get()
    return {"cameras": mgr.list_sessions()}


@app.post("/api/cameras")
async def add_camera(req: AddCameraRequest):
    mgr = camera.CameraManager.get()
    try:
        session = await mgr.add_camera(
            camera_index=req.camera_index,
            classroom_name=req.classroom_name,
            device_name=req.device_name,
            demo_mode=config.settings.DEMO_MODE,
        )
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e))

    await _broadcast(json.dumps(_build_aggregated_payload()))
    return {"detail": "Camera added", "camera": session.to_summary()}


@app.post("/api/cameras/{camera_id}/connect")
async def connect_camera(camera_id: str):
    mgr = camera.CameraManager.get()
    session = mgr.get_session(camera_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Camera not found")
    return await _connect_session(session)


@app.post("/api/cameras/{camera_id}/disconnect")
async def disconnect_camera(camera_id: str):
    mgr = camera.CameraManager.get()
    session = mgr.get_session(camera_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Camera not found")
    return await _disconnect_session(session)


@app.delete("/api/cameras/{camera_id}")
async def remove_camera(camera_id: str):
    mgr = camera.CameraManager.get()
    removed = await mgr.remove_camera(camera_id)
    if not removed:
        raise HTTPException(status_code=404, detail="Camera not found")
    await _broadcast(json.dumps(_build_aggregated_payload()))
    return {"detail": "Camera removed", "camera_id": camera_id}


@app.get("/api/cameras/{camera_id}/analytics")
async def get_camera_analytics(camera_id: str):
    mgr = camera.CameraManager.get()
    session = mgr.get_session(camera_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Camera not found")
    return JSONResponse(content=session.to_summary())


def _mjpeg_response(session: camera.CameraSession):
    if not session.running.is_set():
        return Response(status_code=204)

    async def frame_generator():
        try:
            while session.running.is_set():
                frame = session.latest_frame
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
            raise

    return StreamingResponse(
        frame_generator(),
        media_type="multipart/x-mixed-replace; boundary=frame",
    )


@app.get("/api/cameras/{camera_id}/video")
async def camera_video_stream(camera_id: str):
    mgr = camera.CameraManager.get()
    session = mgr.get_session(camera_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Camera not found")
    return _mjpeg_response(session)


# -------------------------------------------------
# LEGACY SINGLE-CAMERA COMPATIBILITY ENDPOINTS
# -------------------------------------------------

@app.post("/api/camera/start")
async def start_camera():
    mgr = camera.CameraManager.get()
    session = mgr.find_by_index(config.settings.CAMERA_INDEX)
    if session is None:
        if mgr.sessions:
            session = next(iter(mgr.sessions.values()))
        else:
            session = await mgr.add_camera(
                camera_index=config.settings.CAMERA_INDEX,
                classroom_name="Default Classroom",
                device_name=f"Camera {config.settings.CAMERA_INDEX}",
                demo_mode=config.settings.DEMO_MODE,
            )
    return await _connect_session(session)


@app.post("/api/camera/stop")
async def stop_camera():
    mgr = camera.CameraManager.get()
    if not mgr.sessions:
        return {"detail": "Camera already stopped", "running": False}
    for session in list(mgr.sessions.values()):
        if session.running.is_set() or session.cap is not None:
            await _disconnect_session(session)
    return {"detail": "Camera stopped", "running": False}


@app.get("/video")
async def video_stream():
    mgr = camera.CameraManager.get()
    for session in mgr.sessions.values():
        if session.running.is_set():
            return _mjpeg_response(session)
    return Response(status_code=204)


# -------------------------------------------------
# WEBSOCKET ENDPOINTS
# -------------------------------------------------

@app.websocket("/ws/updates")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    connected_clients.add(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        pass
    except Exception:
        logger.exception("WebSocket connection error")
    finally:
        connected_clients.discard(ws)


@app.websocket("/ws/cameras/{camera_id}")
async def camera_websocket_endpoint(ws: WebSocket, camera_id: str):
    mgr = camera.CameraManager.get()
    session = mgr.get_session(camera_id)
    if session is None:
        await ws.close(code=1008)
        return

    await ws.accept()
    session.ws_clients.add(ws)
    try:
        await ws.send_text(json.dumps(session.to_summary()))
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        pass
    except Exception:
        logger.exception("Camera WebSocket error for %s", camera_id)
    finally:
        session.ws_clients.discard(ws)


# -------------------------------------------------
# APPLICATION SHUTDOWN
# -------------------------------------------------

@app.on_event("shutdown")
async def shutdown_event():
    logger.info("Shutting down CampusGuardian AI backend")
    mgr = camera.CameraManager.get()
    for session in list(mgr.sessions.values()):
        await _disconnect_session(session)
    logger.info("Backend shutdown complete")
