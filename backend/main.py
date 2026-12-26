import os
import sys
from pathlib import Path

# Render currently runs this service with backend/ as its working directory.
# Add the repository root so absolute imports such as backend.routes resolve.
REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.routes import analytics, predictions, weather

app = FastAPI(
    title="RoadSafe AI API",
    description="Accident analytics and severity classification for the supplied India-focused dataset.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(analytics.router)
app.include_router(predictions.router)
app.include_router(weather.router)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}
