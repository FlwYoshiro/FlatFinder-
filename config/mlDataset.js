/** Nepal rental ML dataset period and inflation (2020 → 2026). */

export const DATASET_START_YEAR = 2020;
export const DATASET_END_YEAR = 2026;
export const PREDICTION_YEAR = 2026;
/** Approx. annual urban rent growth in Nepal (2020–2026). */
export const ANNUAL_RENT_INFLATION = 0.065;

export function getInflationFactor(year = PREDICTION_YEAR) {
  const y = Math.min(DATASET_END_YEAR, Math.max(DATASET_START_YEAR, Number(year) || PREDICTION_YEAR));
  return Math.pow(1 + ANNUAL_RENT_INFLATION, y - DATASET_START_YEAR);
}

/** Convert historical rent to current (2026) NPR. */
export function adjustRentToCurrentYear(rentNpr, fromYear) {
  return Math.round(rentNpr * getInflationFactor(PREDICTION_YEAR) / getInflationFactor(fromYear));
}

/** Convert 2026 target rent to a given listing year. */
export function rentForListingYear(rent2026, listingYear) {
  return Math.round(rent2026 / getInflationFactor(listingYear));
}

export function normalizeListingYear(year) {
  const y = Number(year) || PREDICTION_YEAR;
  return Math.min(DATASET_END_YEAR, Math.max(DATASET_START_YEAR, y));
}

export function yearFeatureIndex(year) {
  return normalizeListingYear(year) - DATASET_START_YEAR;
}

export const DATASET_LABEL = `${DATASET_START_YEAR}–${DATASET_END_YEAR} Nepal rentals`;
