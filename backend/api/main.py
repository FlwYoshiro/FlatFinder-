"""
FlatFinder ML & Pricing API
Run from project root: uvicorn backend.api.main:app --reload --host 0.0.0.0 --port 8000
"""
import sys
import os
import json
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
from pydantic import BaseModel, Field

from backend.ml.dynamic_pricing import compute_dynamic_price

ARTIFACT = Path(__file__).resolve().parents[1] / "ml" / "artifacts" / "best_model.joblib"
METRICS_PATH = Path(__file__).resolve().parents[1] / "ml" / "artifacts" / "metrics.json"
DATA_PATH = Path(__file__).resolve().parents[1] / "ml" / "data" / "nepal_rentals.csv"
PROVENANCE_PATH = DATA_PATH.with_name("nepal_rentals.metadata.json")

app = FastAPI(title="FlatFinder API", version="2.0.0")
allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "FLATFINDER_CORS_ORIGINS",
        "http://localhost:19006,http://localhost:8081",
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

_model = None
_metrics = None


def get_model():
    global _model, _metrics
    if _metrics is None and METRICS_PATH.exists():
        with open(METRICS_PATH, encoding="utf-8") as f:
            _metrics = json.load(f)
    if (_metrics or {}).get("data_provenance") != "verified_actual":
        raise HTTPException(
            503,
            "Price model unavailable: training data is not verified real rental data.",
        )
    if not PROVENANCE_PATH.exists():
        raise HTTPException(503, "Verified rental data provenance is unavailable")
    with open(PROVENANCE_PATH, encoding="utf-8") as source_file:
        provenance = json.load(source_file)
    record_count = provenance.get("record_count")
    if (
        provenance.get("source_type") != "verified_actual"
        or not isinstance(record_count, int)
        or record_count <= 0
        or record_count != (_metrics or {}).get("dataset_size")
    ):
        raise HTTPException(503, "Price model does not match verified rental data")
    if _model is None:
        if not DATA_PATH.exists() or len(pd.read_csv(DATA_PATH)) != record_count:
            raise HTTPException(503, "Verified rental dataset does not match its provenance")
    if _model is None:
        if not ARTIFACT.exists():
            raise HTTPException(503, "Model not trained. Run: python backend/ml/train_models.py")
        _model = joblib.load(ARTIFACT)
    return _model


class PredictRequest(BaseModel):
    city: str = Field(default="Kathmandu", min_length=1, max_length=100)
    district: str = Field(default="Thamel", min_length=1, max_length=100)
    property_type: str = Field(default="Entire Flat", min_length=1, max_length=50)
    rooms: int = Field(default=2, ge=1, le=30)
    area_sqft: int = Field(default=800, ge=100, le=100000)
    latitude: float = Field(default=27.7172, ge=-90, le=90)
    longitude: float = Field(default=85.3240, ge=-180, le=180)
    distance_from_center_km: Optional[float] = Field(default=None, ge=0, le=500)
    furnishing: str = Field(default="Semi-Furnished", min_length=1, max_length=50)
    condition: str = Field(default="Good", min_length=1, max_length=50)
    amenities: str = Field(default="wifi,parking,water", max_length=1000)
    amenity_score: Optional[float] = Field(default=None, ge=0, le=1)
    nearby_facilities: float = Field(default=0.7, ge=0, le=1)
    demand_index: float = Field(default=0.6, ge=0, le=1)
    availability: float = Field(default=0.4, ge=0, le=1)
    booking_frequency: float = Field(default=0.3, ge=0, le=1)
    location_popularity: float = Field(default=0.7, ge=0, le=1)
    season_factor: Optional[float] = Field(default=None, ge=-1, le=1)
    listing_year: int = Field(default=2026, ge=2020, le=2026)


class DynamicPriceRequest(BaseModel):
    base_price: float = Field(gt=0, le=100000000)
    demand_index: float = Field(default=0.5, ge=0, le=1)
    booking_frequency: float = Field(default=0.3, ge=0, le=1)
    location_popularity: float = Field(default=0.5, ge=0, le=1)
    availability: float = Field(default=0.5, ge=0, le=1)
    season_factor: Optional[float] = Field(default=None, ge=-1, le=1)
    duration_days: int = Field(default=30, ge=1, le=3650)


class BookingQuoteRequest(DynamicPriceRequest):
    start_date: str = Field(min_length=10, max_length=40)
    end_date: str = Field(min_length=10, max_length=40)


def _row_from_request(req: PredictRequest) -> pd.DataFrame:
    amenity_list = [a.strip() for a in req.amenities.split(",") if a.strip()]
    amenity_score = req.amenity_score if req.amenity_score is not None else len(amenity_list) / 12
    dist = req.distance_from_center_km if req.distance_from_center_km is not None else 2.0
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
        "listing_year_index": max(0, min(6, req.listing_year - 2020)),
        "furnishing_score": {"Unfurnished": 0, "Semi-Furnished": 1, "Fully Furnished": 2}[req.furnishing],
        "condition_score": {"Poor": 0, "Average": 1, "Good": 2, "Excellent": 3}[req.condition],
        "type_score": {
            "House": 3.2, "Villa": 3.8, "Flat": 2.5, "Apartment": 2.8,
            "Shared Room": 0, "Private Room": 1, "Bedsit": 1.5, "Studio": 2, "Entire Flat": 3,
        }.get(req.property_type, 2.5),
        "listing_year": req.listing_year,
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
        "data_provenance": "verified_actual",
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
    days = (end - start).days
    if days <= 0:
        raise HTTPException(400, "Check-out must be after check-in")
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
    if not DATA_PATH.exists():
        raise HTTPException(404, "Dataset not found")
    if not PROVENANCE_PATH.exists():
        raise HTTPException(503, "Verified rental data provenance is unavailable")
    with open(PROVENANCE_PATH, encoding="utf-8") as source_file:
        provenance = json.load(source_file)
        if provenance.get("source_type") != "verified_actual":
            raise HTTPException(503, "Market analytics require verified real rental data")
    df = pd.read_csv(DATA_PATH)
    if provenance.get("record_count") != len(df):
        raise HTTPException(503, "Rental data provenance does not match the dataset")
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
