import os

import httpx
from fastapi import APIRouter, HTTPException, Query

from backend.services.data_service import get_dataset

router = APIRouter(prefix="/api/weather", tags=["weather"])


@router.get("/history")
def weather_history(city: str | None = None, state: str | None = None) -> dict:
    data = get_dataset()
    if city:
        data = data[data["city"] == city]
    if state:
        data = data[data["state"] == state]
    grouped = data.groupby("weather").agg(
        accidents=("accident_id", "count"),
        average_visibility=("visibility", lambda values: values.mode().iloc[0] if not values.mode().empty else "Unknown"),
        average_temperature=("temperature", "mean"),
    ).reset_index()
    trends = (
        data.groupby(["year", "weather"]).size().rename("count").reset_index()
        .sort_values(["year", "weather"])
    )
    severity = (
        data.groupby(["weather", "accident_severity"]).size().rename("count").reset_index()
    )
    return {
        "conditions": grouped.round({"average_temperature": 1}).to_dict(orient="records"),
        "trends": trends.to_dict(orient="records"),
        "severity": severity.to_dict(orient="records"),
    }


@router.get("/current")
async def current_weather(city: str = Query(min_length=1)) -> dict:
    api_key = os.getenv("OPENWEATHER_API_KEY")
    if not api_key:
        raise HTTPException(status_code=503, detail="Current weather is not configured. Set OPENWEATHER_API_KEY in the backend environment.")
    async with httpx.AsyncClient(timeout=10) as client:
        response = await client.get(
            "https://api.openweathermap.org/data/2.5/weather",
            params={"q": city, "appid": api_key, "units": "metric"},
        )
    if response.is_error:
        raise HTTPException(status_code=response.status_code, detail="Weather provider request failed.")
    payload = response.json()
    return {
        "city": payload.get("name", city),
        "condition": payload["weather"][0]["description"],
        "temperature": payload["main"]["temp"],
        "humidity": payload["main"]["humidity"],
        "visibility": payload.get("visibility"),
        "rainfall": payload.get("rain", {}).get("1h", 0),
    }
