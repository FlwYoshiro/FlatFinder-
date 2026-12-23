"""
Generate 850+ synthetic Nepal rental property records with realistic distributions.
Run: python backend/ml/generate_dataset.py
"""
import argparse
import json
import math
import random
from pathlib import Path

import pandas as pd

random.seed(42)

CITY_CENTERS = {
    "Kathmandu": (27.7172, 85.3240),
    "Lalitpur": (27.6588, 85.3247),
    "Bhaktapur": (27.6710, 85.4298),
    "Pokhara": (28.2096, 83.9856),
    "Biratnagar": (26.4525, 87.2718),
    "Chitwan": (27.5291, 84.3542),
    "Butwal": (27.7000, 83.4483),
}

DISTRICTS = {
    "Kathmandu": ["Thamel", "Balaju", "Baneshwor", "Kalanki", "Koteshwor", "Chabahil"],
    "Lalitpur": ["Patan", "Jawalakhel", "Kupondole", "Sanepa", "Pulchowk"],
    "Bhaktapur": ["Durbar Square", "Suryabinayak", "Madhyapur"],
    "Pokhara": ["Lakeside", "Mahendrapul", "Prithvi Chowk"],
    "Biratnagar": ["Main Road", "Bargachhi"],
    "Chitwan": ["Bharatpur", "Narayangarh"],
    "Butwal": ["Devinagar", "Haatbazar"],
}

PROPERTY_TYPES = ["Private Room", "Shared Room", "Entire Flat", "Studio", "Bedsit"]
FURNISHING = ["Unfurnished", "Semi-Furnished", "Fully Furnished"]
CONDITION = ["Poor", "Average", "Good", "Excellent"]
AMENITY_POOL = [
    "wifi", "parking", "water", "generator", "security", "gym",
    "lift", "balcony", "ac", "heater", "laundry", "garden",
]


def haversine_km(lat1, lon1, lat2, lon2):
    r = 6371
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def generate(n=850):
    rows = []
    for i in range(n):
        city = random.choice(list(CITY_CENTERS.keys()))
        clat, clon = CITY_CENTERS[city]
        district = random.choice(DISTRICTS[city])
        lat = clat + random.uniform(-0.08, 0.08)
        lon = clon + random.uniform(-0.08, 0.08)
        dist_km = haversine_km(clat, clon, lat, lon)

        ptype = random.choices(
            PROPERTY_TYPES, weights=[0.25, 0.15, 0.35, 0.15, 0.10]
        )[0]
        rooms = random.randint(1, 4) if ptype != "Studio" else 1
        area_sqft = random.randint(250, 2200)
        furnishing = random.choices(FURNISHING, weights=[0.2, 0.35, 0.45])[0]
        condition = random.choices(CONDITION, weights=[0.05, 0.25, 0.45, 0.25])[0]
        amenities = random.sample(AMENITY_POOL, k=random.randint(2, 8))
        amenity_score = len(amenities) / len(AMENITY_POOL)
        nearby_facilities = round(random.uniform(0.3, 1.0), 2)
        demand_index = round(random.uniform(0.2, 0.95), 2)
        availability = round(random.uniform(0.1, 0.9), 2)
        booking_frequency = round(random.uniform(0.05, 0.85), 2)
        season_factor = random.choice([-0.05, 0.0, 0.05, 0.1, 0.15])
        location_popularity = round(random.uniform(0.3, 1.0), 2)

        base = 8000
        if city == "Kathmandu":
            base = 14000
        elif city == "Lalitpur":
            base = 12000
        elif city == "Pokhara":
            base = 10000

        type_mult = {
            "Private Room": 0.55,
            "Shared Room": 0.4,
            "Entire Flat": 1.35,
            "Studio": 0.75,
            "Bedsit": 0.5,
        }[ptype]
        furn_mult = {"Unfurnished": 0.85, "Semi-Furnished": 1.0, "Fully Furnished": 1.18}[furnishing]
        cond_mult = {"Poor": 0.8, "Average": 0.95, "Good": 1.05, "Excellent": 1.15}[condition]

        monthly_rent = (
            base
            * type_mult
            * furn_mult
            * cond_mult
            * (1 + 0.0008 * area_sqft)
            * (1 + 0.12 * rooms)
            * (1 + 0.25 * amenity_score)
            * (1 + 0.18 * nearby_facilities)
            * (1 + 0.22 * demand_index)
            * (1 - 0.12 * availability)
            * (1 + 0.08 * location_popularity)
            * (1 - 0.015 * dist_km)
            * (1 + season_factor)
            * random.uniform(0.88, 1.12)
        )
        monthly_rent = int(round(monthly_rent / 500) * 500)

        rows.append({
            "id": f"NP-{i+1:04d}",
            "city": city,
            "district": district,
            "latitude": round(lat, 5),
            "longitude": round(lon, 5),
            "distance_from_center_km": round(dist_km, 3),
            "property_type": ptype,
            "rooms": rooms,
            "area_sqft": area_sqft,
            "furnishing": furnishing,
            "condition": condition,
            "amenities": ",".join(amenities),
            "amenity_score": round(amenity_score, 3),
            "nearby_facilities": nearby_facilities,
            "demand_index": demand_index,
            "availability": availability,
            "booking_frequency": booking_frequency,
            "season_factor": season_factor,
            "location_popularity": location_popularity,
            "monthly_rent_npr": monthly_rent,
        })
    return pd.DataFrame(rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Replace the existing rental CSV with synthetic demo data.",
    )
    args = parser.parse_args()
    out = Path(__file__).resolve().parent / "data" / "nepal_rentals.csv"
    if out.exists() and not args.overwrite:
        raise FileExistsError(
            f"Refusing to overwrite existing rental data at {out}; "
            "pass --overwrite only when replacement is intentional."
        )
    out.parent.mkdir(parents=True, exist_ok=True)
    df = generate(850)
    df.to_csv(out, index=False)
    metadata_path = out.with_name("nepal_rentals.metadata.json")
    metadata_path.write_text(json.dumps({
        "source_type": "synthetic_demo",
        "record_count": len(df),
        "generated_by": "backend/ml/generate_dataset.py",
    }, indent=2), encoding="utf-8")
    print(f"Wrote {len(df)} records to {out}")
