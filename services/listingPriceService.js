import { buildListingForPrediction, predictRentHybrid } from "../ml/rentPredictor";
import { hasVerifiedMarketModel } from "../ml/ensemblePredictor";
import { computeMonthlyRent } from "../config/rentPricing";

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

  if (!hasVerifiedMarketModel()) {
    const priceNpr = computeMonthlyRent({
      district: listing.district,
      type: listing.type,
      areaSqft: listing.area_sqft,
      rooms: listing.rooms,
      furnishing: listing.furnishing,
      condition: listing.condition,
      popularity: listing.location_popularity,
    });
    return {
      priceNpr,
      predictedBase: priceNpr,
      mlNpr: null,
      breakdown: {
        district: listing.district,
        propertyType: listing.type,
        rooms: listing.rooms,
        areaSqft: listing.area_sqft,
        furnishing: listing.furnishing,
        condition: listing.condition,
        parametricNpr: priceNpr,
        mlNpr: null,
        finalNpr: priceNpr,
      },
      district: listing.district,
      source: "formula_estimate",
      marketVerified: false,
    };
  }

  const result = predictRentHybrid(listing);
  if (!result) return null;

  return {
    priceNpr: result.priceNpr,
    predictedBase: result.parametricNpr,
    mlNpr: result.mlNpr,
    features: result.features,
    breakdown: result.breakdown,
    district: listing.district,
    source: result.source,
    marketVerified: true,
  };
}
