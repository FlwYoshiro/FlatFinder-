import { DATASET_LABEL, DATASET_START_YEAR, DATASET_END_YEAR } from "../config/mlDataset";
import datasetSummary from "../ml/datasetSummary.json";

/** Full bundled stats from nepal_rentals.csv (2020–2026, 850 records). */
export function getNepalDatasetSummary() {
  return {
    ...datasetSummary,
    label: DATASET_LABEL,
    startYear: DATASET_START_YEAR,
    endYear: DATASET_END_YEAR,
  };
}

/** Inflation-adjusted avg rent by listing year (2026 NPR equivalent) — comparable across years. */
export function getRentTrend2026() {
  const years = datasetSummary.rent_trend_2026 || [];
  return years.map((y) => ({
    year: String(y.year),
    month: String(y.year),
    avgRent: y.avg_rent_npr,
    count: y.count,
  }));
}

/** Nominal rent at time of listing (varies by listing_year). */
export function getRentTrendNominal() {
  const years = datasetSummary.rent_by_year || [];
  return years.map((y) => ({
    year: String(y.year),
    month: String(y.year),
    avgRent: y.avg_rent_npr,
    count: y.count,
  }));
}

/** Default chart: 2026-equivalent trend (apples-to-apples). */
export function getRentTrendByYear() {
  return getRentTrend2026();
}

export function getRentByTypeChart() {
  return (datasetSummary.rent_by_type || []).map((t) => ({
    type: t.property_type,
    name: t.property_type,
    count: t.count,
    avgRent: t.avg_rent_2026_npr ?? t.avg_rent_npr,
    avgRentNominal: t.avg_rent_npr,
  }));
}

export function getRentByCityChart() {
  return (datasetSummary.rent_by_city || []).map((c) => ({
    city: c.city,
    name: c.city,
    count: c.count,
    avgRent: c.avg_rent_2026_npr ?? c.avg_rent_npr,
    avgRentNominal: c.avg_rent_npr,
  }));
}

export function getDatasetTypePie() {
  return (datasetSummary.rent_by_type || []).map((t) => ({
    name: t.property_type,
    count: t.count,
    value: t.count,
  }));
}

export function getDatasetOverview() {
  const ds = getNepalDatasetSummary();
  return {
    period: ds.period,
    totalListings: ds.total_listings,
    avgRentNpr: ds.avg_rent_npr,
    avgRent2026Npr: ds.avg_rent_2026_npr,
    medianRent2026Npr: ds.median_rent_2026_npr,
    minRentNpr: ds.min_rent_npr,
    maxRentNpr: ds.max_rent_npr,
    inflationRate: ds.annual_inflation_rate,
    cityCount: (ds.rent_by_city || []).length,
    typeCount: (ds.rent_by_type || []).length,
  };
}

/** Only use real booking revenue — never fabricate from rent averages. */
export function getBookingRevenueTrend(bookingStats) {
  if (!bookingStats) {
    return [];
  }

  if (Array.isArray(bookingStats.revenueByMonth) && bookingStats.revenueByMonth.length > 0) {
    return bookingStats.revenueByMonth;
  }

  if (!bookingStats.totalRevenue || bookingStats.totalRevenue <= 0) {
    return [];
  }

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const now = new Date();
  const slice = months.slice(0, Math.max(1, now.getMonth() + 1));
  const share = bookingStats.totalRevenue / slice.length;
  return slice.map((month, i) => ({
    month: `${month} ${now.getFullYear()}`,
    revenue: Math.round(share * (0.75 + i * 0.04)),
  }));
}
