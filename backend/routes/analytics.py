import numpy as np
import pandas as pd
from fastapi import APIRouter

from backend.services.data_service import filter_dataset, get_dataset

router = APIRouter(prefix="/api", tags=["analytics"])


def _count_rows(frame: pd.DataFrame, column: str, key: str = "name") -> list[dict]:
    rows = frame.groupby(column, dropna=False).size().sort_values(ascending=False)
    return [{key: str(index), "count": int(count)} for index, count in rows.items()]


def _filtered(
    state: str | None,
    city: str | None,
    year: str | None,
    road_type: str | None,
    severity: str | None,
    cause: str | None,
    vehicles_involved: str | None,
) -> pd.DataFrame:
    return filter_dataset(
        get_dataset(),
        state=state,
        city=city,
        year=year,
        road_type=road_type,
        severity=severity,
        cause=cause,
        vehicles_involved=vehicles_involved,
    )


def filters(
    state: str | None = None,
    city: str | None = None,
    year: str | None = None,
    road_type: str | None = None,
    severity: str | None = None,
    cause: str | None = None,
    vehicles_involved: str | None = None,
) -> dict:
    return {
        "state": state,
        "city": city,
        "year": year,
        "road_type": road_type,
        "severity": severity,
        "cause": cause,
        "vehicles_involved": vehicles_involved,
    }


@router.get("/metadata")
def metadata() -> dict:
    data = get_dataset()
    return {
        "states": sorted(data["state"].dropna().unique().tolist()),
        "cities": sorted(data["city"].dropna().unique().tolist()),
        "years": sorted(data["year"].dropna().unique().tolist()),
        "road_types": sorted(data["road_type"].dropna().unique().tolist()),
        "severities": sorted(data["accident_severity"].dropna().unique().tolist()),
        "causes": sorted(data["cause"].dropna().unique().tolist()),
        "vehicles_involved": sorted(data["vehicles_involved"].dropna().astype(int).unique().tolist()),
        "weather": sorted(data["weather"].dropna().unique().tolist()),
        "visibility": sorted(data["visibility"].dropna().unique().tolist()),
        "traffic_density": sorted(data["traffic_density"].dropna().unique().tolist()),
        "lanes": sorted(data["lanes"].dropna().astype(int).unique().tolist()),
        "traffic_signal": sorted(data["traffic_signal"].dropna().astype(int).unique().tolist()),
        "festival": sorted(data["festival"].dropna().astype(str).unique().tolist()),
        "temperature": {
            "min": float(data["temperature"].min()),
            "max": float(data["temperature"].max()),
            "default": float(data["temperature"].median()),
        },
        "columns": data.columns.tolist(),
        "source": "data/raw/indian_roads_dataset.csv",
        "synthetic": True,
    }


