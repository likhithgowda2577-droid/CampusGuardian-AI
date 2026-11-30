import cv2
import asyncio
from typing import Optional, Any
from . import config


class Camera:
    """Singleton asynchronous camera manager.
    Guarantees a single OpenCV VideoCapture instance, provides async start/stop/read.
    """
    _instance: Optional["Camera"] = None

    def __init__(self):
        self.cap: Optional[cv2.VideoCapture] = None
        self.running = asyncio.Event()
        self.lock = asyncio.Lock()

    @classmethod
    def get(cls) -> "Camera":
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    async def start(self) -> bool:
        """Start the camera if not already started.
        Returns True on first start, False if already running or failed.
        """
        async with self.lock:
            if self.cap and self.cap.isOpened():
                self.running.set()
                return False
            self.cap = cv2.VideoCapture(config.settings.CAMERA_INDEX)
            if not self.cap.isOpened():
                self.cap = None
                return False
            self.running.set()
            return True

    async def stop(self) -> bool:
        """Stop the camera and release resources.
        Returns True if stopped, False if it was not running.
        """
        async with self.lock:
            if not self.cap:
                self.running.clear()
                return False
            self.running.clear()
            # Release in thread to avoid blocking event loop
            await asyncio.to_thread(self.cap.release)
            self.cap = None
            return True

    async def read(self) -> Optional[Any]:
        """Read a frame if the camera is running. Returns the frame or None.
        The OpenCV read is executed in a thread to keep the FastAPI event loop responsive.
        """
        if self.cap and self.running.is_set():
            ret, frame = await asyncio.to_thread(self.cap.read)
            if ret:
                return frame
        return None
