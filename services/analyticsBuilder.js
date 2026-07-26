import { normalizeListingType } from "../config/propertyTypes.js";
import { getNepalDatasetSummary, getRentTrendByYear, getRentTrendNominal, getRentTrend2026, getRentByTypeChart, getRentByCityChart, getDatasetTypePie, getDatasetOverview, getBookingRevenueTrend } from "./datasetAnalyticsService.js";
import { getCatalogListings } from "./catalogService.js";
import { mergeLiveAndSampleListings } from "./liveListingsService.js";
import { getDistrictChartSummary } from "./districtAnalyticsService.js";

export const DEFAULT_BOOKING_STATS = {
  total: 0,
  confirmed: 0,
  pending: 0,
  cancelled: 0,
  totalRevenue: 0,
};

const safeArray = (value) => (Array.isArray(value) ? value : []);
const safeNumber = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

export function buildDashboardAnalytics({
  firestoreListings = [],
  bookingStats = DEFAULT_BOOKING_STATS,
  modelMetrics = [],
  districtChart = [],
  apiDataset = null,
  datasetSummary = getNepalDatasetSummary(),
  datasetOverview = getDatasetOverview(),
} = {}) {
  const rawListings = safeArray(firestoreListings);
  let appListings = mergeLiveAndSampleListings(rawListings, { includeSamples: true });
  if (!Array.isArray(appListings) || appListings.length === 0) {
    appListings = getCatalogListings() || [];
  }
  const listings = Array.isArray(appListings) ? appListings : [];

  const appRents = listings.map((item) => safeNumber(item?.price)).filter((price) => price > 0);
  const appAvgRent = appRents.length ? Math.round(appRents.reduce((sum, value) => sum + value, 0) / appRents.length) : 0;

  const typeCount = {};
  listings.forEach((item) => {
    const type = normalizeListingType(item?.type);
    typeCount[type] = (typeCount[type] || 0) + 1;
  });

  const appTypeChart = Object.entries(typeCount).map(([name, count]) => ({ name, count }));
  const validDistrictChart = safeArray(districtChart);
  const datasetRentByType = safeArray(getRentByTypeChart());
  const datasetCityChart = safeArray(getRentByCityChart());
  const datasetTypeChart = safeArray(getDatasetTypePie());
  const rentTrendDataset = safeArray(getRentTrend2026());
  const rentTrendNominal = safeArray(getRentTrendNominal());
  const rentTrendByYear = safeArray(getRentTrendByYear());
  const revenueTrend = safeArray(getBookingRevenueTrend(bookingStats));

  return {
    datasetSummary: datasetSummary || {},
    datasetOverview: datasetOverview || {},
    datasetFromApi: apiDataset?.total_listings ? apiDataset : null,
    rentTrend2026: rentTrendDataset,
    rentTrendNominal,
    rentTrendByYear,
    rentByTypeChart: datasetRentByType,
    rentByCityChart: datasetCityChart,
    datasetTypeChart,
    listingCount: datasetOverview?.totalListings || 850,
    datasetListingCount: datasetOverview?.totalListings || 850,
    appListingCount: listings.length,
    liveListingCount: listings.filter((listing) => listing?.isLive).length,
    avgRentNpr: datasetOverview?.avgRent2026Npr || 0,
    appAvgRentNpr: appAvgRent,
    datasetAvgRentNpr: datasetOverview?.avgRent2026Npr || 0,
    datasetAvgRentHistorical: datasetOverview?.avgRentNpr || 0,
    bookingStats: bookingStats || DEFAULT_BOOKING_STATS,
    districtChart: validDistrictChart,
    districtSummary: getDistrictChartSummary(validDistrictChart),
    appTypeChart,
    typeChart: datasetTypeChart,
    revenueTrend,
    hasBookingRevenue: revenueTrend.length > 0,
    modelMetrics: modelMetrics?.models || modelMetrics || [],
  };
}
