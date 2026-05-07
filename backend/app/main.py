from fastapi import FastAPI, UploadFile, File, Response, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
import cv2
import numpy as np
import os

from app.services.pose import PoseEstimator
from app.services.tryon_model import TryOnModel
from app.services.renderer import Renderer

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

pose = PoseEstimator()
model = TryOnModel()
renderer = Renderer(pose, model)

# Global state to keep track of the selected garment
current_garment_id = None
GARMENTS_DIR = "/home/spartan/B_project/RTV/assets/garment_images"

# Build a list of available garments
available_garments = []
if os.path.exists(GARMENTS_DIR):
    for filename in sorted(os.listdir(GARMENTS_DIR)):
        if filename.endswith(".jpg") or filename.endswith(".png"):
            g_id = filename.split("_white_bg")[0]
            display_name = g_id.replace("_", " ").title()
            available_garments.append({
                "id": g_id,
                "display_name": display_name,
                "filename": filename
            })

@app.get("/api/health")
def health():
    return {"status": "ok", "model_ready": True, "current_garment": current_garment_id}

@app.get("/api/garments")
def get_garments():
    return {"garments": [{"id": g["id"], "display_name": g["display_name"], "thumbnail": g["id"]} for g in available_garments]}

@app.get("/api/garments/{garment_id}/thumbnail")
def get_garment_thumbnail(garment_id: str):
    for g in available_garments:
        if g["id"] == garment_id:
            path = os.path.join(GARMENTS_DIR, g["filename"])
            return FileResponse(path)
    raise HTTPException(status_code=404, detail="Garment not found")

@app.post("/api/garments/select")
def select_garment(payload: dict):
    global current_garment_id
    garment_id = payload.get("garment_id")
    if any(g["id"] == garment_id for g in available_garments):
        current_garment_id = garment_id
        return {"status": "success"}
    raise HTTPException(status_code=404, detail="Garment not found")

@app.post("/api/garments/deselect")
def deselect_garment():
    global current_garment_id
    current_garment_id = None
    return {"status": "success"}

@app.post("/tryon")
async def tryon_api(file: UploadFile = File(...)):
    contents = await file.read()
    np_img = np.frombuffer(contents, np.uint8)
    frame = cv2.imdecode(np_img, cv2.IMREAD_COLOR)

    cloth = frame  # Default to frame if no garment selected
    
    # Load the selected garment
    global current_garment_id
    if current_garment_id:
        for g in available_garments:
            if g["id"] == current_garment_id:
                path = os.path.join(GARMENTS_DIR, g["filename"])
                cloth_img = cv2.imread(path)
                if cloth_img is not None:
                    # Resize cloth to match frame for the placeholder logic
                    cloth = cv2.resize(cloth_img, (frame.shape[1], frame.shape[0]))
                break

    output = renderer.process_frame(frame, cloth)

    _, buffer = cv2.imencode(".jpg", output)
    return Response(content=buffer.tobytes(), media_type="image/jpeg")