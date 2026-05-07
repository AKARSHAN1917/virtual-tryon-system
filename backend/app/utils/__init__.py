"""
Image utility functions for base64 ↔ OpenCV frame conversion,
preprocessing, and JPEG encoding.
"""

import base64
import cv2
import numpy as np
from typing import Optional, Tuple


def base64_to_cv2(base64_str: str) -> np.ndarray:
    """Decode a base64-encoded image string to an OpenCV BGR frame."""
    # Strip data URI prefix if present (e.g. "data:image/jpeg;base64,...")
    if "," in base64_str:
        base64_str = base64_str.split(",", 1)[1]

    img_bytes = base64.b64decode(base64_str)
    np_arr = np.frombuffer(img_bytes, dtype=np.uint8)
    frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
    return frame


def cv2_to_base64(frame: np.ndarray, quality: int = 80) -> str:
    """Encode an OpenCV BGR frame to a base64 JPEG string."""
    encode_params = [cv2.IMWRITE_JPEG_QUALITY, quality]
    _, buffer = cv2.imencode(".jpg", frame, encode_params)
    return base64.b64encode(buffer).decode("utf-8")


def preprocess_frame(
    frame: np.ndarray,
    max_height: int = 1024,
    flip: bool = True,
) -> np.ndarray:
    """
    Preprocess a raw webcam frame:
    - Optionally flip horizontally (mirror)
    - Resize to max height while preserving aspect ratio
    - Crop to 16:9 aspect ratio
    """
    if flip:
        frame = cv2.flip(frame, 1)

    frame = resize_img(frame, max_height=max_height)
    frame = crop_16_9(frame)
    return frame


def resize_img(img: np.ndarray, max_height: int = 1024) -> np.ndarray:
    """Resize image so height does not exceed max_height, preserving aspect ratio."""
    h, w = img.shape[:2]
    if h <= max_height:
        return img
    scale = max_height / h
    new_w = int(w * scale)
    return cv2.resize(img, (new_w, max_height), interpolation=cv2.INTER_LINEAR)


def crop_16_9(img: np.ndarray) -> np.ndarray:
    """Center-crop image to 16:9 aspect ratio."""
    h, w = img.shape[:2]
    target_ratio = 16.0 / 9.0
    current_ratio = w / h

    if current_ratio > target_ratio:
        # Too wide — crop width
        new_w = int(h * target_ratio)
        offset = (w - new_w) // 2
        return img[:, offset : offset + new_w]
    elif current_ratio < target_ratio:
        # Too tall — crop height
        new_h = int(w / target_ratio)
        offset = (h - new_h) // 2
        return img[offset : offset + new_h, :]
    return img


def create_error_frame(
    width: int = 640, height: int = 360, message: str = "No Signal"
) -> np.ndarray:
    """Create a black frame with centered error text."""
    frame = np.zeros((height, width, 3), dtype=np.uint8)
    font = cv2.FONT_HERSHEY_SIMPLEX
    text_size = cv2.getTextSize(message, font, 1.0, 2)[0]
    x = (width - text_size[0]) // 2
    y = (height + text_size[1]) // 2
    cv2.putText(frame, message, (x, y), font, 1.0, (100, 100, 100), 2)
    return frame
