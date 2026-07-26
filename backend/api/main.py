"""
FlatFinder ML & Pricing API
Run from project root: uvicorn backend.api.main:app --reload --host 0.0.0.0 --port 8000
"""
import sys
from datetime import datetime
from pathlib import Path
from typing import Optional

_ROOT = Path(__file__).resolve().parents[2]
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from backend.ml.dynamic_pricing import compute_dynamic_price

ARTIFACT = Path(__file__).resolve().parents[1] / "ml" / "artifacts" / "best_model.joblib"
METRICS_PATH = Path(__file__).resolve().parents[1] / "ml" / "artifacts" / "metrics.json"

app = FastAPI(title="FlatFinder API", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_model = None
_metrics = None


def get_model():
    global _model, _metrics
    if _model is None:
        if not ARTIFACT.exists():
            raise HTTPException(503, "Model not trained. Run: python backend/ml/train_models.py")
        _model = joblib.load(ARTIFACT)
    if _metrics is None and METRICS_PATH.exists():
        import json
        with open(METRICS_PATH) as f:
            _metrics = json.load(f)
    return _model


class PredictRequest(BaseModel):
    city: str = "Kathmandu"
    district: str = "Thamel"
    property_type: str = "Entire Flat"
    rooms: int = 2
    area_sqft: int = 800
    latitude: float = 27.7172
    longitude: float = 85.3240
    distance_from_center_km: Optional[float] = None
    furnishing: str = "Semi-Furnished"
    condition: str = "Good"
    amenities: str = "wifi,parking,water"
    amenity_score: Optional[float] = None
    nearby_facilities: float = 0.7
    demand_index: float = 0.6
    availability: float = 0.4
    booking_frequency: float = 0.3
    location_popularity: float = 0.7
    season_factor: Optional[float] = None
    listing_year: int = 2026


class DynamicPriceRequest(BaseModel):
    base_price: float
    demand_index: float = 0.5
    booking_frequency: float = 0.3
    location_popularity: float = 0.5
    availability: float = 0.5
    season_factor: Optional[float] = None
    duration_days: int = 30


class BookingQuoteRequest(DynamicPriceRequest):
    start_date: str
    end_date: str


def _row_from_request(req: PredictRequest) -> pd.DataFrame:
    amenity_list = [a.strip() for a in req.amenities.split(",") if a.strip()]
    amenity_score = req.amenity_score if req.amenity_score is not None else len(amenity_list) / 12
    dist = req.distance_from_center_km or 2.0
    return pd.DataFrame([{
        "city": req.city,
        "district": req.district,
        "property_type": req.property_type,
        "rooms": req.rooms,
        "area_sqft": req.area_sqft,
        "latitude": req.latitude,
        "longitude": req.longitude,
        "distance_from_center_km": dist,
        "furnishing": req.furnishing,
        "condition": req.condition,
        "amenities": req.amenities,
        "amenity_score": amenity_score,
        "amenity_count": len(amenity_list),
        "nearby_facilities": req.nearby_facilities,
        "demand_index": req.demand_index,
        "availability": req.availability,
        "booking_frequency": req.booking_frequency,
        "location_popularity": req.location_popularity,
        "furnishing_score": {"Unfurnished": 0, "Semi-Furnished": 1, "Fully Furnished": 2}[req.furnishing],
        "condition_score": {"Poor": 0, "Average": 1, "Good": 2, "Excellent": 3}[req.condition],
        "type_score": {
            "House": 3.2, "Villa": 3.8, "Flat": 2.5, "Apartment": 2.8,
            "Shared Room": 0, "Private Room": 1, "Bedsit": 1.5, "Studio": 2, "Entire Flat": 3,
        }.get(req.property_type, 2.5),
        "listing_year": req.listing_year,
        "listing_year_index": max(0, min(6, req.listing_year - 2020)),
    }])


@app.get("/health")
def health():
    return {"status": "ok", "service": "flatfinder-api"}


@app.get("/ml/metrics")
def ml_metrics():
    get_model()
    return _metrics or {"message": "Metrics not available"}


@app.post("/ml/predict")
def predict_price(req: PredictRequest):
    model = get_model()
    row = _row_from_request(req)
    pred = float(model.predict(row)[0])
    return {
        "predicted_monthly_rent_npr": int(round(pred)),
        "currency": "NPR",
        "model": (_metrics or {}).get("best", "ensemble"),
    }


@app.post("/pricing/dynamic")
def dynamic_price(req: DynamicPriceRequest):
    return compute_dynamic_price(
        req.base_price,
        demand_index=req.demand_index,
        booking_frequency=req.booking_frequency,
        location_popularity=req.location_popularity,
        availability=req.availability,
        season_factor=req.season_factor,
        duration_days=req.duration_days,
    )


@app.post("/booking/quote")
def booking_quote(req: BookingQuoteRequest):
    try:
        s = req.start_date.replace("Z", "")[:10]
        e = req.end_date.replace("Z", "")[:10]
        start = datetime.fromisoformat(f"{s}T12:00:00")
        end = datetime.fromisoformat(f"{e}T12:00:00")
    except ValueError as err:
        raise HTTPException(400, f"Invalid date: {err}") from err
    days = max(1, (end - start).days)
    pricing = compute_dynamic_price(
        req.base_price,
        demand_index=req.demand_index,
        booking_frequency=req.booking_frequency,
        location_popularity=req.location_popularity,
        availability=req.availability,
        season_factor=req.season_factor,
        duration_days=max(30, days),
    )
    nightly = round(pricing["daily_rate"])
    total = nightly * days
    return {
        **pricing,
        "duration_days": days,
        "start_date": req.start_date,
        "end_date": req.end_date,
        "total_cost_npr": int(total),
    }


@app.get("/analytics/summary")
def analytics_summary():
    data_path = Path(__file__).resolve().parents[1] / "ml" / "data" / "nepal_rentals.csv"
    if not data_path.exists():
        raise HTTPException(404, "Dataset not found")
    df = pd.read_csv(data_path)
    by_city = df.groupby("city").agg(
        count=("monthly_rent_npr", "count"),
        avg_rent_npr=("monthly_rent_npr", "mean"),
        avg_rent_2026_npr=("monthly_rent_2026_npr", "mean"),
    ).reset_index()
    by_type = df.groupby("property_type").agg(
        count=("monthly_rent_npr", "count"),
        avg_rent_npr=("monthly_rent_npr", "mean"),
        avg_rent_2026_npr=("monthly_rent_2026_npr", "mean"),
    ).reset_index()
    by_year = df.groupby("listing_year").agg(
        count=("monthly_rent_npr", "count"),
        avg_rent_npr=("monthly_rent_npr", "mean"),
    ).reset_index()
    by_year_2026 = df.groupby("listing_year").agg(
        count=("monthly_rent_2026_npr", "count"),
        avg_rent_npr=("monthly_rent_2026_npr", "mean"),
    ).reset_index()
    return {
        "period": "2020–2026",
        "total_listings": len(df),
        "avg_rent_npr": int(df["monthly_rent_npr"].mean()),
        "median_rent_npr": int(df["monthly_rent_npr"].median()),
        "avg_rent_2026_npr": int(df["monthly_rent_2026_npr"].mean()),
        "median_rent_2026_npr": int(df["monthly_rent_2026_npr"].median()),
        "rent_by_city": by_city.to_dict(orient="records"),
        "rent_by_type": by_type.to_dict(orient="records"),
        "rent_by_year": by_year.to_dict(orient="records"),
        "rent_trend_2026": by_year_2026.to_dict(orient="records"),
        "demand_avg": float(df["demand_index"].mean()),
    }
