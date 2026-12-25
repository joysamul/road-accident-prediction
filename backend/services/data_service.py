from functools import lru_cache
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
DATASET_PATH = ROOT / "data" / "raw" / "indian_roads_dataset.csv"
FILTER_COLUMNS = {
    "state": "state",
    "city": "city",
    "year": "year",
    "road_type": "road_type",
    "severity": "accident_severity",
    "cause": "cause",
    "vehicles_involved": "vehicles_involved",
}


@lru_cache(maxsize=1)
def get_dataset() -> pd.DataFrame:
    if not DATASET_PATH.is_file():
        raise FileNotFoundError(f"Accident dataset not found: {DATASET_PATH}")
    data = pd.read_csv(DATASET_PATH)
    required = {"state", "city", "date", "latitude", "longitude", "accident_severity"}
    missing = required.difference(data.columns)
    if missing:
        raise ValueError(f"Dataset is missing required columns: {', '.join(sorted(missing))}")
    data["date"] = pd.to_datetime(data["date"], errors="coerce")
    data["year"] = data["date"].dt.year.astype("Int64").astype(str)
    data["festival"] = data["festival"].fillna("None").astype(str)
    return data


def filter_dataset(
    data: pd.DataFrame,
    *,
    state: str | None = None,
    city: str | None = None,
    year: str | None = None,
    road_type: str | None = None,
    severity: str | None = None,
    cause: str | None = None,
    vehicles_involved: str | None = None,
) -> pd.DataFrame:
    filtered = data
    filters = {
        "state": state,
        "city": city,
        "year": year,
        "road_type": road_type,
        "severity": severity,
        "cause": cause,
        "vehicles_involved": vehicles_involved,
    }
    for key, value in filters.items():
        column = FILTER_COLUMNS[key]
        if value and value != "All":
            filtered = filtered[filtered[column].astype(str) == value]
    return filtered
