import asyncio
import os
import subprocess
import time
import uuid
from typing import Any, Dict, List, Optional, Set

import cv2
from fastapi import WebSocket


def _query_windows_camera_names() -> List[str]:
    """Best-effort query of connected camera friendly names on Windows."""
    if os.name != "nt":
        return []
    try:
        cmd = [
            "powershell",
            "-NoProfile",
            "-Command",
            "Get-CimInstance Win32_PnPEntity | Where-Object { $_.PNPClass -in @('Camera','Image') -and $_.Status -eq 'OK' } | Select-Object -ExpandProperty Name",
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=4)
        if res.returncode == 0 and res.stdout.strip():
            return [line.strip() for line in res.stdout.splitlines() if line.strip()]
    except Exception:
        pass
    return []


def _open_capture(camera_index: int) -> Optional[cv2.VideoCapture]:
    """Open an OpenCV VideoCapture using DirectShow on Windows for multi-USB reliability."""
    if os.name == "nt":
        cap = cv2.VideoCapture(camera_index, cv2.CAP_DSHOW)
        if cap.isOpened():
            return cap
        cap.release()
    cap = cv2.VideoCapture(camera_index)
    if cap.isOpened():
        return cap
    cap.release()
    return None


def _probe_camera_index(index: int) -> bool:
    """Synchronously test whether a camera index can be opened and read."""
    cap = _open_capture(index)
    if cap is None:
        return False
    try:
        ret, _ = cap.read()
        return bool(ret)
    finally:
        cap.release()


class CameraSession:
    """Independent camera session with its own VideoCapture, task, frame, detection, and energy state."""

    def __init__(
        self,
        camera_id: str,
        camera_index: int,
        classroom_name: str,
        device_name: str = "",
        demo_mode: bool = True,
    ):
        self.camera_id = camera_id
        self.camera_index = camera_index
        self.classroom_name = classroom_name
        self.device_name = device_name or f"Camera {camera_index}"

        self.cap: Optional[cv2.VideoCapture] = None
        self.running = asyncio.Event()
        self.lock = asyncio.Lock()
        self.control_lock = asyncio.Lock()
        self.task: Optional[asyncio.Task] = None

        self.latest_frame: Optional[bytes] = None
        self.ws_clients: Set[WebSocket] = set()
        self.last_error: Optional[str] = None

        # Independent timing and cumulative energy state
        self.last_calc_time: Optional[float] = None
        self.total_energy_kwh: float = 0.0
        self.total_wasted_kwh: float = 0.0
        self.total_cost: float = 0.0
        self.total_wasted_cost: float = 0.0

        self.latest_payload: Dict[str, Any] = {
            "camera_id": self.camera_id,
            "camera_index": self.camera_index,
            "classroom_name": self.classroom_name,
            "device_name": self.device_name,
            "connected": False,
            "occupancy": 0,
            "appliances": {},
            "energy": {
                "total_power_watts": 0.0,
                "energy_kwh": 0.0,
                "cost": 0.0,
                "wasted_energy_kwh": 0.0,
                "wasted_cost": 0.0,
                "per_appliance": {},
                "hours": 0.0,
            },
            "total_energy_kwh": 0.0,
            "total_wasted_kwh": 0.0,
            "total_cost": 0.0,
            "total_wasted_cost": 0.0,
            "demo_mode": demo_mode,
        }

    async def start(self) -> bool:
        """Open VideoCapture for this session without blocking the event loop."""
        async with self.lock:
            if self.cap and self.cap.isOpened():
                self.running.set()
                self.latest_payload["connected"] = True
                return False

            cap = await asyncio.to_thread(_open_capture, self.camera_index)
            if cap is None:
                self.cap = None
                self.running.clear()
                self.latest_payload["connected"] = False
                self.last_error = f"Unable to open camera index {self.camera_index}"
                return False

            self.cap = cap
            self.last_error = None
            self.last_calc_time = time.monotonic()
            self.running.set()
            self.latest_payload["connected"] = True
            return True

    async def stop(self) -> bool:
        """Stop capture and release VideoCapture resources."""
        async with self.lock:
            self.running.clear()
            self.latest_payload["connected"] = False
            self.last_calc_time = None
            if not self.cap:
                self.latest_frame = None
                return False
            cap = self.cap
            self.cap = None
            await asyncio.to_thread(cap.release)
            self.latest_frame = None
            return True

    async def read(self) -> Optional[Any]:
        """Read a frame safely in a worker thread."""
        async with self.lock:
            if not self.running.is_set() or self.cap is None:
                return None
            ret, frame = await asyncio.to_thread(self.cap.read)
            if ret:
                return frame
            return None

    def to_summary(self) -> Dict[str, Any]:
        return {
            **self.latest_payload,
            "connected": self.running.is_set(),
            "last_error": self.last_error,
        }


