import { getModelCityBucket } from "./nepalLocations";
import { PREDICTION_YEAR, getInflationFactor, normalizeListingYear } from "./mlDataset";
import {
  normalizeListingType,
  TYPE_PRICE_MULTIPLIER,
  TYPE_BASE_SQFT,
} from "./propertyTypes";

const FURNISHING_MULT = {
  Unfurnished: 0.86,
  "Semi-Furnished": 1,
  "Fully Furnished": 1.15,
};

const CONDITION_MULT = {
  Average: 0.92,
  Good: 1,
  Excellent: 1.14,
};

/** NPR base monthly rent before type / size / quality adjustments. */
export function getDistrictRentBase(districtName) {
  const bucket = getModelCityBucket(districtName);
  const bases = {
    Kathmandu: 28000,
    Lalitpur: 26000,
    Bhaktapur: 22000,
    Pokhara: 21000,
    Biratnagar: 16000,
    Chitwan: 18000,
    Butwal: 15000,
  };
  let base = bases[bucket] ?? 14000;

  const n = String(districtName || "").toLowerCase();
  if (n.includes("thamel") || n.includes("lakeside") || n.includes("nagarkot")) {
    base = Math.round(base * 1.12);
  }
  if (n.includes("mustang") || n.includes("jomsom")) {
    base = Math.round(base * 1.08);
  }
  return base;
}

export function roundRentNpr(amount) {
  return Math.round(Math.max(8000, amount) / 500) * 500;
}

/**
 * Primary rent formula — varies by district, type, rooms, sqft, furnishing, condition.
 */
export function computeMonthlyRent({
  district,
  type,
  rooms = 2,
  areaSqft,
  furnishing = "Semi-Furnished",
  condition = "Good",
  popularity = 0.6,
  listingYear = PREDICTION_YEAR,
}) {
  const propertyType = normalizeListingType(type);
  const base = getDistrictRentBase(district);
  const typeMult = TYPE_PRICE_MULTIPLIER[propertyType] ?? 1;
  const baselineSqft = TYPE_BASE_SQFT[propertyType] ?? 800;
  const area = Math.max(250, Number(areaSqft) || baselineSqft);
  const roomCount = Math.max(1, Math.min(8, Number(rooms) || 2));

  const areaFactor = 1 + ((area - baselineSqft) / baselineSqft) * 0.45;
  const roomFactor = 1 + (roomCount - 2) * 0.1 + (roomCount === 1 ? -0.07 : 0);
  const furnFactor = FURNISHING_MULT[furnishing] ?? 1;
  const condFactor = CONDITION_MULT[condition] ?? 1;
  const popFactor = 0.9 + Number(popularity) * 0.18;

  const raw =
    base * typeMult * areaFactor * roomFactor * furnFactor * condFactor * popFactor;

  const year = normalizeListingYear(listingYear);
  const atYear = raw / getInflationFactor(PREDICTION_YEAR) * getInflationFactor(year);

  return roundRentNpr(atYear);
}

/** Shorthand for samples (defaults for rooms / sqft / quality). */
export function estimateMonthlyRent(districtName, type, overrides = {}) {
  const propertyType = normalizeListingType(type);
  return computeMonthlyRent({
    district: districtName,
    type: propertyType,
    rooms: overrides.rooms ?? (propertyType === "Flat" ? 2 : propertyType === "Villa" ? 4 : 3),
    areaSqft: overrides.areaSqft ?? TYPE_BASE_SQFT[propertyType],
    furnishing: overrides.furnishing ?? "Semi-Furnished",
    condition: overrides.condition ?? "Good",
    popularity: overrides.popularity ?? 0.6,
    listingYear: overrides.listingYear ?? PREDICTION_YEAR,
  });
}
