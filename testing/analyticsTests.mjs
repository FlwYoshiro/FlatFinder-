import assert from "assert";
import { buildDashboardAnalytics } from "../services/analyticsBuilder.js";

const dataset = buildDashboardAnalytics({
  firestoreListings: [
    { id: "1", price: "15000", type: "Apartment", isLive: true },
    { id: "2", price: 12000, type: "Flat", isLive: false },
  ],
  bookingStats: { total: 2, confirmed: 1, pending: 1, cancelled: 0, totalRevenue: 27000 },
  modelMetrics: { models: [{ model: "test", r2: 0.72, rmse: 1200, mae: 900 }] },
  districtChart: [{ id: "ktm", district: "Kathmandu", listingCount: 2, rentByType: [] }],
});

assert.strictEqual(dataset.appListingCount, 2, "appListingCount should be 2");
assert.strictEqual(dataset.appAvgRentNpr, 13500, "appAvgRentNpr should average prices");
assert.strictEqual(dataset.bookingStats.total, 2, "bookingStats total should be preserved");
assert.strictEqual(dataset.districtChart.length, 1, "districtChart should preserve districts");
assert(Array.isArray(dataset.rentTrend2026), "rentTrend2026 must be an array");
assert(Array.isArray(dataset.datasetTypeChart), "datasetTypeChart must be an array");
assert(dataset.modelMetrics.length === 1, "model metrics should be returned");
console.log("✅ analyticsTests passed");
