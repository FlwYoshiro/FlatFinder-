import { getListings } from "./firestoreService";
import { getBookingStats } from "./bookingService";
import { getModelMetrics, getAnalyticsSummary } from "./mlApiService";
import { getCatalogListings } from "./catalogService";
import { mergeLiveAndSampleListings } from "./liveListingsService";
import {
  getAllDistrictRentAnalytics,
  getDistrictChartSummary,
} from "./districtAnalyticsService";
import {
  getNepalDatasetSummary,
  getRentTrendByYear,
  getRentTrendNominal,
  getRentTrend2026,
  getRentByTypeChart,
  getRentByCityChart,
  getDatasetTypePie,
  getDatasetOverview,
  getBookingRevenueTrend,
} from "./datasetAnalyticsService";
import { normalizeListingType } from "../config/propertyTypes";

/**
 * Dashboard analytics — primary market data from 2020–2026 Nepal CSV (850 rows);
 * app listings & bookings shown separately.
 */
export async function getDashboardAnalytics() {
  const datasetSummary = getNepalDatasetSummary();
  const datasetOverview = getDatasetOverview();

  try {
    const [firestoreListings, bookingStats, modelMetrics, districtChart, apiDataset] =
      await Promise.all([
        getListings({ maxResults: 500 }).catch(() => []),
        getBookingStats().catch(() => ({
          total: 0, confirmed: 0, pending: 0, cancelled: 0, totalRevenue: 0,
        })),
        getModelMetrics().catch(() => ({ models: [] })),
        getAllDistrictRentAnalytics().catch(() => []),
        getAnalyticsSummary().catch(() => null),
      ]);

    let appListings = mergeLiveAndSampleListings(firestoreListings, { includeSamples: true });
    if (!appListings.length) appListings = getCatalogListings();

    const appRents = appListings.map((l) => Number(l.price)).filter((p) => p > 0);
    const appAvgRent = appRents.length
      ? Math.round(appRents.reduce((a, b) => a + b, 0) / appRents.length)
      : 0;

    const typeCount = {};
    appListings.forEach((l) => {
      const t = normalizeListingType(l.type);
      typeCount[t] = (typeCount[t] || 0) + 1;
    });
    const appTypeChart = Object.entries(typeCount).map(([name, count]) => ({ name, count }));

    const districtSummary = getDistrictChartSummary(districtChart);
    const revenueTrend = getBookingRevenueTrend(bookingStats);

    const datasetFromApi = apiDataset?.total_listings ? apiDataset : null;

    return {
      datasetSummary,
      datasetOverview,
      datasetFromApi,
      rentTrend2026: getRentTrend2026(),
      rentTrendNominal: getRentTrendNominal(),
      rentTrendByYear: getRentTrendByYear(),
      rentByTypeChart: getRentByTypeChart(),
      rentByCityChart: getRentByCityChart(),
      datasetTypeChart: getDatasetTypePie(),
      listingCount: datasetOverview.totalListings,
      datasetListingCount: datasetOverview.totalListings,
      appListingCount: appListings.length,
      liveListingCount: appListings.filter((l) => l.isLive).length,
      avgRentNpr: datasetOverview.avgRent2026Npr,
      appAvgRentNpr: appAvgRent,
      datasetAvgRentNpr: datasetOverview.avgRent2026Npr,
      datasetAvgRentHistorical: datasetOverview.avgRentNpr,
      bookingStats,
      districtChart,
      districtSummary,
      appTypeChart,
      typeChart: getDatasetTypePie(),
      revenueTrend,
      hasBookingRevenue: revenueTrend.length > 0,
      modelMetrics: modelMetrics?.models || modelMetrics || [],
    };
  } catch (err) {
    console.warn("[getDashboardAnalytics]", err?.message);
    const appListings = getCatalogListings();
    const districtChart = await getAllDistrictRentAnalytics().catch(() => []);
    const bookingStats = { total: 0, confirmed: 0, pending: 0, cancelled: 0, totalRevenue: 0 };

    return {
      datasetSummary,
      datasetOverview,
      rentTrend2026: getRentTrend2026(),
      rentTrendNominal: getRentTrendNominal(),
      rentTrendByYear: getRentTrendByYear(),
      rentByTypeChart: getRentByTypeChart(),
      rentByCityChart: getRentByCityChart(),
      datasetTypeChart: getDatasetTypePie(),
      listingCount: datasetOverview.totalListings,
      datasetListingCount: datasetOverview.totalListings,
      appListingCount: appListings.length,
      liveListingCount: 0,
      avgRentNpr: datasetOverview.avgRent2026Npr,
      appAvgRentNpr: appListings.length
        ? Math.round(appListings.reduce((s, l) => s + (Number(l.price) || 0), 0) / appListings.length)
        : 0,
      datasetAvgRentNpr: datasetOverview.avgRent2026Npr,
      datasetAvgRentHistorical: datasetOverview.avgRentNpr,
      bookingStats,
      districtChart,
      districtSummary: getDistrictChartSummary(districtChart),
      appTypeChart: [],
      typeChart: getDatasetTypePie(),
      revenueTrend: [],
      hasBookingRevenue: false,
      modelMetrics: [],
    };
  }
}
