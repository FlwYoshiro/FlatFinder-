import { API_BASE_URL, API_ENDPOINTS } from "../config/api";
import { buildListingForPrediction, predictRentHybrid } from "../ml/rentPredictor";
import { computeDynamicPrice, computeBookingTotal } from "../ml/dynamicPricing";
import { hasVerifiedMarketModel } from "../ml/ensemblePredictor";

async function fetchJson(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}

export async function predictRent(listing) {
  if (!hasVerifiedMarketModel()) return null;
  const full = buildListingForPrediction({
    type: listing.type || listing.property_type,
    district: listing.district || listing.city,
    areaSqft: listing.area_sqft || listing.areaSqft,
    rooms: listing.rooms,
    furnishing: listing.furnishing,
    condition: listing.condition,
    amenities: listing.amenities || listing.tag,
    latitude: listing.latitude,
    longitude: listing.longitude,
  });

  try {
    const f = predictRentHybrid(full).features;
    const body = {
      city: f.city,
      district: full.district,
      property_type: f.property_type,
      rooms: f.rooms,
      area_sqft: f.area_sqft,
      latitude: full.latitude ?? 27.7172,
      longitude: full.longitude ?? 85.3240,
      distance_from_center_km: f.distance_from_center_km,
      furnishing: full.furnishing,
      condition: full.condition,
      amenities: full.amenities,
      amenity_score: f.amenity_score,
      nearby_facilities: f.nearby_facilities,
      demand_index: f.demand_index,
      availability: f.availability,
      booking_frequency: f.booking_frequency,
      location_popularity: f.location_popularity,
      listing_year: f.listing_year ?? 2026,
    };
    const data = await fetchJson(API_ENDPOINTS.predict, {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (data.data_provenance !== "verified_actual") return null;
    const hybrid = predictRentHybrid(full);
    const apiPrice = Number(data.predicted_monthly_rent_npr) || hybrid.priceNpr;
    const blended = Math.round(hybrid.parametricNpr * 0.55 + apiPrice * 0.45);
    return {
      predicted: blended,
      source: "api+hybrid",
      model: data.model,
      breakdown: hybrid.breakdown,
    };
  } catch {
    const hybrid = predictRentHybrid(full);
    return {
      predicted: hybrid.priceNpr,
      source: "hybrid",
      model: "parametric+ml",
      breakdown: hybrid.breakdown,
    };
  }
}

export async function getDynamicPrice(basePrice, options) {
  try {
    return await fetchJson(API_ENDPOINTS.dynamicPrice, {
      method: "POST",
      body: JSON.stringify({
        base_price: basePrice,
        demand_index: options.demandIndex ?? 0.5,
        booking_frequency: options.bookingFrequency ?? 0.3,
        location_popularity: options.locationPopularity ?? 0.5,
        availability: options.availability ?? 0.5,
        duration_days: options.durationDays ?? 30,
      }),
    });
  } catch {
    return computeDynamicPrice(basePrice, options);
  }
}

export async function getBookingQuote(basePrice, startDate, endDate, options) {
  try {
    return await fetchJson(API_ENDPOINTS.bookingQuote, {
      method: "POST",
      body: JSON.stringify({
        base_price: basePrice,
        start_date: startDate,
        end_date: endDate,
        demand_index: options.demandIndex ?? 0.5,
        booking_frequency: options.bookingFrequency ?? 0.3,
        location_popularity: options.locationPopularity ?? 0.5,
        availability: options.availability ?? 0.5,
      }),
    });
  } catch {
    const local = computeBookingTotal(basePrice, startDate, endDate, options);
    return {
      total_cost_npr: local.totalCostNpr,
      daily_rate: local.dailyRate,
      adjusted_price: local.adjustedPrice,
      duration_days: local.durationDays,
      multiplier: local.multiplier,
      breakdown: local.breakdown,
    };
  }
}

export async function getAnalyticsSummary() {
  try {
    return await fetchJson(API_ENDPOINTS.analyticsSummary);
  } catch {
    return null;
  }
}

export async function getModelMetrics() {
  if (!hasVerifiedMarketModel()) return null;
  try {
    return await fetchJson(API_ENDPOINTS.metrics);
  } catch {
    const { getModelMetrics: localMetrics } = await import("../ml/ensemblePredictor");
    return { models: localMetrics() };
  }
}
