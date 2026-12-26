import os

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.exc import SQLAlchemyError

from backend.services.database_service import store_prediction
from backend.services.model_service import get_model_bundle

router = APIRouter(prefix="/api", tags=["prediction"])


class PredictionInput(BaseModel):
    state: str
    city: str
    road_type: str
    weather: str
    visibility: str
    traffic_density: str
    hour: int = Field(ge=0, le=23)
    lanes: int = Field(ge=1, le=8)
    traffic_signal: int = Field(ge=0, le=1)
    temperature: float = Field(ge=-30, le=60)
    cause: str
    vehicles_involved: int = Field(default=1, ge=1, le=5)
    casualties: int = Field(default=0, ge=0, le=5)
    is_peak_hour: int = Field(ge=0, le=1)
    festival: str = "None"


@router.post("/predict")
def predict(payload: PredictionInput) -> dict:
    try:
        bundle = get_model_bundle()
    except (ValueError, RuntimeError) as exc:
        raise HTTPException(status_code=503, detail=f"Model is unavailable: {exc}") from exc
    inputs = payload.model_dump()
    result = bundle.predict(inputs)
    try:
        result["prediction_id"] = store_prediction(inputs, result)
    except SQLAlchemyError as exc:
        if "DATABASE_URL" in os.environ:
            raise HTTPException(status_code=503, detail="Prediction was generated, but PostgreSQL storage failed.") from exc
        raise
    return result


@router.get("/model-performance")
def model_performance() -> dict:
    try:
        return get_model_bundle().performance
    except (ValueError, RuntimeError) as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
