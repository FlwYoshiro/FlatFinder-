"""Dynamic rental pricing based on demand, bookings, season, location, availability."""
from datetime import datetime


SEASON_MAP = {
    1: 0.05, 2: 0.03, 3: 0.0, 4: -0.02, 5: -0.05, 6: -0.08,
    7: -0.05, 8: 0.0, 9: 0.05, 10: 0.12, 11: 0.08, 12: 0.1,
}


def seasonal_multiplier(month: int | None = None) -> float:
    m = month or datetime.now().month
    return 1.0 + SEASON_MAP.get(m, 0.0)


def compute_dynamic_price(
    base_price: float,
    *,
    demand_index: float = 0.5,
    booking_frequency: float = 0.3,
    location_popularity: float = 0.5,
    availability: float = 0.5,
    season_factor: float | None = None,
    duration_days: int = 30,
) -> dict:
    """Return adjusted price and breakdown."""
    demand_index = max(0, min(1, demand_index))
    booking_frequency = max(0, min(1, booking_frequency))
    location_popularity = max(0, min(1, location_popularity))
    availability = max(0, min(1, availability))

    season_mult = seasonal_multiplier() if season_factor is None else (1.0 + season_factor)
    demand_mult = 1.0 + 0.18 * demand_index
    booking_mult = 1.0 + 0.12 * booking_frequency
    location_mult = 1.0 + 0.15 * location_popularity
    availability_mult = 1.0 - 0.22 * availability
    duration_mult = 1.0 - min(0.15, max(0, (duration_days - 30) * 0.002))

    combined = demand_mult * booking_mult * location_mult * availability_mult * season_mult * duration_mult
    adjusted = max(0, round(base_price * combined))
    daily_rate = round(adjusted / 30)  # monthly rent → nightly

    return {
        "base_price": int(base_price),
        "adjusted_price": int(adjusted),
        "daily_rate": int(daily_rate),
        "multiplier": round(combined, 4),
        "breakdown": {
            "demand": round(demand_mult, 4),
            "booking_frequency": round(booking_mult, 4),
            "location_popularity": round(location_mult, 4),
            "availability": round(availability_mult, 4),
            "season": round(season_mult, 4),
            "duration": round(duration_mult, 4),
        },
    }