class CameraManager:
    """Manages multiple simultaneous CameraSession instances."""

    _instance: Optional["CameraManager"] = None

    def __init__(self):
        self.sessions: Dict[str, CameraSession] = {}
        self.manager_lock = asyncio.Lock()

    @classmethod
    def get(cls) -> "CameraManager":
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def get_session(self, camera_id: str) -> Optional[CameraSession]:
        return self.sessions.get(camera_id)

    def find_by_index(self, camera_index: int) -> Optional[CameraSession]:
        for session in self.sessions.values():
            if session.camera_index == camera_index:
                return session
        return None

    def list_sessions(self) -> List[Dict[str, Any]]:
        return [s.to_summary() for s in self.sessions.values()]

    async def add_camera(
        self,
        camera_index: int,
        classroom_name: str,
        device_name: str = "",
        demo_mode: bool = True,
    ) -> CameraSession:
        async with self.manager_lock:
            existing = self.find_by_index(camera_index)
            if existing is not None:
                raise ValueError(
                    f"Camera index {camera_index} is already assigned to '{existing.classroom_name}'"
                )

            camera_id = f"cam-{camera_index}-{uuid.uuid4().hex[:6]}"
            session = CameraSession(
                camera_id=camera_id,
                camera_index=camera_index,
                classroom_name=classroom_name.strip() or f"Classroom {camera_index + 1}",
                device_name=device_name,
                demo_mode=demo_mode,
            )
            self.sessions[camera_id] = session
            return session

    async def remove_camera(self, camera_id: str) -> bool:
        session = self.sessions.get(camera_id)
        if session is None:
            return False

        async with session.control_lock:
            session.running.clear()
            if session.task is not None:
                try:
                    await session.task
                except asyncio.CancelledError:
                    pass
                finally:
                    session.task = None
            await session.stop()

        async with self.manager_lock:
            self.sessions.pop(camera_id, None)
        return True

    async def discover_cameras(self, max_index: int = 8) -> List[Dict[str, Any]]:
        """Discover available camera indexes without interrupting active sessions."""
        active_by_index = {
            s.camera_index: s
            for s in self.sessions.values()
            if s.running.is_set() or s.cap is not None
        }
        assigned_by_index = {s.camera_index: s for s in self.sessions.values()}

        wmi_names = await asyncio.to_thread(_query_windows_camera_names)
        discovered: List[Dict[str, Any]] = []
        name_cursor = 0

        for idx in range(max_index):
            if idx in active_by_index:
                session = active_by_index[idx]
                discovered.append(
                    {
                        "index": idx,
                        "name": session.device_name or f"Camera {idx}",
                        "available": True,
                        "assigned": True,
                        "assigned_to": session.classroom_name,
                        "camera_id": session.camera_id,
                    }
                )
                if name_cursor < len(wmi_names):
                    name_cursor += 1
                continue

            ok = await asyncio.to_thread(_probe_camera_index, idx)
            if ok:
                friendly = (
                    wmi_names[name_cursor]
                    if name_cursor < len(wmi_names)
                    else f"Camera Device {idx}"
                )
                name_cursor += 1
                assigned_session = assigned_by_index.get(idx)
                discovered.append(
                    {
                        "index": idx,
                        "name": f"{friendly} (Index {idx})",
                        "available": True,
                        "assigned": assigned_session is not None,
                        "assigned_to": assigned_session.classroom_name
                        if assigned_session
                        else None,
                        "camera_id": assigned_session.camera_id
                        if assigned_session
                        else None,
                    }
                )

        return discovered
