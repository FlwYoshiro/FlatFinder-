import { getListings } from "./firestoreService.js";
import { getBookingStats } from "./bookingService.js";
import { getModelMetrics, getAnalyticsSummary } from "./mlApiService.js";
import { getAllDistrictRentAnalytics } from "./districtAnalyticsService.js";
import { getNepalDatasetSummary, getDatasetOverview } from "./datasetAnalyticsService.js";
import { buildDashboardAnalytics, DEFAULT_BOOKING_STATS } from "./analyticsBuilder.js";

export async function getDashboardAnalytics() {
  const datasetSummary = getNepalDatasetSummary();
  const datasetOverview = getDatasetOverview();

  try {
    const [firestoreListings, bookingStats, modelMetrics, districtChart, apiDataset] =
      await Promise.all([
        getListings({ maxResults: 500 }).catch(() => []),
        getBookingStats().catch(() => DEFAULT_BOOKING_STATS),
        getModelMetrics().catch(() => ({ models: [] })),
        getAllDistrictRentAnalytics().catch(() => []),
        getAnalyticsSummary().catch(() => null),
      ]);

    return buildDashboardAnalytics({
      firestoreListings,
      bookingStats,
      modelMetrics,
      districtChart,
      apiDataset,
      datasetSummary,
      datasetOverview,
    });
  } catch (err) {
    console.warn("[getDashboardAnalytics] Error:", err?.message);

    try {
      const districtChart = await getAllDistrictRentAnalytics().catch(() => []);
      return buildDashboardAnalytics({
        firestoreListings: [],
        bookingStats: DEFAULT_BOOKING_STATS,
        modelMetrics: [],
        districtChart,
        apiDataset: null,
        datasetSummary,
        datasetOverview,
      });
    } catch (fallbackErr) {
      console.error("[getDashboardAnalytics] Fallback error:", fallbackErr?.message);
      return buildDashboardAnalytics({
        firestoreListings: [],
        bookingStats: DEFAULT_BOOKING_STATS,
        modelMetrics: [],
        districtChart: [],
        apiDataset: null,
        datasetSummary,
        datasetOverview,
      });
    }
  }
}
