import { computeMonthlyRent } from "../config/rentPricing";
import { buildListingForPrediction, predictRentHybrid } from "../ml/rentPredictor";

/**
 * Predict monthly rent when landlord adds a listing or uses AI predictor.
 */
export async function predictListingPrice({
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
  const listing = buildListingForPrediction({
    type,
    district,
    areaSqft,
    rooms,
    furnishing,
    condition,
    amenities,
    latitude,
    longitude,
  });

  let result;
  try {
    result = predictRentHybrid(listing);
  } catch {
    const priceNpr = computeMonthlyRent({
      district: listing.district,
      type: listing.type,
      rooms: listing.rooms,
      areaSqft: listing.area_sqft,
      furnishing: listing.furnishing,
      condition: listing.condition,
      popularity: listing.location_popularity,
    });
    result = { priceNpr, parametricNpr: priceNpr, mlNpr: priceNpr, source: "fallback" };
  }

  return {
    priceNpr: result.priceNpr,
    predictedBase: result.parametricNpr,
    mlNpr: result.mlNpr,
    features: result.features,
    breakdown: result.breakdown,
    district: listing.district,
    source: result.source,
  };
}
