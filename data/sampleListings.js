/**
 * 28 mixed catalog listings — Nepal 2020–2026 dataset pricing.
 */
import { imageForListing } from "../config/propertyImages";
import { computeMonthlyRent } from "../config/rentPricing";
import { buildDefaultPaymentMethods } from "../helpers/listingDefaults";
import { PREDICTION_YEAR } from "../config/mlDataset";
import {
  SAMPLE_LISTING_SPECS,
  getDistrictForSpec,
} from "./sampleListingCatalog";

const TITLE_PREFIX = {
  House: ["Family Home", "Garden House", "Hillside Residence", "Cozy Home", "Heritage Home"],
  Villa: ["Luxury Villa", "Panorama Villa", "Premium Villa", "Retreat Villa", "Lakeview Villa"],
  Flat: ["City Flat", "Modern Flat", "Riverside Flat", "Urban Flat", "Compact Flat"],
  Apartment: ["Downtown Apt", "Skyline Apartment", "Furnished Suite", "Metro Apartment", "City View Apt"],
};

function buildTitle(type, districtName, variant) {
  const prefixes = TITLE_PREFIX[type] || TITLE_PREFIX.Flat;
  const short = districtName.replace(/ \(.*\)/, "").split(" ")[0];
  return `${prefixes[variant % prefixes.length]} in ${short}`;
}

export function getSampleListings() {
  return SAMPLE_LISTING_SPECS.map((spec, index) => {
    const d = getDistrictForSpec(spec);
    const price = computeMonthlyRent({
      district: d.name,
      type: spec.type,
      rooms: spec.rooms,
      areaSqft: spec.areaSqft,
      furnishing: spec.furnishing,
      condition: spec.condition,
      popularity: d.popularity,
      listingYear: PREDICTION_YEAR,
    });

    const listingId = `sample-${index}`;
    const title = buildTitle(spec.type, d.name, index);

    return {
      id: listingId,
      title,
      type: spec.type,
      propertyCategory: spec.type.toLowerCase(),
      city: d.name,
      district: d.name,
      address: d.name,
      suburb: d.name,
      price,
      rooms: spec.rooms,
      area_sqft: spec.areaSqft,
      areaSqft: spec.areaSqft,
      image: imageForListing({ id: listingId, title, type: spec.type, district: d.name }, index),
      latitude: d.lat + (index % 5) * 0.008,
      longitude: d.lng - (index % 4) * 0.006,
      furnishing: spec.furnishing,
      condition: spec.condition,
      amenities: "wifi,parking,security,water,generator",
      tag: "wifi,parking,furnished",
      available: 1,
      paymentMethods: buildDefaultPaymentMethods(),
      rating: 4.0 + (index % 10) * 0.08,
      location_popularity: d.popularity,
      demand_index: 0.45 + d.popularity * 0.4,
      booking_frequency: 0.25 + d.popularity * 0.3,
      availability: 0.35,
      listing_year: PREDICTION_YEAR,
      isSample: true,
    };
  });
}
