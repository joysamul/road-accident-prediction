import time
import httpx
import pandas as pd
from fastapi import APIRouter, HTTPException, Query
from functools import lru_cache

from backend.services.data_service import get_dataset

router = APIRouter(prefix="/api/weather", tags=["weather"])

# Coordinates for the cities represented in the bundled India-focused dataset.
CITY_COORDINATES = {
    "Mumbai": (19.0760, 72.8777), "Pune": (18.5204, 73.8567),
    "Chandigarh": (30.7333, 76.7794), "Chennai": (13.0827, 80.2707),
    "Bangalore": (12.9716, 77.5946), "Delhi": (28.6139, 77.2090),
    "Hyderabad": (17.3850, 78.4867), "Kolkata": (22.5726, 88.3639),
}
WEATHER_CODES = {
    0: "clear sky", 1: "mainly clear", 2: "partly cloudy", 3: "overcast",
    45: "fog", 48: "depositing rime fog", 51: "light drizzle", 53: "drizzle",
    55: "dense drizzle", 61: "slight rain", 63: "moderate rain", 65: "heavy rain",
    71: "slight snow", 73: "snow", 75: "heavy snow", 80: "rain showers",
    81: "moderate rain showers", 82: "violent rain showers", 95: "thunderstorm",
    96: "thunderstorm with hail", 99: "thunderstorm with heavy hail",
}
_CURRENT_CACHE: dict[str, tuple[float, dict]] = {}


@lru_cache(maxsize=128)
def _weather_history_cached(city: str, state: str) -> dict:
    data = get_dataset()
    if city != "All":
        data = data[data["city"] == city]
    if state != "All":
        data = data[data["state"] == state]
    grouped = data.groupby("weather").agg(
        accidents=("accident_id", "count"),
        average_temperature=("temperature", "mean"),
    ).reset_index()
    visibility = data.groupby("weather")["visibility"].agg(
        lambda values: values.value_counts().index[0] if not values.value_counts().empty else "Unknown"
    ).to_dict()
    grouped["average_visibility"] = grouped["weather"].map(visibility).fillna("Unknown")
    trends = data.groupby(["year", "weather"]).size().rename("count").reset_index().sort_values(["year", "weather"])
    severity = data.groupby(["weather", "accident_severity"]).size().rename("count").reset_index()
    return {
        "conditions": grouped.round({"average_temperature": 1}).to_dict(orient="records"),
        "trends": trends.to_dict(orient="records"),
        "severity": severity.to_dict(orient="records"),
    }


@router.get("/history")
def weather_history(city: str | None = None, state: str | None = None) -> dict:
    return _weather_history_cached(city or "All", state or "All")


@router.get("/current")
async def current_weather(city: str = Query(min_length=1)) -> dict:
    coordinates = CITY_COORDINATES.get(city)
    if coordinates is None:
        raise HTTPException(status_code=404, detail="Current weather is not available for this city.")

    cached = _CURRENT_CACHE.get(city)
    if cached and time.monotonic() - cached[0] < 600:
        return cached[1]

    latitude, longitude = coordinates
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(5.0, connect=2.0)) as client:
            response = await client.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": latitude, "longitude": longitude,
                    "current": "temperature_2m,relative_humidity_2m,precipitation,visibility,weather_code",
                    "timezone": "auto",
                },
            )
            response.raise_for_status()
            current = response.json()["current"]
    except (httpx.HTTPError, KeyError, ValueError) as exc:
        raise HTTPException(status_code=503, detail="Current weather provider is temporarily unavailable. Historical weather analysis is still available.") from exc

    code = int(current.get("weather_code", -1))
    result = {
        "city": city,
        "condition": WEATHER_CODES.get(code, "current conditions"),
        "temperature": current.get("temperature_2m"),
        "humidity": current.get("relative_humidity_2m"),
        "visibility": current.get("visibility"),
        "rainfall": current.get("precipitation", 0),
    }
    _CURRENT_CACHE[city] = (time.monotonic(), result)
    return result