@router.get("/analytics")
def analytics(
    state: str | None = None,
    city: str | None = None,
    year: str | None = None,
    road_type: str | None = None,
    severity: str | None = None,
    cause: str | None = None,
    vehicles_involved: str | None = None,
) -> dict:
    selected = _filtered(state, city, year, road_type, severity, cause, vehicles_involved)
    if selected.empty:
        return {
            "summary": {"accidents": 0, "fatal_classified": 0, "casualties": 0, "severity_rate": 0, "top_state": None, "year_change_percent": None, "year_change_period": None},
            "trends": [], "states": [], "cities": [], "severity": [], "weather": [], "causes": [],
            "vehicles": [], "road_severity": [], "monthly": [],
        }

    fatal_count = int(selected["accident_severity"].eq("fatal").sum())
    serious_count = int(selected["accident_severity"].isin(["major", "fatal"]).sum())
    grouped_states = selected.groupby("state").size().sort_values(ascending=False)
    selected_year = int(year) if year and year != "All" else int(selected["year"].max())
    comparison_data = _filtered(state, city, None, road_type, severity, cause, vehicles_involved)
    this_year = comparison_data[comparison_data["date"].dt.year == selected_year]
    year_change = None
    year_change_period = None
    if not this_year.empty:
        comparison_end = this_year["date"].max().normalize()
        previous_end = comparison_end - pd.DateOffset(years=1)
        previous_start = pd.Timestamp(year=selected_year - 1, month=1, day=1)
        previous_year = comparison_data[
            (comparison_data["date"] >= previous_start)
            & (comparison_data["date"] <= previous_end)
        ]
        year_change_period = (
            f"Same period through {comparison_end.strftime('%b %d').replace(' 0', ' ')}"
        )
        if not previous_year.empty:
            year_change = round((len(this_year) - len(previous_year)) / len(previous_year) * 100, 1)

    trend_data = (
        selected.groupby("year").size().sort_index()
        .rename_axis("year").reset_index(name="count")
    )
    monthly_data = (
        selected.assign(month=selected["date"].dt.to_period("M").astype(str))
        .groupby("month").size().sort_index().tail(24)
        .rename_axis("month").reset_index(name="count")
    )
    road_severity = (
        selected.groupby(["road_type", "accident_severity"]).size()
        .rename("count").reset_index()
        .rename(columns={"road_type": "road"})
        .to_dict(orient="records")
    )
    return {
        "summary": {
            "accidents": int(len(selected)),
            "fatal_classified": fatal_count,
            "casualties": int(selected["casualties"].fillna(0).sum()),
            "severity_rate": round(serious_count / len(selected) * 100, 1),
            "top_state": {"name": str(grouped_states.index[0]), "count": int(grouped_states.iloc[0])} if len(grouped_states) else None,
            "year_change_percent": year_change,
            "year_change_period": year_change_period,
        },
        "trends": trend_data.to_dict(orient="records"),
        "states": _count_rows(selected, "state"),
        "cities": _count_rows(selected, "city"),
        "severity": _count_rows(selected, "accident_severity"),
        "weather": _count_rows(selected, "weather"),
        "causes": _count_rows(selected, "cause"),
        "vehicles": _count_rows(selected, "vehicles_involved"),
        "road_severity": road_severity,
        "monthly": monthly_data.to_dict(orient="records"),
        "filters_applied": filters(state, city, year, road_type, severity, cause, vehicles_involved),
    }


@router.get("/hotspots")
def hotspots(state: str | None = None, city: str | None = None, year: str | None = None) -> dict:
    selected = filter_dataset(get_dataset(), state=state, city=city, year=year)
    state_counts = _count_rows(selected, "state")
    if selected.empty:
        return {
            "states": [],
            "clusters": [],
            "records_analyzed": 0,
            "selected_state": state or "All",
            "selected_city": city or "All",
            "selected_year": year or "All",
        }

    from sklearn.cluster import DBSCAN

    coordinate_rows = selected.dropna(subset=["latitude", "longitude"])[
        ["latitude", "longitude", "state", "city", "accident_severity"]
    ].copy()
    coordinates = coordinate_rows[["latitude", "longitude"]].to_numpy()
    if not len(coordinates):
        return {
            "states": state_counts,
            "clusters": [],
            "records_analyzed": 0,
            "selected_state": state or "All",
            "selected_city": city or "All",
            "selected_year": year or "All",
        }
    labels = DBSCAN(
        eps=5 / 6371.0088,
        min_samples=8,
        algorithm="ball_tree",
        metric="haversine",
    ).fit_predict(np.radians(coordinates))
    clustered = coordinate_rows.assign(cluster=labels)
    clustered = clustered[clustered["cluster"] >= 0]
    clusters = []
    for _, group in clustered.groupby("cluster"):
        location = group.groupby(["city", "state"]).size().sort_values(ascending=False)
        city, cluster_state = location.index[0]
        severity_counts = group["accident_severity"].value_counts()
        clusters.append({
            "latitude": round(float(group["latitude"].mean()), 5),
            "longitude": round(float(group["longitude"].mean()), 5),
            "count": int(len(group)),
            "city": str(city),
            "state": str(cluster_state),
            "major_count": int(severity_counts.get("major", 0)),
            "fatal_count": int(severity_counts.get("fatal", 0)),
        })
    clusters.sort(key=lambda row: row["count"], reverse=True)
    return {
        "states": state_counts,
        "clusters": clusters[:250],
        "records_analyzed": int(len(coordinates)),
        "selected_state": state or "All",
        "selected_city": city or "All",
        "selected_year": year or "All",
        "center": [float(coordinates[:, 0].mean()), float(coordinates[:, 1].mean())],
    }
