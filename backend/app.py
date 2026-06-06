from __future__ import annotations

import io
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError
import yaml

from utils.nutrition import NutritionLookup
from utils.predictor import VietFoodPredictor


BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "models" / "best.pt"
DATA_DIR = BASE_DIR / "data"
DATA_YAML_PATH = DATA_DIR / "data.yaml"
CALORIES_CSV_PATH = DATA_DIR / "dataset_calories_v0_34.csv"
MAPPING_PATH = DATA_DIR / "class_calorie_mapping.json"
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".jfif", ".webp"}

app = FastAPI(title="VietFood AI Demo", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

predictor: VietFoodPredictor | None = None
nutrition_lookup: NutritionLookup | None = None
startup_errors: list[str] = []


@app.on_event("startup")
def startup() -> None:
    global predictor, nutrition_lookup

    startup_errors.clear()
    try:
        predictor = VietFoodPredictor(MODEL_PATH, DATA_YAML_PATH)
    except Exception as exc:  # noqa: BLE001 - expose startup issue through /health.
        predictor = None
        startup_errors.append(f"Model error: {exc}")

    try:
        nutrition_lookup = NutritionLookup(CALORIES_CSV_PATH, MAPPING_PATH)
    except Exception as exc:  # noqa: BLE001
        nutrition_lookup = None
        startup_errors.append(f"Calories error: {exc}")


@app.get("/")
def root() -> dict[str, str]:
    return {
        "message": "VietFood AI backend đang chạy. Xem /docs để thử API.",
    }


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok" if predictor and nutrition_lookup else "error",
        "model_loaded": bool(predictor and predictor.loaded),
        "calories_loaded": bool(nutrition_lookup and nutrition_lookup.loaded),
        "errors": startup_errors,
    }


@app.get("/classes")
def classes() -> dict[str, Any]:
    if predictor:
        return {"classes": predictor.class_names}

    return {"classes": _read_classes_from_yaml()}


@app.post("/predict")
async def predict(file: UploadFile = File(...)) -> dict[str, Any]:
    if predictor is None:
        raise HTTPException(status_code=503, detail="Model YOLO chưa load được. Kiểm tra /health.")
    if nutrition_lookup is None:
        raise HTTPException(status_code=503, detail="CSV calories chưa load được. Kiểm tra /health.")

    filename = file.filename or "uploaded_image"
    extension = Path(filename).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Định dạng ảnh không hỗ trợ. Hãy dùng jpg, jpeg, png, jfif hoặc webp.",
        )

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="File ảnh rỗng.")

    try:
        image = Image.open(io.BytesIO(content)).convert("RGB")
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Không đọc được file ảnh.") from exc

    detections, annotated_image_base64 = predictor.predict(image)
    for detection in detections:
        detection["nutrition"] = nutrition_lookup.lookup(detection["class_name"])

    message = (
        "Không nhận dạng được món ăn nào. Vui lòng thử ảnh khác."
        if not detections
        else "Nhận dạng thành công."
    )

    return {
        "success": True,
        "filename": filename,
        "message": message,
        "detections": detections,
        "annotated_image_base64": annotated_image_base64,
    }


def _read_classes_from_yaml() -> list[str]:
    if not DATA_YAML_PATH.exists():
        return []
    with DATA_YAML_PATH.open("r", encoding="utf-8") as file:
        data = yaml.safe_load(file) or {}
    return [str(name) for name in data.get("names", [])]
