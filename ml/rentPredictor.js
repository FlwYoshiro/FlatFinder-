/**
 * Hybrid rent prediction: parametric formula (primary) + optional ML blend.
 */
import { PREDICTION_YEAR } from "../config/mlDataset";
import { computeMonthlyRent, roundRentNpr } from "../config/rentPricing";
import { getDistrictByName } from "../config/nepalLocations";
import { normalizeListingType } from "../config/propertyTypes";
import { encodeListingFeatures, predictLocal } from "./ensemblePredictor";

const ML_BLEND_WEIGHT = 0.25;

export function buildListingForPrediction({
  type,
  district,
  areaSqft,
  rooms,
  furnishing,
  condition,
  amenities,
  latitude,
  longitude,
}) {
  const loc = getDistrictByName(district);
  return {
    type: normalizeListingType(type),
    district: loc?.name ?? district,
    city: loc?.name ?? district,
    area_sqft: Number(areaSqft) || 600,
    areaSqft: Number(areaSqft) || 600,
    rooms: Number(rooms) || 2,
    furnishing: furnishing || "Semi-Furnished",
    condition: condition || "Good",
    amenities: amenities || "wifi,parking,water,security",
    tag: amenities,
    latitude: latitude ?? loc?.lat,
    longitude: longitude ?? loc?.lng,
    location_popularity: loc?.popularity ?? 0.6,
    demand_index: 0.55 + (loc?.popularity ?? 0.5) * 0.35,
    nearby_facilities: 0.65,
    availability: 0.5,
    booking_frequency: 0.3,
    listing_year: PREDICTION_YEAR,
    listingYear: PREDICTION_YEAR,
  };
}

/**
 * Predict monthly NPR rent with visible sensitivity to all listing inputs.
 */
export function predictRentHybrid(listing) {
  const parametric = computeMonthlyRent({
    district: listing.district || listing.city,
    type: listing.type || listing.property_type,
    rooms: listing.rooms,
    areaSqft: listing.area_sqft || listing.areaSqft,
    furnishing: listing.furnishing,
    condition: listing.condition,
    popularity: listing.location_popularity ?? listing.locationPopularity ?? 0.6,
    listingYear: PREDICTION_YEAR,
  });

  let ml = parametric;
  try {
    ml = predictLocal(listing);
  } catch {
    ml = parametric;
  }

  const blended = roundRentNpr(
    parametric * (1 - ML_BLEND_WEIGHT) + ml * ML_BLEND_WEIGHT
  );

  const features = encodeListingFeatures(listing);
  const breakdown = buildBreakdown(listing, features, parametric, ml, blended);

  return {
    priceNpr: blended,
    parametricNpr: parametric,
    mlNpr: ml,
    features,
    breakdown,
    source: "hybrid",
  };
}

function buildBreakdown(listing, features, parametric, ml, final) {
  const type = normalizeListingType(listing.type || listing.property_type);
  return {
    district: listing.district || listing.city,
    propertyType: type,
    rooms: features.rooms,
    areaSqft: features.area_sqft,
    furnishing: listing.furnishing,
    condition: listing.condition,
    mlCityBucket: features.city,
    distanceKm: +features.distance_from_center_km?.toFixed(2),
    parametricNpr: parametric,
    mlNpr: ml,
    finalNpr: final,
    predictionYear: PREDICTION_YEAR,
    datasetPeriod: "2020-2026",
  };
}
