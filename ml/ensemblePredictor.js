/**
 * Nepal rental price prediction — uses trained artifacts + Haversine distance.
 * Falls back to on-device linear model when API unavailable.
 */
import { haversineDistance } from "../algorithms/haversine";
import { getDistrictByName, getModelCityBucket } from "../config/nepalLocations";
import { normalizeListingType } from "../config/propertyTypes";
import { PREDICTION_YEAR, yearFeatureIndex, normalizeListingYear } from "../config/mlDataset";
import { computeMonthlyRent } from "../config/rentPricing";
import artifacts from "./modelArtifacts.json";

export function hasVerifiedMarketModel() {
  return (
    artifacts.data_provenance === "verified_actual" &&
    Number(artifacts.dataset_size) >= 30 &&
    Array.isArray(artifacts.linear_regression?.coefficients) &&
    artifacts.linear_regression.coefficients.length > 0
  );
}

const CITY_CENTERS = artifacts.city_centers || {
  Kathmandu: [27.7172, 85.3240],
  Lalitpur: [27.6588, 85.3247],
  Bhaktapur: [27.6710, 85.4298],
  Pokhara: [28.2096, 83.9856],
};

const FURNISHING_SCORE = { Unfurnished: 0, "Semi-Furnished": 1, "Fully Furnished": 2 };
const CONDITION_SCORE = { Poor: 0, Average: 1, Good: 2, Excellent: 3 };
const TYPE_SCORE = {
  House: 3.2, Villa: 3.8, Flat: 2.5, Apartment: 2.8,
  "Shared Room": 0, "Private Room": 1, Bedsit: 1.5, Studio: 2, "Entire Flat": 3,
};

function distFromCenter(listing) {
  const district = getDistrictByName(listing.district || listing.city);
  if (district) {
    if (listing.latitude != null && listing.longitude != null) {
      return haversineDistance(district.lat, district.lng, listing.latitude, listing.longitude);
    }
    return 1.5;
  }
  const city = listing.city || "Kathmandu";
  const center = CITY_CENTERS[city] || CITY_CENTERS.Kathmandu;
  if (listing.latitude != null && listing.longitude != null) {
    return haversineDistance(center[0], center[1], listing.latitude, listing.longitude);
  }
  return listing.distance_from_center_km ?? listing.distanceKm ?? 2;
}

export function encodeListingFeatures(listing) {
  const amenities = (listing.amenities || listing.tag || "")
    .split(/[,|]/)
    .map((t) => t.trim())
    .filter(Boolean);
  const amenityScore = listing.amenity_score ?? amenities.length / 12;
  const furnishing = listing.furnishing || (listing.tag?.includes("furnished") ? "Fully Furnished" : "Semi-Furnished");
  const condition = listing.condition || "Good";

  return {
    distance_from_center_km: distFromCenter(listing),
    rooms: Number(listing.rooms) || 1,
    area_sqft: Number(listing.area_sqft || listing.areaSqft) || 600,
    amenity_score: amenityScore,
    nearby_facilities: Number(listing.nearby_facilities ?? listing.nearbyFacilities) || 0.6,
    demand_index: Number(listing.demand_index ?? listing.demandIndex) || 0.5,
    availability: Number(listing.availability) || 0.5,
    booking_frequency: Number(listing.booking_frequency ?? listing.bookingFrequency) || 0.3,
    location_popularity: Number(listing.location_popularity ?? listing.locationPopularity) || 0.5,
    furnishing_score: FURNISHING_SCORE[furnishing] ?? 1,
    condition_score: CONDITION_SCORE[condition] ?? 2,
    type_score: TYPE_SCORE[normalizeListingType(listing.type || listing.property_type)] ?? 2.5,
    amenity_count: amenities.length,
    city: getModelCityBucket(listing.district || listing.city),
    district: listing.district || listing.city,
    property_type: normalizeListingType(listing.type || listing.property_type),
    listing_year: normalizeListingYear(listing.listing_year ?? listing.listingYear ?? PREDICTION_YEAR),
    listing_year_index: yearFeatureIndex(listing.listing_year ?? listing.listingYear ?? PREDICTION_YEAR),
  };
}

/** Linear predict using exported coefficients + scaler */
export function predictLocal(listing) {
  const f = encodeListingFeatures(listing);
  const lr = artifacts.linear_regression;
  if (!lr?.coefficients?.length) {
    const base = 12000;
    return Math.round(
      base * (1 + 0.12 * f.rooms) * (1 + 0.2 * f.amenity_score) * (1 - 0.01 * f.distance_from_center_km)
    );
  }

  const CITIES = ["Kathmandu", "Lalitpur", "Bhaktapur", "Pokhara", "Biratnagar", "Chitwan", "Butwal"];
  const TYPES = ["House", "Villa", "Flat", "Apartment"];
  const raw = [
    f.distance_from_center_km, f.rooms, f.area_sqft, f.amenity_score,
    f.nearby_facilities, f.demand_index, f.availability, f.booking_frequency,
    f.location_popularity, f.furnishing_score, f.condition_score,
    f.type_score,
    f.listing_year_index,
    ...CITIES.map((c) => (f.city === c ? 1 : 0)),
    ...TYPES.map((t) => (f.property_type === t ? 1 : 0)),
  ];
  let score = lr.intercept || 0;
  raw.forEach((v, j) => {
    const c = lr.coefficients[j] || 0;
    if (Number.isFinite(c) && Number.isFinite(raw[j])) score += c * raw[j];
  });
  if (!Number.isFinite(score)) {
    return computeMonthlyRent({
      district: listing.district || listing.city,
      type: f.property_type,
      rooms: f.rooms,
      areaSqft: f.area_sqft,
      furnishing: listing.furnishing,
      condition: listing.condition,
      popularity: listing.location_popularity,
      listingYear: PREDICTION_YEAR,
    });
  }
  return Math.max(5000, Math.round(score));
}

export function getModelMetrics() {
  return artifacts.metrics || [];
}

export function getBestModelName() {
  return artifacts.best_model || "linear_regression";
}

export function dealScore(listing) {
  if (!hasVerifiedMarketModel()) return null;
  const predicted = predictLocal(listing);
  const actual = Number(listing.price || listing.monthly_rent_npr);
  if (!actual) return null;
  const diffPercent = ((actual - predicted) / predicted) * 100;
  let label = "Fair price";
  if (diffPercent < -15) label = "Great deal";
  else if (diffPercent < -5) label = "Good value";
  else if (diffPercent > 15) label = "Above market";
  return { label, diffPercent: +diffPercent.toFixed(1), predicted };
}
