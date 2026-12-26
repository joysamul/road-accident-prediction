import asyncio
import logging
import os
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.routes import analytics, predictions, weather
from backend.services.model_service import get_model_bundle

logger = logging.getLogger(__name__)

app = FastAPI(
    title="RoadSafe AI API",
    description="Accident analytics and severity classification for the supplied India-focused dataset.",
    version="1.1.0",
)

DEFAULT_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://road-accident-prediction-joysamul.vercel.app",
    "https://road-accident-prediction-six.vercel.app",
    "https://road-accident-prediction-git-main-joysamul.vercel.app",
]
allowed_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", ",".join(DEFAULT_ORIGINS)).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def warm_model_cache() -> None:
    # Warm the ML bundle in a worker thread so API startup/health checks stay responsive.
    async def warm() -> None:
        try:
            await asyncio.to_thread(get_model_bundle)
            logger.info("ML model bundle warmed and ready")
        except Exception:
            logger.exception("ML model warm-up failed; prediction endpoints will report the error")

    asyncio.create_task(warm())


app.include_router(analytics.router)
app.include_router(predictions.router)
app.include_router(weather.router)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}
