"""
Try-on API routes — REST endpoints and WebSocket handler.
"""

import asyncio
import json
import logging
import time
from typing import Optional

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.responses import JSONResponse, FileResponse
import os
import sys

logger = logging.getLogger(__name__)

router = APIRouter()

# ─── Module-level references (set by main.py on startup) ──────────────────────
_tryon_service = None
_garment_thumbnail_dir = None


def set_tryon_service(service):
    """Called by main.py to inject the TryOnModelService instance."""
    global _tryon_service
    _tryon_service = service


def set_thumbnail_dir(path: str):
    """Called by main.py to set the garment thumbnail directory."""
    global _garment_thumbnail_dir
    _garment_thumbnail_dir = path


# ─── REST Endpoints ───────────────────────────────────────────────────────────


@router.get("/api/health")
async def health_check():
    """Health check endpoint."""
    return {
        "status": "ok",
        "model_ready": _tryon_service.is_ready if _tryon_service else False,
        "current_garment": (
            _tryon_service.current_garment if _tryon_service else None
        ),
    }


@router.get("/api/garments")
async def list_garments():
    """List all available garments with metadata."""
    if _tryon_service is None:
        raise HTTPException(status_code=503, detail="Service not initialized")

    garments = _tryon_service.get_garment_list()
    return {"garments": garments}


@router.post("/api/garments/select")
async def select_garment(payload: dict):
    """
    Switch the active garment model.
    Body: { "garment_id": "lab_03" }
    """
    if _tryon_service is None:
        raise HTTPException(status_code=503, detail="Service not initialized")

    garment_id = payload.get("garment_id")
    if not garment_id:
        raise HTTPException(status_code=400, detail="garment_id is required")

    # Run the blocking model swap in a thread pool
    loop = asyncio.get_event_loop()
    success = await loop.run_in_executor(
        None, _tryon_service.switch_garment, garment_id
    )

    if not success:
        raise HTTPException(
            status_code=404, detail=f"Garment '{garment_id}' not found"
        )

    return {"status": "ok", "active_garment": garment_id}


@router.post("/api/garments/deselect")
async def deselect_garment():
    """Deselect the current garment (show raw webcam feed)."""
    if _tryon_service is None:
        raise HTTPException(status_code=503, detail="Service not initialized")

    # Switch to -1 (no garment) — use the set_target_garment with -1
    _tryon_service._current_garment_id = None
    if _tryon_service._frame_processor is not None:
        _tryon_service._frame_processor.set_target_garment(-1)

    return {"status": "ok", "active_garment": None}


@router.get("/api/garments/{garment_id}/thumbnail")
async def get_thumbnail(garment_id: str):
    """Serve garment thumbnail image."""
    if _garment_thumbnail_dir is None:
        raise HTTPException(status_code=503, detail="Thumbnails not configured")

    # Find the garment config
    if _tryon_service is None:
        raise HTTPException(status_code=503, detail="Service not initialized")

    garment = None
    for g in _tryon_service._garment_configs:
        if g["id"] == garment_id:
            garment = g
            break

    if garment is None:
        raise HTTPException(status_code=404, detail="Garment not found")

    thumb_path = os.path.join(_garment_thumbnail_dir, garment.get("thumbnail", ""))
    if not os.path.exists(thumb_path):
        raise HTTPException(status_code=404, detail="Thumbnail not found")

    return FileResponse(thumb_path, media_type="image/jpeg")


# ─── WebSocket Endpoint ───────────────────────────────────────────────────────


@router.websocket("/ws/tryon")
async def websocket_tryon(websocket: WebSocket):
    """
    Real-time try-on WebSocket.

    Protocol:
    - Client sends: base64-encoded JPEG frame
    - Server responds: JSON { "frame": "<base64 JPEG>", "fps": <float> }
    """
    await websocket.accept()
    logger.info("WebSocket client connected")

    # Import here to avoid circular deps
    from app.utils import base64_to_cv2, cv2_to_base64, preprocess_frame

    frame_count = 0
    fps_start = time.time()
    current_fps = 0.0

    try:
        while True:
            # Receive frame from client
            data = await websocket.receive_text()

            try:
                message = json.loads(data)
                frame_b64 = message.get("frame", data)
            except json.JSONDecodeError:
                frame_b64 = data

            # Decode and preprocess
            frame = base64_to_cv2(frame_b64)
            if frame is None:
                continue

            frame = preprocess_frame(frame, max_height=1024, flip=False)

            # Process through try-on pipeline (blocking — run in executor)
            if _tryon_service is not None and _tryon_service.is_ready:
                loop = asyncio.get_event_loop()
                processed = await loop.run_in_executor(
                    None, _tryon_service.process_frame, frame
                )
            else:
                processed = frame

            # Encode result
            result_b64 = cv2_to_base64(processed, quality=75)

            # Calculate FPS
            frame_count += 1
            elapsed = time.time() - fps_start
            if elapsed >= 1.0:
                current_fps = frame_count / elapsed
                frame_count = 0
                fps_start = time.time()

            # Send back
            await websocket.send_text(
                json.dumps(
                    {
                        "frame": f"data:image/jpeg;base64,{result_b64}",
                        "fps": round(current_fps, 1),
                    }
                )
            )

    except WebSocketDisconnect:
        logger.info("WebSocket client disconnected")
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        await websocket.close(code=1011, reason=str(e))
